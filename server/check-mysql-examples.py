"""Cross-check the portable SQL examples; this is not a MySQL-server test."""
import json
import sqlite3
from pathlib import Path

names = ["mysql-databases-tables", "mysql-data-changes", "mysql-select-filter-sort", "mysql-aggregates-grouping", "mysql-joins-null"]
for name in names:
    lesson = json.loads((Path(__file__).parent / "content" / (name + ".json")).read_text())
    with sqlite3.connect(":memory:") as connection:
        cursor = None
        for statement in lesson["example"]["code"].split(";"):
            if statement.strip():
                cursor = connection.execute(statement)
        actual = [list(row) for row in cursor.fetchall()]
        assert actual == lesson["expectedRows"], (name, actual, lesson["expectedRows"])
print("5 portable SQL example result sets verified using SQLite; MySQL-specific behavior is documented separately.")
