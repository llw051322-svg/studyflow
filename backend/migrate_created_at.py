import sqlite3

conn = sqlite3.connect("studyflow.db")

columns = [
    row[1]
    for row in conn.execute("PRAGMA table_info(tasks)").fetchall()
]

if "created_at" not in columns:
    conn.execute(
        "ALTER TABLE tasks ADD COLUMN created_at DATETIME"
    )

conn.execute("""
    UPDATE tasks
    SET created_at = CURRENT_TIMESTAMP
    WHERE created_at IS NULL
""")

conn.commit()
conn.close()

print("created_at 字段升级成功！")