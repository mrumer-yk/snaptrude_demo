# Snaptrude Firm Onboarding Copilot Architecture

```mermaid
flowchart TD
  User["Customer Success / BIM Manager"] --> UI["Next.js App"]
  UI --> Rewrite["Next rewrite /api/* + pipeline proxy route"]
  Rewrite --> API["Python FastAPI Backend"]
  API --> Auth["Signed Cookie Auth"]
  UI --> Upload["Upload Center"]
  UI --> Pipeline["Agent Pipeline"]
  Upload --> API
  API --> Chunker["Text + CSV Chunking"]
  Chunker --> DB["SQLite"]
  Pipeline --> API
  API --> Orchestrator["Python Manager Agent Orchestrator"]
  Orchestrator --> Retrieval["Memory Retrieval"]
  Retrieval --> DB
  Orchestrator --> Tools["Artifact Tools"]
  Tools --> DB
  Orchestrator --> OpenAI["OpenAI-compatible API via Python"]
  Orchestrator --> Demo["Deterministic Fallback"]
  OpenAI --> Audit["AgentRun + ToolCall"]
  Demo --> Audit
  Audit --> DB
```

## Agent Order

```text
Intake -> Program -> Workflow -> QA -> Demo -> Analytics
```

## Key Design Point

The memory retrieval layer is intentionally explicit. Every agent run retrieves structured memories and source chunks, then records the memory keys used in the handoff. This keeps the product from becoming a generic chatbot and makes firm personalization inspectable.

## Runtime Split

```mermaid
flowchart LR
  Browser["Browser"] --> Frontend["Next.js localhost:3000"]
  Frontend --> Backend["FastAPI 127.0.0.1:8000"]
  Backend --> DB["SQLite database"]
  Backend --> Provider["OpenAI-compatible API or demo fallback"]
```

The backend owns auth, persistence, memory retrieval, agent orchestration, artifact creation, and audit logs. The frontend owns presentation and interaction only.

Single-agent runs use the live OpenAI-compatible provider when `OPENAI_API_KEY` exists. The full
pipeline uses deterministic artifact generation for the first five stages and a live OpenAI call
for the Analytics stage to avoid local proxy timeouts during demos.
