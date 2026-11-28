from datetime import date, datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=24)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Subtask(Input):
    title: Title
    completed: bool = False


class Details(Input):
    category: str = Field("", max_length=60)
    tags: list[Tag] = Field(default_factory=list, max_length=12)
    subtasks: list[Subtask] = Field(default_factory=list, max_length=30)
    archived: bool = False


class TaskCreate(Input):
    title: Title
    description: str = Field("", max_length=1000)
    due_date: str = Field("", max_length=10)
    priority: Literal["high", "medium", "low"] = "medium"
    details: Details = Field(default_factory=Details)

    @field_validator("due_date")
    @classmethod
    def validate_date(cls, value):
        if value and date.fromisoformat(value).isoformat() != value:
            raise ValueError("截止日期应为 YYYY-MM-DD")
        return value


class TaskUpdate(TaskCreate):
    title: Title = ""
    completed: bool = False


class Batch(Input):
    ids: list[int] = Field(min_length=1, max_length=200)
    action: Literal["archive", "unarchive", "complete", "delete", "restore"]


class Focus(Input):
    run_id: UUID
    task_id: int | None = Field(None, gt=0)
    category: str = Field("", max_length=60)
    seconds: int = Field(ge=1, le=10800)
    ended_at: datetime

    @field_validator("ended_at")
    @classmethod
    def validate_timestamp(cls, value):
        if value.tzinfo is None or value.year < 2000 or (value - datetime.now(timezone.utc)).total_seconds() > 300:
            raise ValueError("结束时间无效")
        return value.astimezone(timezone.utc)


class Habit(Input):
    day: date
    note: str = Field(max_length=300)


class BackupTask(TaskCreate):
    source_id: int | None = Field(None, gt=0)
    completed: bool = False
    created_at: datetime | None = None
    completed_at: datetime | None = None


class Backup(Input):
    version: Literal[1]
    tasks: list[BackupTask] = Field(max_length=5000)
    focus: list[Focus] = Field(max_length=10000)
    habits: list[Habit] = Field(max_length=5000)

    @model_validator(mode="after")
    def unique_reference_ids(self):
        ids = [task.source_id for task in self.tasks if task.source_id is not None]
        if len(ids) != len(set(ids)):
            raise ValueError("备份中的任务引用重复")
        return self
