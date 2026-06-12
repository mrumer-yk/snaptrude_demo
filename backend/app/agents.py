import json
from typing import Any

from .db import cuid, get_db, row_to_dict, rows_to_dicts
from .memory import retrieve_firm_memory
from .openai_provider import generate_openai_output


AGENT_ORDER = ["intake", "program", "workflow", "qa", "demo", "analytics"]


def now_sql() -> str:
  from datetime import datetime, timezone

  return datetime.now(timezone.utc).isoformat()


def json_text(value: Any) -> str:
  return json.dumps(value, separators=(",", ":"))


def infer_document_type(filename: str, explicit_type: str | None) -> str:
  if explicit_type:
    return explicit_type
  lower = filename.lower()
  if "rfp" in lower:
    return "rfp"
  if "program" in lower or lower.endswith(".csv") or lower.endswith(".xlsx"):
    return "program"
  if "standard" in lower or "bim" in lower or "revit" in lower:
    return "standard"
  return "notes"


def tags_for_document(document_type: str, text: str) -> list[str]:
  tags = [document_type]
  lower = text.lower()
  for term in ["school", "hospital", "office", "housing", "renovation", "revit", "rhino", "massing"]:
    if term in lower:
      tags.append(term)
  return sorted(set(tags))


def chunk_text(text: str, size: int = 700) -> list[str]:
  cleaned = " ".join(text.split())
  if not cleaned:
    return ["Notes uploaded without body text."]
  return [cleaned[index:index + size] for index in range(0, len(cleaned), size)]


def create_document(firm_id: str, filename: str, extracted_text: str, document_type: str | None = None):
  doc_type = infer_document_type(filename, document_type)
  tags = tags_for_document(doc_type, extracted_text)
  document_id = cuid("doc")
  metadata = {"tags": tags, "parser": "python-text-parser", "source": "upload"}

  with get_db() as db:
    db.execute(
      """
      INSERT INTO UploadedDocument (id, firmId, type, filename, extractedText, parsedMetadata, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      """,
      (document_id, firm_id, doc_type, filename, extracted_text, json_text(metadata), now_sql()),
    )
    for index, chunk in enumerate(chunk_text(extracted_text)):
      db.execute(
        """
        INSERT INTO DocumentChunk (id, firmId, uploadedDocumentId, category, text, tags, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (cuid("chunk"), firm_id, document_id, doc_type, chunk, json_text(tags + [f"chunk_{index + 1}"]), now_sql()),
      )
  return get_document(document_id)


def get_document(document_id: str):
  with get_db() as db:
    return row_to_dict(db.execute("SELECT * FROM UploadedDocument WHERE id = ?", (document_id,)).fetchone())


def firm_context(firm_id: str) -> dict[str, Any]:
  with get_db() as db:
    firm = row_to_dict(db.execute("SELECT * FROM Firm WHERE id = ?", (firm_id,)).fetchone())
    documents = rows_to_dicts(db.execute("SELECT * FROM UploadedDocument WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    memories = rows_to_dicts(db.execute("SELECT * FROM FirmMemory WHERE firmId = ? ORDER BY updatedAt DESC", (firm_id,)).fetchall())
  return {"firm": firm, "documents": documents, "memories": memories}


def extract_memories_from_documents(firm_id: str) -> list[dict[str, Any]]:
  with get_db() as db:
    documents = rows_to_dicts(db.execute("SELECT * FROM UploadedDocument WHERE firmId = ?", (firm_id,)).fetchall())

  suggestions: list[dict[str, Any]] = []
  for document in documents:
    text = document["extractedText"].lower()
    source_id = document["id"]
    if "school" in text or "classroom" in text:
      suggestions.append({
        "category": "department_standard",
        "key": "education_department_groups",
        "value": "Use Learning, Administration, Commons, Athletics, Support, and Building Services as the default school program groups.",
        "confidence": 0.9,
        "sourceDocumentId": source_id,
        "evidenceText": "School RFP/program mentions classrooms, commons, athletics, support, and administration.",
        "tags": ["school", "program", "department"],
      })
    if "classroom" in text and ("850" in text or "900" in text):
      suggestions.append({
        "category": "area_rule",
        "key": "classroom_average_area",
        "value": "Plan standard classrooms around 850-900 net square feet unless the RFP says otherwise.",
        "confidence": 0.86,
        "sourceDocumentId": source_id,
        "evidenceText": "Uploaded program references classroom area bands.",
        "tags": ["school", "area", "classroom"],
      })
    if "revit" in text:
      suggestions.append({
        "category": "revit_export_preference",
        "key": "preserve_revit_parameters",
        "value": "Preserve Revit room names, department codes, levels, and shared parameters during export handoff.",
        "confidence": 0.88,
        "sourceDocumentId": source_id,
        "evidenceText": "Firm standards mention Revit handoff and shared parameters.",
        "tags": ["revit", "export", "bim"],
      })
    if "presentation" in text or "diagram" in text:
      suggestions.append({
        "category": "presentation_style",
        "key": "diagram_first_reviews",
        "value": "Use diagram-first design reviews with massing, adjacency, area summary, and export readiness on one board.",
        "confidence": 0.82,
        "sourceDocumentId": source_id,
        "evidenceText": "Firm material references presentation packages and design review diagrams.",
        "tags": ["presentation", "review"],
      })
  return suggestions


def upsert_memory(firm_id: str, memory: dict[str, Any]):
  with get_db() as db:
    existing = row_to_dict(
      db.execute(
        "SELECT * FROM FirmMemory WHERE firmId = ? AND key = ?",
        (firm_id, memory["key"]),
      ).fetchone()
    )
    if existing:
      db.execute(
        """
        UPDATE FirmMemory
        SET category = ?, value = ?, confidence = ?, sourceDocumentId = ?, evidenceText = ?, tags = ?, updatedAt = ?
        WHERE id = ?
        """,
        (
          memory["category"],
          memory["value"],
          memory.get("confidence", 0.8),
          memory.get("sourceDocumentId"),
          memory.get("evidenceText"),
          json_text(memory.get("tags", [])),
          now_sql(),
          existing["id"],
        ),
      )
      return existing["id"]
    memory_id = cuid("mem")
    db.execute(
      """
      INSERT INTO FirmMemory (id, firmId, category, key, value, confidence, sourceDocumentId, evidenceText, tags, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        memory_id,
        firm_id,
        memory["category"],
        memory["key"],
        memory["value"],
        memory.get("confidence", 0.8),
        memory.get("sourceDocumentId"),
        memory.get("evidenceText"),
        json_text(memory.get("tags", [])),
        now_sql(),
        now_sql(),
      ),
    )
    return memory_id


