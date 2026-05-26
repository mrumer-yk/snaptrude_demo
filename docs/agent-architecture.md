# Agent Architecture

LocalBite Agents uses a manager-agent pattern with Gemini as the provider and local deterministic fallback mode.

```mermaid
flowchart TD
  U["Restaurant user"] --> UI["Next.js app shell"]
  UI --> API["Agent run API"]
  API --> ORCH["Agent orchestrator"]
  ORCH --> CTX["Restaurant context builder"]
  ORCH --> TOOLS["Local tool layer"]
  ORCH --> GEM["Gemini generateContent"]
  ORCH --> DEMO["Demo fallback output"]
  TOOLS --> DB["SQLite via Prisma"]
  CTX --> DB
  GEM --> RUN["Agent run record"]
  DEMO --> RUN
  TOOLS --> TRACE["Tool call audit log"]
  ORCH --> APPR["Approval queue"]
  APPR --> EXEC["Approved action executor"]
  EXEC --> DB
```

## Provider

The provider is Gemini. The app calls the Gemini REST `generateContent` endpoint using `GEMINI_API_KEY` and `GEMINI_MODEL`.

When no API key exists, the orchestrator returns deterministic demo responses while still executing local context gathering, scoring, and audit logging.

## Agents

- `campaign-strategist`: builds campaign brief proposals and queues campaign creation for approval.
- `creator-match`: ranks creators by location, niche fit, engagement, quality, reliability, and expected ROI.
- `outreach`: drafts invite messages and queues invite creation for approval.
- `scheduling`: proposes visit windows and queues booking creation for approval.
- `roi-analyst`: calculates scorecards from deliverable metrics.
- `memory`: writes durable workspace memory.

## Tools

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

## Approval Policy

Agents may read, rank, draft, and summarize directly. Business-impacting writes are approval-gated:

- Campaign creation
- Creator invite creation
- Visit scheduling

The approval executor parses the proposed action, verifies restaurant ownership, executes the write, and stores the result.
