import json
import sqlite3
from datetime import datetime, timezone

from app.config import DATABASE_PATH
from app.security import hash_password


def now():
  return datetime.now(timezone.utc).isoformat()


def j(value):
  return json.dumps(value, separators=(",", ":"))


SCHEMA = """
PRAGMA foreign_keys = OFF;
DROP TABLE IF EXISTS ToolCall;
DROP TABLE IF EXISTS AgentRun;
DROP TABLE IF EXISTS PilotMetric;
DROP TABLE IF EXISTS QAReport;
DROP TABLE IF EXISTS DemoPlan;
DROP TABLE IF EXISTS WorkflowTemplate;
DROP TABLE IF EXISTS ProgramTemplate;
DROP TABLE IF EXISTS FirmMemory;
DROP TABLE IF EXISTS DocumentChunk;
DROP TABLE IF EXISTS UploadedDocument;
DROP TABLE IF EXISTS Firm;
PRAGMA foreign_keys = ON;

CREATE TABLE Firm (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  size TEXT NOT NULL,
  region TEXT NOT NULL,
  projectTypes TEXT NOT NULL,
  currentTools TEXT NOT NULL,
  pilotGoals TEXT NOT NULL,
  targetWorkflows TEXT NOT NULL,
  onboardingStage TEXT NOT NULL DEFAULT 'DISCOVERY',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE UploadedDocument (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  type TEXT NOT NULL,
  filename TEXT NOT NULL,
  extractedText TEXT NOT NULL,
  parsedMetadata TEXT NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE DocumentChunk (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  uploadedDocumentId TEXT NOT NULL,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  tags TEXT NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE,
  FOREIGN KEY (uploadedDocumentId) REFERENCES UploadedDocument(id) ON DELETE CASCADE
);

CREATE TABLE FirmMemory (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  category TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.8,
  sourceDocumentId TEXT,
  evidenceText TEXT,
  tags TEXT NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE,
  FOREIGN KEY (sourceDocumentId) REFERENCES UploadedDocument(id) ON DELETE SET NULL
);

CREATE TABLE ProgramTemplate (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  title TEXT NOT NULL,
  projectType TEXT NOT NULL,
  departments TEXT NOT NULL,
  spaces TEXT NOT NULL,
  memoryKeysUsed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE WorkflowTemplate (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  title TEXT NOT NULL,
  projectType TEXT NOT NULL,
  stages TEXT NOT NULL,
  promptPack TEXT NOT NULL,
  checklist TEXT NOT NULL,
  memoryKeysUsed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE DemoPlan (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  title TEXT NOT NULL,
  projectType TEXT NOT NULL,
  agenda TEXT NOT NULL,
  successCriteria TEXT NOT NULL,
  memoryKeysUsed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE QAReport (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  title TEXT NOT NULL,
  projectType TEXT NOT NULL,
  findings TEXT NOT NULL,
  missingItems TEXT NOT NULL,
  riskLevel TEXT NOT NULL,
  memoryKeysUsed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE PilotMetric (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  metricName TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  source TEXT NOT NULL,
  recordedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE AgentRun (
  id TEXT NOT NULL PRIMARY KEY,
  firmId TEXT NOT NULL,
  agent TEXT NOT NULL,
  provider TEXT NOT NULL,
  mode TEXT NOT NULL,
  prompt TEXT NOT NULL,
  contextSnapshot TEXT NOT NULL,
  retrievedMemory TEXT NOT NULL,
  output TEXT NOT NULL,
  handoff TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'COMPLETED',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE
);

CREATE TABLE ToolCall (
  id TEXT NOT NULL PRIMARY KEY,
  agentRunId TEXT NOT NULL,
  name TEXT NOT NULL,
  input TEXT NOT NULL,
  output TEXT NOT NULL,
  status TEXT NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (agentRunId) REFERENCES AgentRun(id) ON DELETE CASCADE
);
"""


