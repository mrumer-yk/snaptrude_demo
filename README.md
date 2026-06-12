# Snaptrude Firm Onboarding Copilot

An agentic AI service layer for architecture firms adopting Snaptrude. The app converts firm documents, RFPs, Excel/program notes, design standards, BIM/Revit expectations, and past project knowledge into Snaptrude-ready onboarding workflows.

This is a pitch/demo product. It does **not** rebuild Snaptrude's BIM editor, massing engine, or Revit/Rhino export. It sits beside Snaptrude as a customer-success and enterprise-onboarding accelerator.

## What It Does

- Creates firm onboarding workspaces.
- Uploads RFPs, program spreadsheets, design standards, BIM/Revit notes, and presentation guidance.
- Extracts structured firm memory.
- Retrieves relevant memory for later agent runs.
- Generates program templates.
- Generates Snaptrude workflow templates and prompt packs.
- Generates QA reports against source requirements.
- Generates firm-specific training demo plans.
- Tracks pilot success metrics such as documents processed, structured memories, estimated hours saved, and workflow readiness.

## Agentic Workflow

The main pipeline runs in this order:

```text
Intake Agent
  -> Memory write
  -> Program Agent
  -> Workflow Agent
  -> QA Agent
  -> Demo Agent
  -> Analytics Agent
```

Agents can also be run manually from the Agent Pipeline screen.

```mermaid
sequenceDiagram
  actor User as Onboarding Lead
  participant UI as Copilot UI
  participant NX as Next.js Frontend
  participant API as FastAPI Backend
  participant ORCH as Python Agent Orchestrator
  participant MEM as Memory Retrieval
  participant DB as SQLite
  participant AI as OpenAI or Demo Fallback

  User->>UI: Upload RFP, program, standards
  UI->>NX: Browser request to /api/*
  NX->>API: Proxy to Python on port 8000
  API->>DB: Store documents and chunks
  User->>UI: Run pipeline
  UI->>API: Run pipeline
  API->>ORCH: Intake -> Program -> Workflow -> QA -> Demo -> Analytics
  ORCH->>MEM: Retrieve structured memories and chunks
  MEM->>DB: Query FirmMemory and DocumentChunk
  ORCH->>DB: Create draft artifacts
  ORCH->>AI: Generate structured summary when key exists
  AI-->>ORCH: JSON output or deterministic fallback
  ORCH->>DB: Store AgentRun and ToolCall audit
  ORCH-->>UI: Summary, handoff, risks, artifacts
```

## Memory Design

Memory is the core of the product. V1 uses two layers:

- **Structured memory**: typed firm preferences such as room naming, area rules, adjacency rules, department standards, presentation style, Revit export preferences, workflow preferences, and pilot goals.
- **Semantic fallback memory**: document chunks with tags and deterministic keyword/category retrieval. This is intentionally simple in v1 and can later become vector search.

Retrieval flow:

1. Agent receives task, project type, query, and firm ID.
2. System retrieves structured memories by task category.
3. System retrieves relevant document chunks by tags and keyword overlap.
4. Agent receives firm profile, memories, chunks, current artifacts, and schema.
5. Agent output cites `memoryKeysUsed` in its handoff.

```mermaid
flowchart LR
  Upload["Uploaded firm material"] --> Chunk["Document chunks"]
  Upload --> Extract["Intake extraction"]
  Extract --> Memory["FirmMemory records"]
  Agent["Agent task"] --> Retrieve["retrieveFirmMemory"]
  Memory --> Retrieve
  Chunk --> Retrieve
  Retrieve --> Prompt["Agent prompt context"]
  Prompt --> Artifact["Draft artifact"]
  Artifact --> Audit["AgentRun + ToolCall audit"]
```

## Data Model

```mermaid
erDiagram
  Firm ||--o{ UploadedDocument : uploads
  Firm ||--o{ DocumentChunk : indexes
  Firm ||--o{ FirmMemory : stores
  Firm ||--o{ ProgramTemplate : generates
  Firm ||--o{ WorkflowTemplate : generates
  Firm ||--o{ DemoPlan : generates
  Firm ||--o{ QAReport : validates
  Firm ||--o{ PilotMetric : tracks
  Firm ||--o{ AgentRun : audits
  UploadedDocument ||--o{ DocumentChunk : splits
  UploadedDocument ||--o{ FirmMemory : evidences
  AgentRun ||--o{ ToolCall : logs
```

Core entities:

- `Firm`
- `UploadedDocument`
- `DocumentChunk`
- `FirmMemory`
- `ProgramTemplate`
- `WorkflowTemplate`
- `DemoPlan`
- `QAReport`
- `PilotMetric`
- `AgentRun`
- `ToolCall`