def demo_output(agent_key: str, firm: dict[str, Any], retrieval: dict[str, Any], prompt: str) -> dict[str, Any]:
  keys = retrieval["memoryKeysUsed"]
  firm_name = firm["name"] if firm else "the firm"
  if agent_key == "intake":
    return {
      "summary": f"Intake converted uploaded RFP, program, and standards into reusable firm memory for {firm_name}.",
      "recommendations": [
        "Keep education department groups as the first pilot convention.",
        "Use Revit export preferences as a QA gate before workflow approval.",
        "Capture open client terminology during the first live onboarding call.",
      ],
      "nextActions": ["Approve extracted memories.", "Run Program Agent for the school pilot."],
      "risks": ["Native Revit parsing is still represented by uploaded notes in v1."],
      "memoryKeysUsed": keys,
    }
  if agent_key == "program":
    return {
      "summary": "Program Agent generated a school program template using firm room naming, area rules, and department standards.",
      "recommendations": ["Confirm classroom counts against the RFP.", "Review commons and support spaces with the BIM manager."],
      "nextActions": ["Send draft program to QA Agent.", "Use template in Snaptrude concept setup."],
      "risks": ["Area assumptions need client confirmation where the RFP is vague."],
      "memoryKeysUsed": keys,
    }
  if agent_key == "workflow":
    return {
      "summary": "Workflow Agent produced a Snaptrude-ready onboarding workflow from RFP upload through Revit/Rhino export handoff.",
      "recommendations": ["Use prompt packs for site study, massing, adjacency, and presentation review.", "Make export checklist mandatory for pilot signoff."],
      "nextActions": ["Run QA Agent.", "Prepare training demo agenda."],
      "risks": ["Private Snaptrude APIs are not called in this local v1."],
      "memoryKeysUsed": keys,
    }
  if agent_key == "qa":
    return {
      "summary": "QA Agent flagged missing area confirmations, export assumptions, and unsupported room-count requirements.",
      "recommendations": ["Resolve missing room counts before marking templates firm-ready.", "Ask the client to confirm area multipliers."],
      "nextActions": ["Approve low-risk workflow sections.", "Route open questions to onboarding lead."],
      "risks": ["QA is based on uploaded text and seeded metadata, not native Revit files."],
      "memoryKeysUsed": keys,
    }
  if agent_key == "demo":
    return {
      "summary": "Demo Agent created a school pilot training plan tailored to the firm's standards and Snaptrude adoption goals.",
      "recommendations": ["Run a 45-minute RFP-to-massing demo.", "Use the generated QA report as the training debrief."],
      "nextActions": ["Schedule BIM manager review.", "Track readiness metrics after the demo."],
      "risks": ["Demo success depends on firm users bringing a real pilot brief."],
      "memoryKeysUsed": keys,
    }
  return {
    "summary": "Analytics Agent generated a pilot success summary across document processing, memory coverage, artifacts, and readiness.",
    "recommendations": ["Use readiness score in customer success reporting.", "Track user adoption weekly during the pilot."],
    "nextActions": ["Share pilot report with Snaptrude customer success.", "Prioritize unresolved QA items."],
    "risks": ["Estimated time saved is directional until connected to real usage telemetry."],
    "memoryKeysUsed": keys,
  }