def main():
  DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
  connection = sqlite3.connect(DATABASE_PATH)
  connection.executescript(SCHEMA)

  firm_id = "firm_arcworks"
  rfp_id = "doc_rfp_school"
  standards_id = "doc_standards_revit"
  program_id = "doc_program_csv"
  created = now()

  connection.execute(
    """
    INSERT INTO Firm (id, name, slug, email, passwordHash, size, region, projectTypes, currentTools, pilotGoals, targetWorkflows, onboardingStage, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """,
    (
      firm_id,
      "ArcWorks Studio",
      "arcworks-studio",
      "pilot@snaptrude.test",
      hash_password("demo123"),
      "75-person regional architecture firm",
      "US Midwest",
      "K-12 schools, civic offices, adaptive reuse",
      "Revit, Rhino, Excel programs, PDF RFPs",
      "Turn RFPs into Snaptrude concept packages in under 10 days while preserving firm BIM standards.",
      "RFP-to-program, site study, massing, adjacency planning, presentation, Revit export handoff",
      "PILOT_READY",
      created,
      created,
    ),
  )

  documents = [
    (
      rfp_id,
      "rfp",
      "Riverbend Middle School RFP.txt",
      "RFP requests a 650 student middle school with classrooms, media center, dining commons, gymnasium, administration, student support, site circulation, and a concept package for board review.",
      ["rfp", "school", "program"],
    ),
    (
      standards_id,
      "standard",
      "ArcWorks BIM and Presentation Standards.txt",
      "Firm standards require Revit room names, department codes, levels, shared parameters, diagram-first presentation boards, and export checklists before handoff.",
      ["standard", "revit", "presentation"],
    ),
    (
      program_id,
      "program",
      "Education Program CSV.txt",
      "Classroom average area 850 to 900 net square feet. Department groups include Learning, Administration, Commons, Athletics, Support, and Building Services.",
      ["program", "school", "area"],
    ),
  ]
  for doc_id, doc_type, filename, text, tags in documents:
    connection.execute(
      "INSERT INTO UploadedDocument (id, firmId, type, filename, extractedText, parsedMetadata, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      (doc_id, firm_id, doc_type, filename, text, j({"tags": tags, "parser": "python-seed"}), created),
    )
    connection.execute(
      "INSERT INTO DocumentChunk (id, firmId, uploadedDocumentId, category, text, tags, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      (f"chunk_{doc_id}", firm_id, doc_id, doc_type, text, j(tags), created),
    )

  memories = [
    ("mem_department", "department_standard", "education_department_groups", "Use Learning, Administration, Commons, Athletics, Support, and Building Services as school program groups.", 0.94, program_id, ["school", "department"]),
    ("mem_room_names", "room_naming", "client_room_names", "Prefer client-facing labels like Dining Commons, Media Center, Student Support, and Building Services.", 0.88, rfp_id, ["school", "room_names"]),
    ("mem_area", "area_rule", "classroom_average_area", "Plan standard classrooms around 850-900 net square feet unless the RFP says otherwise.", 0.9, program_id, ["school", "area"]),
    ("mem_timeline", "pilot_goal", "ten_day_concept_package", "Pilot goal is an RFP-to-concept package in under 10 days.", 0.92, rfp_id, ["pilot", "timeline"]),
    ("mem_revit", "revit_export_preference", "preserve_revit_parameters", "Preserve Revit room names, department codes, levels, and shared parameters during export handoff.", 0.91, standards_id, ["revit", "export"]),
  ]
  for memory_id, category, key, value, confidence, source_id, tags in memories:
    connection.execute(
      """
      INSERT INTO FirmMemory (id, firmId, category, key, value, confidence, sourceDocumentId, evidenceText, tags, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (memory_id, firm_id, category, key, value, confidence, source_id, value, j(tags), created, created),
    )

  memory_keys = j([memory[2] for memory in memories])
  connection.execute(
    "INSERT INTO ProgramTemplate (id, firmId, title, projectType, departments, spaces, memoryKeysUsed, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ("program_seed", firm_id, "Education Pilot Program Template", "school", j(["Learning", "Administration", "Commons", "Athletics", "Support", "Building Services"]), j(["Classrooms", "Media center", "Dining commons", "Gymnasium", "Student support", "MEP support"]), memory_keys, "DRAFT", created, created),
  )
  connection.execute(
    "INSERT INTO WorkflowTemplate (id, firmId, title, projectType, stages, promptPack, checklist, memoryKeysUsed, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ("workflow_seed", firm_id, "Snaptrude RFP-to-Concept Workflow", "school", j(["RFP intake", "Program generation", "Site study", "Massing", "Presentation", "Revit export"]), j(["Generate massing options from ArcWorks school program groups.", "Create adjacency diagrams for public, learning, service zones."]), j(["Confirm room list", "Check area totals", "Preserve Revit metadata"]), memory_keys, "DRAFT", created, created),
  )
  connection.execute(
    "INSERT INTO QAReport (id, firmId, title, projectType, findings, missingItems, riskLevel, memoryKeysUsed, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ("qa_seed", firm_id, "School Pilot QA Report", "school", j(["Program follows firm department groups.", "Export checklist includes Revit parameters."]), j(["Final classroom count", "Exact site constraints"]), "MEDIUM", memory_keys, "DRAFT", created, created),
  )
  connection.execute(
    "INSERT INTO DemoPlan (id, firmId, title, projectType, agenda, successCriteria, memoryKeysUsed, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ("demo_seed", firm_id, "School Pilot Training Demo", "school", j(["RFP upload", "Program generation", "Massing", "QA debrief", "Export handoff"]), j(["Concept package path is understood", "BIM manager accepts checklist"]), memory_keys, "DRAFT", created, created),
  )

  metrics = [
    ("metric_docs", "documents_processed", 3, "count"),
    ("metric_memories", "memory_records", 5, "count"),
    ("metric_artifacts", "draft_artifacts", 4, "count"),
    ("metric_hours", "estimated_hours_saved", 28, "hours"),
    ("metric_readiness", "workflow_readiness", 82, "score"),
  ]
  for metric_id, name, value, unit in metrics:
    connection.execute(
      "INSERT INTO PilotMetric (id, firmId, metricName, value, unit, source, recordedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      (metric_id, firm_id, name, value, unit, "python-seed", created),
    )

  output = {"summary": "Seeded Python backend demo workspace is ready.", "recommendations": ["Run the full pipeline."], "nextActions": ["Open the dashboard."], "risks": []}
  handoff = {"firmId": firm_id, "sourceDocumentIds": [rfp_id, standards_id, program_id], "memoryKeysUsed": json.loads(memory_keys), "artifactsCreated": [], "openQuestions": [], "risks": []}
  connection.execute(
    "INSERT INTO AgentRun (id, firmId, agent, provider, mode, prompt, contextSnapshot, retrievedMemory, output, handoff, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ("run_seed", firm_id, "analytics", "openai", "demo", "Seed demo workspace.", j({"firmId": firm_id}), j({"memoryKeysUsed": json.loads(memory_keys)}), j(output), j(handoff), "COMPLETED", created),
  )
  connection.execute(
    "INSERT INTO ToolCall (id, agentRunId, name, input, output, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ("tool_seed", "run_seed", "seedWorkspace", j({}), j({"ok": True}), "COMPLETED", created),
  )
  connection.commit()
  connection.close()
  print(f"Seeded Python backend database at {DATABASE_PATH}")
  print("Demo login: pilot@snaptrude.test / demo123")


if __name__ == "__main__":
  main()