## Main Screens

- Firm Dashboard
- Upload Center
- Agent Pipeline
- Memory Explorer
- Program Templates
- Workflow Templates
- QA Reports
- Training Demo Plans
- Pilot Analytics

## Tech Stack

- Next.js App Router frontend
- React + TypeScript UI
- Tailwind CSS
- Python FastAPI backend
- SQLite persistence
- Python standard-library SQLite access
- OpenAI-compatible API calls via Python `urllib` when `OPENAI_API_KEY` exists
- Default model: `gpt-4o-mini`
- Deterministic demo fallback when `OPENAI_API_KEY` is empty
- Pydantic request validation
- Local signed-cookie auth from the Python backend

The frontend intentionally does not own the backend logic anymore. Next.js proxies `/api/*`
requests to the Python service. The full pipeline has a dedicated Next route that waits for
the longer backend workflow and prevents local proxy timeouts.

```mermaid
flowchart LR
  Browser["Browser on localhost:3000"] --> Next["Next.js UI"]
  Next --> Proxy["/api/* rewrite + pipeline route"]
  Proxy --> FastAPI["FastAPI on 127.0.0.1:8000"]
  FastAPI --> SQLite["prisma/dev.db SQLite"]
  FastAPI --> OpenAI["OpenAI-compatible API when key exists"]
```

For demo reliability, **single-agent runs** call OpenAI directly. The **full pipeline** creates
all six artifacts quickly and calls OpenAI for the final Analytics Agent summary, so the investor
demo stays responsive while still proving live model integration.

## Local Setup

Windows PowerShell:

```powershell
npm.cmd install
copy .env.example .env
npm.cmd run setup
npm.cmd run dev
```

macOS/Linux:

```bash
npm install
cp .env.example .env
npm run setup
npm run dev
```

Open:

```text
http://localhost:3000
```

`npm run dev` starts both services:

- Python API: `http://127.0.0.1:8000`
- Next frontend: `http://localhost:3000`

## Demo Login

```text
Email: pilot@snaptrude.test
Password: demo123
```

Seeded demo firm:

- Firm: `ArcWorks Studio`
- Current tools: Revit, Rhino, Excel, PowerPoint, Bluebeam
- Project types: education, healthcare, workplace, mixed-use, renovation
- Seeded materials: school RFP, design standards, program CSV
- Seeded outputs: memories, program template, workflow template, QA report, demo plan, pilot metrics

## Environment Variables

```env
DATABASE_URL="file:./dev.db"
PYTHON_BACKEND_URL="http://127.0.0.1:8000"
OPENAI_API_KEY=""
OPENAI_MODEL="gpt-4o-mini"
OPENAI_BASE_URL="https://api.openai.com/v1"
AUTH_SECRET="replace-with-a-long-random-secret"
```

If `OPENAI_API_KEY` is empty, the app still works in demo mode. For real AI testing,
set `OPENAI_API_KEY` in `.env` and restart the Python backend.

The model id uses the letter `o`: `gpt-4o-mini`.

## API Routes

- `GET /api/health`
- `GET /api/session`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/firms`
- `GET /api/firms/:id/dashboard`
- `POST /api/firms/:id/documents`
- `POST /api/firms/:id/pipeline/run`
- `POST /api/firms/:id/agents/:agentKey/run`
- `POST /api/firms/:id/memory/retrieve`
- `GET /api/firms/:id/artifacts`
- `GET /api/firms/:id/pilot-report`

## Commands

```bash
npm run setup
npm run dev
npm run backend:dev
npm run frontend:dev
npm run backend:seed
npm run typecheck
npm run lint
npm run test
npm run build
```

On Windows PowerShell, use `npm.cmd` if `npm` is blocked by script policy.

## Validation

The smoke test verifies:

- Python FastAPI login works.
- Seeded firm exists.
- RFP, standards, and program documents exist.
- At least five structured memories exist.
- Memory retrieval returns relevant memories and source chunks.
- Program Agent creates a draft program template through the Python backend.

## V1 Constraints

- No private Snaptrude API calls.
- No native Revit parsing.
- Binary upload support is text-fallback only; BIM standards should be uploaded as notes or mock metadata.
- Vector embeddings are not required in v1; retrieval uses categories, tags, and keyword overlap.

## Why This Is Useful for Snaptrude

Snaptrude already sells an AI-native design OS for AEC, with firm-specific onboarding, standards, RFP-to-concept workflows, program generation, and Revit/Rhino continuity. This copilot helps customer success and enterprise teams convert firm knowledge into reusable Snaptrude onboarding assets faster.
