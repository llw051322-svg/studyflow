import importlib
import os
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

import httpx


class StudyFlowTests(unittest.IsolatedAsyncioTestCase):
    async def test_core_flow_and_migration(self):
        with TemporaryDirectory() as temp:
            path = Path(temp) / "test.db"
            with sqlite3.connect(path) as db:
                db.execute("""CREATE TABLE tasks (
                    id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT,
                    due_date TEXT, priority TEXT, completed BOOLEAN, created_at DATETIME
                )""")
                db.execute("INSERT INTO tasks VALUES (1, 'Legacy', '', '', 'medium', 0, '2025-12-31 23:59:59')")
            db.close()
            with patch.dict(os.environ, {"STUDYFLOW_DB": str(path)}):
                main = importlib.import_module("main")
            engine = importlib.import_module("database").engine
            try:
                async with main.app.router.lifespan_context(main.app):
                    transport = httpx.ASGITransport(app=main.app)
                    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                        await self.exercise(client)
                main.initialize()
                snapshots = list(path.parent.glob("*.bak"))
                self.assertEqual(len(snapshots), 1)
                for file in [path, *snapshots]:
                    connection = sqlite3.connect(file)
                    try:
                        self.assertEqual(connection.execute("SELECT title,created_at FROM tasks WHERE id=1").fetchone(),
                                         ("Legacy", "2025-12-31 23:59:59"))
                        self.assertEqual(connection.execute("PRAGMA integrity_check").fetchone(), ("ok",))
                    finally:
                        connection.close()
            finally:
                engine.dispose()

    async def exercise(self, client):
        async def request(path, method="GET", data=None, token=None, expected=200):
            headers = {"Authorization": f"Bearer {token}"} if token else {}
            response = await client.request(method, path, json=data, headers=headers)
            self.assertEqual(response.status_code, expected, response.text)
            return response.json() if response.content else None

        password = "test-only-passphrase"
        await request("/health")
        allowed = await client.options("/tasks", headers={
            "Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Authorization",
        })
        self.assertEqual(allowed.headers.get("Access-Control-Allow-Origin"), "http://localhost:5173")
        await request("/tasks", expected=401)
        error = await request("/auth/register", "POST", {"username": "bad", "password": "secret-marker" + "x" * 128}, expected=422)
        self.assertNotIn("secret-marker", str(error))
        alpha = (await request("/auth/register", "POST", {"username": "alpha", "password": password}, expected=201))["token"]
        beta = (await request("/auth/register", "POST", {"username": "beta", "password": password}, expected=201))["token"]
        self.assertEqual(await request("/tasks", token=alpha), [])
        task = await request("/tasks", "POST", {"title": "Study", "due_date": "2028-02-29",
                             "details": {"category": "Math", "subtasks": [{"title": "Read"}]}}, alpha, 201)
        self.assertTrue(task["created_at"].endswith("+00:00"))
        path = f"/tasks/{task['id']}"
        await request(path, "PUT", {"completed": True}, beta, 404)
        await request(path, "DELETE", token=beta, expected=404)
        await request(path, "PUT", {"title": None}, alpha, 422)
        await request(path, "PUT", {"due_date": "2026-02-29"}, alpha, 422)
        self.assertTrue((await request(path, "PUT", {"completed": True}, alpha))["completed_at"])
        await request("/tasks/batch", "PUT", {"ids": [task["id"]], "action": "archive"}, alpha)
        await request(path, "DELETE", token=alpha, expected=204)
        await request("/tasks/batch", "PUT", {"ids": [task["id"]], "action": "restore"}, alpha)
        focus = {"run_id": str(uuid4()), "task_id": task["id"], "ended_at": "2025-12-31T16:00:00Z", "seconds": 900}
        await request("/learning/focus", "POST", focus, beta, 404)
        for _ in range(2):
            await request("/learning/focus", "POST", focus, alpha, 204)
        await request("/learning/habit", "PUT", {"day": "2025-12-31", "note": "Read"}, alpha, 204)
        self.assertEqual(len((await request("/learning", token=alpha))["focus"]), 1)
        self.assertEqual((await request("/learning", token=beta))["habits"], [])
        backup = await request("/backup", token=alpha)
        self.assertEqual((await request("/backup", "POST", backup, alpha))["imported"], 0)
        self.assertEqual((await request("/backup", "POST", backup, beta))["imported"], 1)
        self.assertTrue((await request("/backup", "POST", backup, beta))["duplicate"])
        copied = (await request("/tasks", token=beta))[0]
        copied_record = (await request("/learning", token=beta))["focus"][0]
        self.assertNotEqual(copied["id"], task["id"])
        self.assertEqual(copied_record["task_id"], copied["id"])
        await request("/auth/logout", "POST", token=alpha, expected=204)
        await request("/tasks", token=alpha, expected=401)
        new_token = (await request("/auth/login", "POST", {"username": "alpha", "password": password}))["token"]
        await request("/profile/password", "PUT", {"current_password": password, "new_password": "new-test-passphrase"}, new_token, 204)
        await request("/profile", token=new_token, expected=401)
        for _ in range(9):
            await request("/auth/login", "POST", {"username": "alpha", "password": password}, expected=401)
        await request("/auth/login", "POST", {"username": "alpha", "password": password}, expected=429)


if __name__ == "__main__":
    unittest.main()
