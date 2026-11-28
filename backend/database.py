import os
import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import uuid4

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from sqlalchemy.orm import declarative_base, sessionmaker

DB_PATH = Path(os.getenv("STUDYFLOW_DB", Path(__file__).with_name("studyflow.db"))).resolve()
engine = create_engine(URL.create("sqlite", database=str(DB_PATH)))
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()


@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")


def get_db():
    with SessionLocal() as db:
        yield db


def initialize():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        with closing(sqlite3.connect(DB_PATH)) as source:
            columns = {row[1] for row in source.execute("PRAGMA table_info(tasks)")}
            additions = {
                "description": "TEXT DEFAULT ''",
                "completed": "BOOLEAN DEFAULT 0",
                "due_date": "TEXT DEFAULT ''",
                "priority": "TEXT DEFAULT 'medium'",
                "created_at": "DATETIME",
                "owner_id": "INTEGER REFERENCES users(id)",
                "details": "JSON NOT NULL DEFAULT '{}'",
            }
            if columns and additions.keys() - columns:
                snapshot = DB_PATH.with_name(f"{DB_PATH.name}.pre-upgrade-{uuid4().hex}.bak")
                with closing(sqlite3.connect(snapshot)) as backup:
                    source.backup(backup)
                    if backup.execute("PRAGMA integrity_check").fetchone() != ("ok",):
                        raise RuntimeError("SQLite backup integrity check failed")
                source.execute("BEGIN IMMEDIATE")
                try:
                    columns = {row[1] for row in source.execute("PRAGMA table_info(tasks)")}
                    for column, definition in additions.items():
                        if column not in columns:
                            source.execute(f"ALTER TABLE tasks ADD COLUMN {column} {definition}")
                    source.execute("CREATE INDEX IF NOT EXISTS ix_tasks_owner_id ON tasks(owner_id)")
                    source.commit()
                except Exception:
                    source.rollback()
                    raise
    Base.metadata.create_all(bind=engine)