def create_program_template(firm_id: str, memory_keys: list[str]):
  artifact_id = cuid("program")
  with get_db() as db:
    db.execute(
      """
      INSERT INTO ProgramTemplate (id, firmId, title, projectType, departments, spaces, memoryKeysUsed, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        artifact_id,
        firm_id,
        "Education Pilot Program Template",
        "school",
        json_text(["Learning", "Administration", "Commons", "Athletics", "Support", "Building Services"]),
        json_text(["Classrooms", "Media center", "Dining commons", "Gymnasium", "Student services", "MEP support"]),
        json_text(memory_keys),
        "DRAFT",
        now_sql(),
        now_sql(),
      ),
    )
  return artifact_id


def create_workflow_template(firm_id: str, memory_keys: list[str]):
  artifact_id = cuid("workflow")
  with get_db() as db:
    db.execute(
      """
      INSERT INTO WorkflowTemplate (id, firmId, title, projectType, stages, promptPack, checklist, memoryKeysUsed, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        artifact_id,
        firm_id,
        "RFP to Snaptrude School Concept Workflow",
        "school",
        json_text(["RFP intake", "Program setup", "Site study", "Massing options", "Adjacency review", "Presentation", "Revit/Rhino export handoff"]),
        json_text([
          "Generate a school massing option using ArcWorks department groups.",
          "Create an adjacency diagram that separates public, learning, and service zones.",
          "Prepare a Revit export checklist preserving room names and shared parameters.",
        ]),
        json_text(["Confirm RFP rooms", "Check area totals", "Review adjacency risks", "Verify export metadata"]),
        json_text(memory_keys),
        "DRAFT",
        now_sql(),
        now_sql(),
      ),
    )
  return artifact_id


def create_qa_report(firm_id: str, memory_keys: list[str]):
  artifact_id = cuid("qa")
  with get_db() as db:
    db.execute(
      """
      INSERT INTO QAReport (id, firmId, title, projectType, findings, missingItems, riskLevel, memoryKeysUsed, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        artifact_id,
        firm_id,
        "School Pilot QA Report",
        "school",
        json_text(["Program aligns with seeded department groups.", "Export workflow includes Revit parameter preservation.", "Area assumptions should be confirmed before final approval."]),
        json_text(["Exact classroom count", "Final client area multipliers", "Site-specific zoning constraints"]),
        "MEDIUM",
        json_text(memory_keys),
        "DRAFT",
        now_sql(),
        now_sql(),
      ),
    )
  return artifact_id


def create_demo_plan(firm_id: str, memory_keys: list[str]):
  artifact_id = cuid("demo")
  with get_db() as db:
    db.execute(
      """
      INSERT INTO DemoPlan (id, firmId, title, projectType, agenda, successCriteria, memoryKeysUsed, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        artifact_id,
        firm_id,
        "School Pilot Training Demo",
        "school",
        json_text(["RFP upload", "Program generation", "Massing in Snaptrude", "Adjacency review", "QA debrief", "Export handoff"]),
        json_text(["Team can create a concept package in under 10 days", "BIM manager accepts export checklist", "Pilot users understand memory-driven prompts"]),
        json_text(memory_keys),
        "DRAFT",
        now_sql(),
        now_sql(),
      ),
    )
  return artifact_id


