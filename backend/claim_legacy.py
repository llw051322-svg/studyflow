"""Assign unowned legacy tasks to a verified account from the local console."""
from getpass import getpass
from sys import argv

from sqlalchemy import select, update

from auth import User, verify_password
from database import SessionLocal, initialize
from models import Task


if __name__ == "__main__":
    if len(argv) != 2:
        raise SystemExit("Usage: python claim_legacy.py USERNAME")
    initialize()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == argv[1].lower()))
        if not verify_password(getpass("Account password: "), user.password_hash if user else None):
            raise SystemExit("Account verification failed")
        result = db.execute(update(Task).where(Task.owner_id.is_(None)).values(owner_id=user.id))
        db.commit()
        print(f"Assigned {result.rowcount} legacy tasks")
