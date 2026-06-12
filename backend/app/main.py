from typing import Any

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .agents import create_document, run_agent, run_pipeline
from .db import cuid, get_db, row_to_dict, rows_to_dicts
from .memory import retrieve_firm_memory
from .security import create_session_token, hash_password, verify_password, verify_session_token
from .config import SESSION_COOKIE


app = FastAPI(title="Snaptrude Firm Onboarding Copilot API")

app.add_middleware(
  CORSMiddleware,
  allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
  allow_credentials=True,
  allow_methods=["*"],
  allow_headers=["*"],
)


class LoginBody(BaseModel):
  email: str
  password: str


class FirmCreateBody(BaseModel):
  name: str
  email: str
  password: str = "demo123"
  size: str = "50-100"
  region: str = "North America"
  projectTypes: str = "school, office, housing"
  currentTools: str = "Revit, Rhino, Excel"
  pilotGoals: str = "Accelerate RFP-to-concept workflows with Snaptrude."
  targetWorkflows: str = "RFP upload, programming, massing, presentation, Revit export"


class DocumentBody(BaseModel):
  filename: str
  type: str | None = None
  extractedText: str


class AgentBody(BaseModel):
  prompt: str
  projectType: str = "school"


class MemoryRetrieveBody(BaseModel):
  task: str
  projectType: str
  query: str


def get_session_firm_id(request: Request) -> str | None:
  return verify_session_token(request.cookies.get(SESSION_COOKIE))


def require_session_firm(request: Request, firm_id: str | None = None) -> str:
  session_firm_id = get_session_firm_id(request)
  if not session_firm_id:
    raise HTTPException(status_code=401, detail="Not authenticated.")
  if firm_id and firm_id != session_firm_id:
    raise HTTPException(status_code=403, detail="You do not have access to this firm.")
  return session_firm_id


def get_firm_or_404(firm_id: str):
  with get_db() as db:
    firm = row_to_dict(db.execute("SELECT * FROM Firm WHERE id = ?", (firm_id,)).fetchone())
  if not firm:
    raise HTTPException(status_code=404, detail="Firm not found.")
  return firm


