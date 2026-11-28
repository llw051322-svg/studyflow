from datetime import datetime

from sqlalchemy import JSON, Boolean, Column, DateTime, ForeignKey, Integer, String, UniqueConstraint

from database import Base


class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(ForeignKey("users.id"), index=True)
    title = Column(String(200), nullable=False)
    description = Column(String(1000), default="")
    due_date = Column(String(10), default="")
    priority = Column(String(10), default="medium")
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.now)
    details = Column(JSON, default=dict, nullable=False)


class LearningRecord(Base):
    __tablename__ = "learning_records"
    __table_args__ = (UniqueConstraint("owner_id", "kind", "key"),)
    id = Column(Integer, primary_key=True)
    owner_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    kind = Column(String(10), nullable=False)
    key = Column(String(40), nullable=False)
    data = Column(JSON, nullable=False)


class ImportReceipt(Base):
    __tablename__ = "import_receipts"
    __table_args__ = (UniqueConstraint("owner_id", "digest"),)
    id = Column(Integer, primary_key=True)
    owner_id = Column(ForeignKey("users.id"), nullable=False)
    digest = Column(String(64), nullable=False)
