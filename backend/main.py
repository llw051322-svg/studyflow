import hashlib
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select, text
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.exc import SQLAlchemyError

from auth import CurrentUser, Db, router
from database import initialize
from models import ImportReceipt, LearningRecord, Task
from schemas import Backup, BackupTask, Batch, Focus, Habit, TaskCreate, TaskUpdate


@asynccontextmanager
async def lifespan(_):
    initialize()
    yield


app = FastAPI(title="StudyFlow API", lifespan=lifespan)
app.include_router(router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "STUDYFLOW_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(","),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(RequestValidationError)
async def validation_error(request, error):
    # FastAPI's default payload includes user-supplied input, including passwords.
    detail = [{"loc": item["loc"], "type": item["type"]} for item in error.errors()]
    return JSONResponse({"detail": detail}, status_code=422)


@app.middleware("http")
async def response_headers(request: Request, next_handler):
    response = await next_handler(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/")
def root():
    return {"service": "StudyFlow", "status": "running"}


@app.get("/health")
def health(db: Db):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(503, "数据库暂不可用") from None
    return {"status": "healthy"}


def owned_tasks(user):
    return select(Task).where(Task.owner_id == user.id)


def serialize_task(task):
    details = task.details
    created = task.created_at
    if created and details.get('created_at_utc'):
        created = created.replace(tzinfo=timezone.utc)
    return {
        "id": task.id, "title": task.title, "description": task.description or "",
        "due_date": task.due_date or "", "priority": task.priority or "medium",
        "completed": bool(task.completed), "created_at": created,
        "completed_at": details.get("completed_at"),
        "deleted": "deleted_at" in details,
        "details": {key: details.get(key, default) for key, default in
                    (("category", ""), ("tags", []), ("subtasks", []), ("archived", False))},
    }


def task_by_id(db, user, task_id):
    task = db.scalar(owned_tasks(user).where(Task.id == task_id))
    if task is None or "deleted_at" in task.details:
        raise HTTPException(404, "任务不存在")
    return task


def set_completed(task, completed):
    if completed == bool(task.completed):
        return
    task.completed = completed
    task.details = {**task.details, "completed_at": datetime.now().astimezone().isoformat() if completed else None}


@app.get("/tasks")
def get_tasks(db: Db, user: CurrentUser):
    return [serialize_task(task) for task in db.scalars(owned_tasks(user).order_by(Task.id.desc()))]


@app.post("/tasks", status_code=201)
def create_task(data: TaskCreate, db: Db, user: CurrentUser):
    values = data.model_dump()
    values['details']['created_at_utc'] = True
    created = datetime.now(timezone.utc).replace(tzinfo=None)
    task = Task(owner_id=user.id, created_at=created, **values)
    db.add(task)
    db.commit()
    return serialize_task(task)


@app.put("/tasks/batch")
def batch_tasks(data: Batch, db: Db, user: CurrentUser):
    ids = set(data.ids)
    tasks = db.scalars(owned_tasks(user).where(Task.id.in_(ids))).all()
    if len(tasks) != len(ids):
        raise HTTPException(404, "部分任务不存在")
    for task in tasks:
        details = dict(task.details)
        if data.action == "restore":
            details.pop("deleted_at", None)
        elif data.action == "delete":
            details["deleted_at"] = datetime.now().astimezone().isoformat()
        elif "deleted_at" not in details:
            if data.action == "complete":
                set_completed(task, True)
                continue
            details["archived"] = data.action == "archive"
        task.details = details
    db.commit()
    return [serialize_task(task) for task in tasks]


@app.put("/tasks/{task_id}")
def update_task(task_id: int, data: TaskUpdate, db: Db, user: CurrentUser):
    task = task_by_id(db, user, task_id)
    changes = data.model_dump(exclude_unset=True)
    if "details" in changes:
        task.details = {**task.details, **changes.pop("details")}
    if "completed" in changes:
        set_completed(task, changes.pop("completed"))
    for key, value in changes.items():
        setattr(task, key, value)
    db.commit()
    return serialize_task(task)


@app.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, db: Db, user: CurrentUser):
    task_by_id(db, user, task_id)
    batch_tasks(Batch(ids=[task_id], action="delete"), db, user)


def records(db, user, kind):
    query = select(LearningRecord).where(LearningRecord.owner_id == user.id, LearningRecord.kind == kind)
    return [row.data for row in db.scalars(query.order_by(LearningRecord.key))]


def save_record(db, user, kind, key, data, overwrite=False):
    statement = insert(LearningRecord).values(owner_id=user.id, kind=kind, key=key, data=data)
    if overwrite:
        statement = statement.on_conflict_do_update(index_elements=["owner_id", "kind", "key"], set_={"data": data})
    else:
        statement = statement.on_conflict_do_nothing()
    db.execute(statement)


@app.get("/learning")
def learning(db: Db, user: CurrentUser):
    return {"focus": records(db, user, "focus"), "habits": records(db, user, "habit")}


@app.post("/learning/focus", status_code=204)
def log_focus(data: Focus, db: Db, user: CurrentUser):
    payload = data.model_dump(mode="json")
    if data.task_id:
        task = db.scalar(owned_tasks(user).where(Task.id == data.task_id))
        if task is None:
            raise HTTPException(404, "任务不存在")
        payload["category"] = task.details.get("category", "")
    save_record(db, user, "focus", str(data.run_id), payload)
    db.commit()


@app.put("/learning/habit", status_code=204)
def log_habit(data: Habit, db: Db, user: CurrentUser):
    save_record(db, user, "habit", data.day.isoformat(), data.model_dump(mode="json"), overwrite=True)
    db.commit()


@app.get("/backup")
def export_backup(db: Db, user: CurrentUser):
    tasks = []
    for task in db.scalars(owned_tasks(user).order_by(Task.id)):
        row = serialize_task(task)
        if not row.pop("deleted"):
            row["source_id"] = row.pop("id")
            tasks.append(row)
    exported_ids = {row["source_id"] for row in tasks}
    focus = [
        {**item, "task_id": item["task_id"] if item.get("task_id") in exported_ids else None}
        for item in records(db, user, "focus")
    ]
    return {"version": 1, "tasks": tasks, "focus": focus, "habits": records(db, user, "habit")}


@app.post("/backup")
def import_backup(data: Backup, db: Db, user: CurrentUser):
    digest = hashlib.sha256(data.model_dump_json().encode()).hexdigest()
    receipt = insert(ImportReceipt).values(owner_id=user.id, digest=digest).on_conflict_do_nothing()
    if db.execute(receipt).rowcount == 0:
        return {"imported": 0, "duplicate": True}
    existing = {
        BackupTask.model_validate(row).model_dump_json(exclude={"source_id"}): row["source_id"]
        for row in export_backup(db, user)["tasks"]
    }
    imported_ids = {}
    count = 0
    for task in data.tasks:
        fingerprint = task.model_dump_json(exclude={"source_id"})
        if fingerprint not in existing:
            values = task.model_dump(exclude={"source_id"})
            created = values["created_at"]
            if created is not None and created.tzinfo is not None:
                values["details"]["created_at_utc"] = True
                values["created_at"] = created.astimezone(timezone.utc).replace(tzinfo=None)
            completed = values.pop("completed_at")
            if completed:
                values["details"]["completed_at"] = completed.isoformat()
            restored = Task(owner_id=user.id, **values)
            db.add(restored)
            db.flush()
            existing[fingerprint] = restored.id
            count += 1
        if task.source_id is not None:
            imported_ids[task.source_id] = existing[fingerprint]
    for focus in data.focus:
        payload = {**focus.model_dump(mode="json"), "task_id": imported_ids.get(focus.task_id)}
        save_record(db, user, "focus", str(focus.run_id), payload)
    for habit in data.habits:
        save_record(db, user, "habit", habit.day.isoformat(), habit.model_dump(mode="json"))
    db.commit()
    return {"imported": count, "duplicate": False}