def dashboard_data(firm_id: str) -> dict[str, Any]:
  get_firm_or_404(firm_id)
  with get_db() as db:
    firm = row_to_dict(db.execute("SELECT * FROM Firm WHERE id = ?", (firm_id,)).fetchone())
    documents = rows_to_dicts(db.execute("SELECT * FROM UploadedDocument WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    chunks = rows_to_dicts(db.execute("SELECT * FROM DocumentChunk WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    memories = rows_to_dicts(db.execute("SELECT * FROM FirmMemory WHERE firmId = ? ORDER BY updatedAt DESC", (firm_id,)).fetchall())
    program_templates = rows_to_dicts(db.execute("SELECT * FROM ProgramTemplate WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    workflow_templates = rows_to_dicts(db.execute("SELECT * FROM WorkflowTemplate WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    qa_reports = rows_to_dicts(db.execute("SELECT * FROM QAReport WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    demo_plans = rows_to_dicts(db.execute("SELECT * FROM DemoPlan WHERE firmId = ? ORDER BY createdAt DESC", (firm_id,)).fetchall())
    pilot_metrics = rows_to_dicts(db.execute("SELECT * FROM PilotMetric WHERE firmId = ? ORDER BY recordedAt DESC", (firm_id,)).fetchall())
    agent_runs = rows_to_dicts(db.execute("SELECT * FROM AgentRun WHERE firmId = ? ORDER BY createdAt DESC LIMIT 10", (firm_id,)).fetchall())
    for run in agent_runs:
      run["toolCalls"] = rows_to_dicts(
        db.execute("SELECT * FROM ToolCall WHERE agentRunId = ? ORDER BY createdAt ASC", (run["id"],)).fetchall()
      )
  return {
    "firm": firm,
    "documents": documents,
    "chunks": chunks,
    "memories": memories,
    "programTemplates": program_templates,
    "workflowTemplates": workflow_templates,
    "qaReports": qa_reports,
    "demoPlans": demo_plans,
    "pilotMetrics": pilot_metrics,
    "agentRuns": agent_runs,
  }


@app.get("/api/health")
def health():
  return {"ok": True, "service": "snaptrude-python-backend"}


@app.post("/api/auth/login")
def login(body: LoginBody, response: Response):
  email = body.email.lower().strip()
  with get_db() as db:
    firm = row_to_dict(db.execute("SELECT * FROM Firm WHERE email = ?", (email,)).fetchone())
  if not firm or not verify_password(body.password, firm["passwordHash"]):
    raise HTTPException(status_code=401, detail="Invalid email or password.")

  response.set_cookie(
    SESSION_COOKIE,
    create_session_token(firm["id"]),
    httponly=True,
    samesite="lax",
    secure=False,
    path="/",
  )
  return {"ok": True, "firm": firm}


@app.post("/api/auth/logout")
def logout(response: Response):
  response.delete_cookie(SESSION_COOKIE, path="/")
  return {"ok": True}


@app.get("/api/session")
def session(request: Request):
  firm_id = get_session_firm_id(request)
  if not firm_id:
    return {"firm": None}
  return {"firm": get_firm_or_404(firm_id)}


@app.post("/api/firms")
def create_firm(body: FirmCreateBody, response: Response):
  firm_id = cuid("firm")
  slug = body.name.lower().replace(" ", "-")
  with get_db() as db:
    db.execute(
      """
      INSERT INTO Firm (id, name, slug, email, passwordHash, size, region, projectTypes, currentTools, pilotGoals, targetWorkflows, onboardingStage)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      """,
      (
        firm_id,
        body.name,
        slug,
        body.email.lower().strip(),
        hash_password(body.password),
        body.size,
        body.region,
        body.projectTypes,
        body.currentTools,
        body.pilotGoals,
        body.targetWorkflows,
        "DISCOVERY",
      ),
    )
  response.set_cookie(SESSION_COOKIE, create_session_token(firm_id), httponly=True, samesite="lax", secure=False, path="/")
  return {"firm": get_firm_or_404(firm_id)}


@app.get("/api/firms/{firm_id}/dashboard")
def firm_dashboard(firm_id: str, request: Request):
  require_session_firm(request, firm_id)
  return dashboard_data(firm_id)


@app.post("/api/firms/{firm_id}/documents")
def add_document(firm_id: str, body: DocumentBody, request: Request):
  require_session_firm(request, firm_id)
  document = create_document(firm_id, body.filename, body.extractedText, body.type)
  return {"document": document}


@app.post("/api/firms/{firm_id}/agents/{agent_key}/run")
def run_one_agent(firm_id: str, agent_key: str, body: AgentBody, request: Request):
  require_session_firm(request, firm_id)
  try:
    return run_agent(firm_id, agent_key, body.prompt, body.projectType)
  except ValueError as error:
    raise HTTPException(status_code=400, detail=str(error)) from error


@app.post("/api/firms/{firm_id}/pipeline/run")
def run_agent_pipeline(firm_id: str, body: AgentBody, request: Request):
  require_session_firm(request, firm_id)
  return run_pipeline(firm_id, body.prompt)


@app.post("/api/firms/{firm_id}/memory/retrieve")
def retrieve_memory(firm_id: str, body: MemoryRetrieveBody, request: Request):
  require_session_firm(request, firm_id)
  return retrieve_firm_memory(firm_id, body.task, body.projectType, body.query)


@app.get("/api/firms/{firm_id}/artifacts")
def artifacts(firm_id: str, request: Request):
  require_session_firm(request, firm_id)
  data = dashboard_data(firm_id)
  return {
    "programTemplates": data["programTemplates"],
    "workflowTemplates": data["workflowTemplates"],
    "qaReports": data["qaReports"],
    "demoPlans": data["demoPlans"],
  }


@app.get("/api/firms/{firm_id}/pilot-report")
def pilot_report(firm_id: str, request: Request):
  require_session_firm(request, firm_id)
  data = dashboard_data(firm_id)
  return {
    "firm": data["firm"],
    "metrics": data["pilotMetrics"],
    "latestAgentRun": data["agentRuns"][0] if data["agentRuns"] else None,
  }
