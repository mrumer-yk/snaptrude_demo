# LocalBite Agents

LocalBite Agents is a restaurant-first, agentic AI platform for running local creator campaigns. It is inspired by the problem space around FoodFluence-style creator marketing, but it is not a clone. The product focuses on a narrower and more practical problem: helping a restaurant plan campaigns, match creators, draft outreach, schedule visits, track deliverables, and understand ROI through a multi-agent AI operating layer.

The AI provider is Gemini. The app works with a real `GEMINI_API_KEY`, and it also includes deterministic demo mode so the project can run locally from GitHub without paid API access.

## Table of Contents

- [What We Built](#what-we-built)
- [Problem We Are Solving](#problem-we-are-solving)
- [Agentic AI Approach](#agentic-ai-approach)
- [System Architecture](#system-architecture)
- [Agent Run Flow](#agent-run-flow)
- [Approval Safety Model](#approval-safety-model)
- [Data Model](#data-model)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Local Setup](#local-setup)
- [Environment Variables](#environment-variables)
- [Demo Login](#demo-login)
- [Common Commands](#common-commands)
- [GitHub Setup and Push](#github-setup-and-push)
- [Testing and Verification](#testing-and-verification)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)

## What We Built

LocalBite Agents is a working full-stack MVP with:

- Restaurant login and workspace context.
- Agentic AI Command Center.
- Seeded local creator database.
- Creator fit scoring.
- Campaign creation.
- Campaign and creator dashboards.
- Approval queue for risky actions.
- Visit scheduling view.
- ROI scorecards.
- Persistent restaurant memory.
- Agent run audit logs and tool call traces.
- Gemini live provider mode.
- Local deterministic demo fallback.

The first screen after login is the actual restaurant dashboard, not a landing page.

## Problem We Are Solving

Restaurants often manage creator marketing through DMs, spreadsheets, informal visits, and unclear performance tracking. That creates several problems:

- It is hard to choose creators based on local business outcomes.
- Outreach and follow-up are repetitive.
- Visit scheduling is operationally messy.
- Creator content is not tied cleanly to redemptions or revenue.
- Restaurant owners do not know which creator campaign actually worked.
- Past campaign learnings are lost instead of reused.

LocalBite Agents solves the operational layer. It turns creator campaign management into a guided, agent-assisted workflow with memory, approvals, and ROI reporting.

## Agentic AI Approach

This project is designed as an agentic AI stack, not a simple chatbot and not just a CRUD dashboard.

The app uses a manager-agent pattern:

- The restaurant user gives a goal in the AI Command Center.
- The selected agent receives restaurant context, campaign history, creator data, memory, and tool results.
- The agent can reason over local context and generate structured output.
- Local tools handle deterministic business logic such as creator ranking and ROI calculation.
- Risky actions are not executed automatically.
- Approval-gated actions are stored in the approval queue.
- Every agent run is persisted with provider, mode, prompt, output, context snapshot, and tool calls.

### Agents

| Agent | Purpose |
| --- | --- |
| Campaign Strategist Agent | Turns restaurant goals into campaign briefs, offer ideas, KPI targets, and campaign creation proposals. |
| Creator Match Agent | Ranks creators by city, niche, engagement, quality, reliability, and expected ROI fit. |
| Outreach Agent | Drafts invite messages and queues invite creation for human approval. |
| Scheduling Agent | Proposes creator visit windows and queues booking creation for approval. |
| ROI Analyst Agent | Explains performance using views, engagement, redemptions, cost, revenue, ROAS, and ROI. |
| Memory Agent | Writes durable restaurant preferences and campaign learnings for future runs. |

### Agent Tools

The orchestrator supports these local tools:

- `searchCreators`
- `rankCreators`
- `draftInvite`
- `createCampaign`
- `createInvite`
- `proposeSchedule`
- `recordDeliverable`
- `calculateROI`
- `writeMemory`
- `readMemory`

Read, ranking, drafting, and analysis tools can run directly. Business-impacting actions go through the approval queue.

## System Architecture

These diagrams use Mermaid syntax. GitHub renders Mermaid diagrams directly in Markdown. You can also paste these blocks into Mermaid-compatible tools such as Mermaid Live Editor or mermade.io when you want to export diagrams for slides or email.

```mermaid
flowchart TD
  User["Restaurant Owner / Marketer"] --> Browser["Next.js App UI"]
  Browser --> Auth["Local Auth + Session Cookie"]
  Browser --> Dashboard["Restaurant Dashboard"]
  Browser --> Command["AI Command Center"]
  Command --> AgentAPI["POST /api/agent/run"]
  AgentAPI --> Orchestrator["Agent Orchestrator"]
  Orchestrator --> Context["Restaurant Context Builder"]
  Orchestrator --> Tools["Local Agent Tools"]
  Orchestrator --> Gemini["Gemini generateContent"]
  Orchestrator --> Demo["Deterministic Demo Fallback"]
  Context --> DB["SQLite Database via Prisma Client"]
  Tools --> DB
  Gemini --> RunLog["AgentRun Record"]
  Demo --> RunLog
  Tools --> ToolLog["ToolCall Audit Log"]
  Orchestrator --> Approvals["Approval Queue"]
  Approvals --> Executor["Approved Action Executor"]
  Executor --> DB
```

## Agent Run Flow

```mermaid
sequenceDiagram
  actor User as Restaurant User
  participant UI as AI Command Center
  participant API as Agent Run API
  participant ORCH as Agent Orchestrator
  participant DB as SQLite / Prisma
  participant GEM as Gemini
  participant APPR as Approval Queue

  User->>UI: Select agent and enter campaign goal
  UI->>API: POST /api/agent/run
  API->>ORCH: agent, prompt, restaurant session
  ORCH->>DB: Load restaurant, memory, campaigns, creators, metrics
  ORCH->>DB: Run deterministic tools
  alt GEMINI_API_KEY exists
    ORCH->>GEM: Send context, prompt, and tool results
    GEM-->>ORCH: Structured JSON output
  else No key or Gemini fails
    ORCH-->>ORCH: Build deterministic demo output
  end
  ORCH->>DB: Store AgentRun and ToolCall records
  alt Action needs approval
    ORCH->>APPR: Create pending Approval record
  end
  ORCH-->>API: Agent result
  API-->>UI: Summary, recommendations, next actions, risks
```

## Approval Safety Model

Agents can recommend and draft, but they cannot silently perform business-impacting changes.

Approval-gated actions:

- Creating campaigns from an agent proposal.
- Creating creator invites.
- Scheduling creator visits.

```mermaid
flowchart LR
  Agent["Agent proposes action"] --> Policy{"Does it change business state?"}
  Policy -->|"No"| Execute["Run tool directly"]
  Policy -->|"Yes"| Pending["Create pending approval"]
  Pending --> Review["Human reviews action JSON and rationale"]
  Review -->|"Approve"| Apply["Execute approved database write"]
  Review -->|"Reject"| Reject["Store rejection result"]
  Apply --> Audit["Persist result in approval record"]
  Reject --> Audit
```

This gives the product a practical agentic workflow: AI can plan, rank, draft, and analyze, while humans stay in control of campaign-changing actions.

## Data Model

The MVP uses SQLite locally and Prisma Client for database access. The setup script creates the schema and seeds the demo workspace.

```mermaid
erDiagram
  Restaurant ||--o{ Location : has
  Restaurant ||--o{ Campaign : owns
  Restaurant ||--o{ Memory : stores
  Restaurant ||--o{ AgentRun : creates
  Restaurant ||--o{ Approval : reviews
  Campaign ||--o{ Invite : includes
  Campaign ||--o{ Booking : schedules
  Campaign ||--o{ Deliverable : tracks
  Campaign ||--o{ Metric : measures
  Creator ||--o{ Invite : receives
  Creator ||--o{ Booking : attends
  Creator ||--o{ Deliverable : posts
  Creator ||--o{ Metric : produces
  AgentRun ||--o{ ToolCall : logs
  AgentRun ||--o{ Approval : proposes
  Booking ||--o{ Deliverable : may_have
  Deliverable ||--o{ Metric : has
```

Core tables:

- `Restaurant`: workspace owner, brand context, target audience, default offer, budget preference.
- `Location`: restaurant locations and service hours.
- `Creator`: seeded local creator profiles with platform, niche, engagement, reliability, and base rate.
- `Campaign`: campaign brief, goal, offer, target city, dates, budget, and status.
- `Invite`: creator invitation status, compensation, and message.
- `Booking`: proposed or confirmed creator visit.
- `Deliverable`: creator content record.
- `Metric`: views, engagement, redemptions, revenue, cost, and ROI inputs.
- `Memory`: persistent restaurant preferences and learnings.
- `AgentRun`: AI run log.
- `ToolCall`: tool audit trail.
- `Approval`: human review queue for risky actions.

## Tech Stack

| Layer | Technology |
| --- | --- |
| App framework | Next.js App Router |
| UI | React, TypeScript, Tailwind CSS, Lucide icons |
| API | Next.js route handlers |
| Database | SQLite |
| ORM/client | Prisma Client |
| Validation | Zod |
| AI provider | Gemini REST API via `generateContent` |
| Auth | Local credential auth with signed HTTP-only session cookie |
| Testing | TypeScript check, ESLint, smoke test script, production build |

## Project Structure

```text
app/
  api/
    agent/run/                 Agent execution endpoint
    approvals/[id]/            Approval approve/reject endpoint
    auth/login/                Login endpoint
    auth/logout/               Logout endpoint
    campaigns/                 Campaign APIs
    creators/                  Creator search/ranking API
    memory/                    Memory API
    reports/campaign/[id]/     ROI report API
  login/page.tsx               Login page
  page.tsx                     Authenticated app entry

components/
  app-shell.tsx                Main product UI
  login-form.tsx               Demo login form

lib/
  agent/
    orchestrator.ts            Manager-agent orchestration
    gemini.ts                  Gemini provider client
    demo.ts                    Deterministic fallback output
    tools.ts                   Agent tool layer
    types.ts                   Agent definitions
  auth.ts                      Session helpers
  creator-fit.ts               Creator fit scoring
  dashboard-data.ts            Dashboard query aggregation
  metrics.ts                   ROI math
  password.ts                  Password hashing
  prisma.ts                    Prisma client singleton

prisma/
  schema.prisma                Prisma schema
  bootstrap.ts                 Local SQLite schema bootstrap
  seed.ts                      Demo data seed

docs/
  agent-architecture.md        Additional architecture notes

scripts/
  smoke-test.ts                Data and ROI smoke test
```

## Local Setup

### Prerequisites

- Node.js 20 or newer.
- npm.
- Git.
- Optional: Gemini API key from Google AI Studio.

This project was built on Windows. Use `npm.cmd` in PowerShell if `npm` is blocked by the Windows script execution policy.

### Option 1: Download from GitHub

1. Open the GitHub repository page.
2. Click `Code`.
3. Click `Download ZIP`.
4. Extract the ZIP.
5. Open a terminal in the extracted folder.
6. Follow the install steps below.

### Option 2: Clone with Git

```bash
git clone https://github.com/YOUR_USERNAME/localbite-agents.git
cd localbite-agents
```

### Install and Run on Windows PowerShell

```powershell
npm.cmd install
copy .env.example .env
npm.cmd run setup
npm.cmd run dev
```

Open:

```text
http://localhost:3000
```

### Install and Run on macOS or Linux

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

## Environment Variables

Create `.env` from `.env.example`.

```env
DATABASE_URL="file:./dev.db"
GEMINI_API_KEY=""
GEMINI_MODEL="gemini-3.5-flash"
AUTH_SECRET="replace-with-a-long-random-secret"
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | SQLite database path used by Prisma Client. |
| `GEMINI_API_KEY` | No | Enables live Gemini responses. Empty value uses demo mode. |
| `GEMINI_MODEL` | No | Gemini model name used by the provider client. |
| `AUTH_SECRET` | Yes | Secret used to sign local session cookies. Replace before sharing a deployed version. |

## Demo Login

The seed script creates this workspace:

```text
Email: owner@localbite.test
Password: demo123
```

Seeded workspace:

- Restaurant: `Curry & Crave`
- City: `Austin`
- Campaigns: `Weekday Lunch Trial`, `Vegetarian Bowl Push`
- Creators: seeded Austin and Texas food creators
- Includes bookings, deliverables, metrics, memories, and one pending approval

## Common Commands

Windows:

```powershell
npm.cmd run dev
npm.cmd run build
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
npm.cmd run db:push
npm.cmd run db:seed
npm.cmd run setup
```

macOS or Linux:

```bash
npm run dev
npm run build
npm run typecheck
npm run lint
npm run test
npm run db:push
npm run db:seed
npm run setup
```

Command meanings:

- `dev`: starts the local Next.js server.
- `build`: generates Prisma Client and builds the production app.
- `typecheck`: runs TypeScript without emitting files.
- `lint`: runs ESLint with zero warnings allowed.
- `test`: runs the smoke test.
- `db:push`: bootstraps the SQLite schema.
- `db:seed`: resets and seeds demo data.
- `setup`: generates Prisma Client, bootstraps SQLite, and seeds data.

## GitHub Setup and Push

If this project is not already connected to a remote GitHub repository:

```bash
git init -b main
git add .
git commit -m "Initial LocalBite Agents MVP"
git remote add origin https://github.com/YOUR_USERNAME/localbite-agents.git
git push -u origin main
```

If the repo already exists locally and you only need to add the remote:

```bash
git remote add origin https://github.com/YOUR_USERNAME/localbite-agents.git
git push -u origin main
```

Before pushing, make sure `.env` is not committed. It is already ignored in `.gitignore`.

## Testing and Verification

The current verification flow:

```bash
npm run setup
npm run typecheck
npm run lint
npm run test
npm run build
```

Expected smoke test behavior:

- Seeded restaurant exists.
- At least six creators exist.
- Creator fit scoring returns a strong local match.
- Seeded campaign has positive ROAS.
- At least one pending approval exists.

Manual browser checks:

1. Log in with the demo account.
2. Open `AI Command`.
3. Run the Campaign Strategist or Creator Match agent.
4. Confirm the response includes summary, recommendations, next actions, risks, and tool calls.
5. Open `Approvals`.
6. Approve or reject a pending action.
7. Confirm the queue updates.
8. Open `Reports` and verify ROI metrics are visible.
9. Open `Memory` and add a new restaurant preference.

## How Gemini Mode Works

The provider client lives in `lib/agent/gemini.ts`.

When `GEMINI_API_KEY` is present:

1. The orchestrator builds restaurant context.
2. The selected agent runs deterministic local tools.
3. Tool results and context are sent to Gemini.
4. Gemini returns structured JSON:
   - `summary`
   - `recommendations`
   - `nextActions`
   - `riskFlags`
5. The app stores the run as mode `gemini`.

When `GEMINI_API_KEY` is missing:

1. The same local tools still run.
2. The app returns deterministic demo output from `lib/agent/demo.ts`.
3. The app stores the run as mode `demo`.

When Gemini fails:

1. The app falls back to deterministic output.
2. The run is stored as mode `demo-fallback`.
3. The risk flags explain the fallback.

## Creator Fit Scoring

Creator Match uses deterministic scoring so rankings are explainable and testable.

Current weighting:

- 30 percent location match.
- 25 percent engagement quality.
- 20 percent niche and audience match.
- 15 percent content quality.
- 10 percent reliability.

This keeps AI recommendations grounded in local business logic instead of relying only on a model response.

## ROI Metrics

ROI reports summarize:

- Views
- Likes
- Comments
- Saves
- Shares
- Engagement
- Redemptions
- Attributed revenue
- Creator cost
- ROAS
- Cost per redemption
- ROI percentage

The math lives in `lib/metrics.ts`.

## Security and Safety Notes

This is an MVP and should not be treated as production-ready without additional hardening.

Current safety features:

- HTTP-only signed session cookie.
- Local password hashing.
- Human approval queue for risky agent actions.
- Restaurant ownership checks before action execution.
- Audit records for agent runs and tool calls.
- `.env` ignored by Git.

Before production:

- Replace local auth with a production auth provider.
- Rotate `AUTH_SECRET`.
- Move SQLite to Postgres.
- Add role-based access control.
- Add rate limiting.
- Add request logging and monitoring.
- Add real integration permissions for email, calendar, and social APIs.

## Troubleshooting

### PowerShell blocks `npm`

Use:

```powershell
npm.cmd install
npm.cmd run dev
```

### Reset local data

```powershell
npm.cmd run setup
```

or on macOS/Linux:

```bash
npm run setup
```

### Gemini is not responding

Check:

- `.env` exists.
- `GEMINI_API_KEY` is set.
- `GEMINI_MODEL` is valid for your Google AI account.

The app still works in demo mode without a key.

### Port 3000 is already in use

Run Next on another port:

```bash
npm run dev -- -p 3001
```

Then open:

```text
http://localhost:3001
```

## Roadmap

Suggested next steps:

- Add a creator-facing portal.
- Add real email sending for approved outreach.
- Add Google Calendar or booking integrations for approved visit schedules.
- Add payment and payout tracking.
- Add Postgres plus vector search for deeper memory.
- Add campaign import/export.
- Add organization workspaces and role permissions.
- Add real social platform analytics through official APIs.
- Add deployment configuration for Vercel or Docker.

## License

No license has been selected yet. Add a license before publishing as an open-source repository.
