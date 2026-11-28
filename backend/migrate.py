import sqlite3

conn = sqlite3.connect("studyflow.db")

conn.execute("ALTER TABLE tasks ADD COLUMN due_date VARCHAR(10) DEFAULT ''")
conn.execute("ALTER TABLE tasks ADD COLUMN priority VARCHAR(10) DEFAULT 'medium'")

conn.commit()
conn.close()

print("数据库字段升级成功！")