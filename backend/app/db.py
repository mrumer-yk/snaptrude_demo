from collections.abc import Iterable
from contextlib import contextmanager
import sqlite3

from .config import DATABASE_PATH


@contextmanager
def get_db():
  DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
  connection = sqlite3.connect(DATABASE_PATH)
  connection.row_factory = sqlite3.Row
  connection.execute("PRAGMA foreign_keys = ON")
  try:
    yield connection
    connection.commit()
  finally:
    connection.close()


def row_to_dict(row: sqlite3.Row | None):
  if row is None:
    return None
  return {key: row[key] for key in row.keys()}


def rows_to_dicts(rows: Iterable[sqlite3.Row]):
  return [row_to_dict(row) for row in rows]


def cuid(prefix: str = "py"):
  import uuid

  return f"{prefix}_{uuid.uuid4().hex}"