def record_metrics(firm_id: str):
  with get_db() as db:
    documents = db.execute("SELECT COUNT(*) AS count FROM UploadedDocument WHERE firmId = ?", (firm_id,)).fetchone()["count"]
    memories = db.execute("SELECT COUNT(*) AS count FROM FirmMemory WHERE firmId = ?", (firm_id,)).fetchone()["count"]
    artifacts = sum(
      db.execute(f"SELECT COUNT(*) AS count FROM {table} WHERE firmId = ?", (firm_id,)).fetchone()["count"]
      for table in ["ProgramTemplate", "WorkflowTemplate", "QAReport", "DemoPlan"]
    )
    metrics = [
      ("documents_processed", documents, "count"),
      ("memory_records", memories, "count"),
      ("draft_artifacts", artifacts, "count"),
      ("estimated_hours_saved", max(8, artifacts * 4 + memories), "hours"),
      ("workflow_readiness", min(95, 50 + artifacts * 7 + memories), "score"),
    ]
    for name, value, unit in metrics:
      db.execute(
        "INSERT INTO PilotMetric (id, firmId, metricName, value, unit, source, recordedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (cuid("metric"), firm_id, name, float(value), unit, "python-analytics-agent", now_sql()),
      )


def run_agent(firm_id: str, agent_key: str, prompt: str, project_type: str = "school", use_model: bool = True) -> dict[str, Any]:
  if agent_key not in AGENT_ORDER:
    raise ValueError("Unknown agent key.")

  context = firm_context(firm_id)
  retrieval = retrieve_firm_memory(
    firm_id,
    "program_generation" if agent_key in ["intake", "program"] else "workflow_generation" if agent_key == "workflow" else "qa" if agent_key == "qa" else "demo_generation",
    project_type,
    prompt,
  )
  memory_keys = retrieval["memoryKeysUsed"]
  artifacts: list[dict[str, str]] = []
  tool_calls: list[dict[str, Any]] = [{"name": "retrieveFirmMemory", "input": {"agent": agent_key}, "output": {"memoryKeysUsed": memory_keys}, "status": "COMPLETED"}]

  if agent_key == "intake":
    created = []
    for memory in extract_memories_from_documents(firm_id):
      created.append(upsert_memory(firm_id, memory))
    tool_calls.append({"name": "writeFirmMemory", "input": {"count": len(created)}, "output": {"memoryIds": created}, "status": "COMPLETED"})
  elif agent_key == "program":
    artifacts.append({"type": "program_template", "id": create_program_template(firm_id, memory_keys)})
  elif agent_key == "workflow":
    artifacts.append({"type": "workflow_template", "id": create_workflow_template(firm_id, memory_keys)})
  elif agent_key == "qa":
    artifacts.append({"type": "qa_report", "id": create_qa_report(firm_id, memory_keys)})
  elif agent_key == "demo":
    artifacts.append({"type": "demo_plan", "id": create_demo_plan(firm_id, memory_keys)})
  elif agent_key == "analytics":
    record_metrics(firm_id)
    artifacts.append({"type": "pilot_report", "id": firm_id})

  model_prompt = f"Agent: {agent_key}\nFirm context: {json_text(context)}\nMemory: {json_text(retrieval)}\nTask: {prompt}"
  openai_output = generate_openai_output(model_prompt, memory_keys) if use_model else None
  output = openai_output or demo_output(agent_key, context["firm"], retrieval, prompt)
  mode = "openai" if openai_output else "demo"

  handoff = {
    "firmId": firm_id,
    "sourceDocumentIds": [document["id"] for document in context["documents"]],
    "memoryKeysUsed": memory_keys,
    "artifactsCreated": artifacts,
    "openQuestions": ["Confirm project-specific room counts and area multipliers before approval."],
    "risks": output.get("risks", []),
  }
  run_id = cuid("run")

  with get_db() as db:
    db.execute(
      """
      INSERT INTO AgentRun (id, firmId, agent, provider, mode, prompt, contextSnapshot, retrievedMemory, output, handoff, status, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        run_id,
        firm_id,
        agent_key,
        "openai",
        mode,
        prompt,
        json_text(context),
        json_text(retrieval),
        json_text(output),
        json_text(handoff),
        "COMPLETED",
        now_sql(),
      ),
    )
    for call in tool_calls:
      db.execute(
        "INSERT INTO ToolCall (id, agentRunId, name, input, output, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (cuid("tool"), run_id, call["name"], json_text(call["input"]), json_text(call["output"]), call["status"], now_sql()),
      )

  return {
    "mode": mode,
    "output": output,
    "handoff": handoff,
    "toolCalls": [{"name": call["name"], "status": call["status"]} for call in tool_calls],
  }


def run_pipeline(firm_id: str, prompt: str) -> dict[str, Any]:
  results = []
  for agent_key in AGENT_ORDER:
    results.append({
      "agent": agent_key,
      "result": run_agent(firm_id, agent_key, prompt, use_model=agent_key == "analytics"),
    })
  return {"ok": True, "sequence": AGENT_ORDER, "results": results}
