import json
import re
from typing import Any

from .db import get_db, rows_to_dicts


TASK_CATEGORIES = {
  "program_generation": ["room_naming", "area_rule", "department_standard", "pilot_goal"],
  "workflow_generation": ["workflow_preference", "revit_export_preference", "presentation_style", "pilot_goal"],
  "qa": ["room_naming", "area_rule", "adjacency_rule", "department_standard", "revit_export_preference"],
  "demo_generation": ["presentation_style", "workflow_preference", "pilot_goal", "department_standard"],
}


def parse_json_list(value: str | None) -> list[str]:
  if not value:
    return []
  try:
    parsed = json.loads(value)
    if isinstance(parsed, list):
      return [str(item) for item in parsed]
  except json.JSONDecodeError:
    return []
  return []


def keywords(text: str) -> set[str]:
  return {word for word in re.findall(r"[a-z0-9]+", text.lower()) if len(word) > 2}


def score_text(row: dict[str, Any], query_terms: set[str], project_type: str, preferred_categories: list[str]) -> float:
  tags = parse_json_list(row.get("tags"))
  haystack = " ".join([
    str(row.get("category", "")),
    str(row.get("key", "")),
    str(row.get("value", "")),
    str(row.get("text", "")),
    " ".join(tags),
  ]).lower()
  score = 0.0
  for term in query_terms:
    if term in haystack:
      score += 1.0
  if project_type.lower() in haystack:
    score += 2.5
  if row.get("category") in preferred_categories:
    score += 2.0
  return score


def retrieve_firm_memory(firm_id: str, task: str, project_type: str, query: str) -> dict[str, Any]:
  preferred = TASK_CATEGORIES.get(task, [])
  query_terms = keywords(f"{query} {project_type} {task}")

  with get_db() as db:
    memories = rows_to_dicts(
      db.execute(
        "SELECT * FROM FirmMemory WHERE firmId = ? ORDER BY updatedAt DESC",
        (firm_id,),
      ).fetchall()
    )
    chunks = rows_to_dicts(
      db.execute(
        "SELECT * FROM DocumentChunk WHERE firmId = ? ORDER BY createdAt DESC",
        (firm_id,),
      ).fetchall()
    )

  ranked_memories = sorted(
    memories,
    key=lambda row: score_text(row, query_terms, project_type, preferred),
    reverse=True,
  )
  ranked_chunks = sorted(
    chunks,
    key=lambda row: score_text(row, query_terms, project_type, preferred),
    reverse=True,
  )

  selected_memories = [memory for memory in ranked_memories if score_text(memory, query_terms, project_type, preferred) > 0][:8]
  if not selected_memories:
    selected_memories = ranked_memories[:5]

  selected_chunks = [chunk for chunk in ranked_chunks if score_text(chunk, query_terms, project_type, preferred) > 0][:6]
  if not selected_chunks:
    selected_chunks = ranked_chunks[:3]

  return {
    "structuredMemories": selected_memories,
    "sourceChunks": selected_chunks,
    "memoryKeysUsed": [memory["key"] for memory in selected_memories],
  }

