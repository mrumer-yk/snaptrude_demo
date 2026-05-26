# LocalBite Agents

LocalBite Agents is a FoodFluence-inspired, non-clone MVP for restaurants that run local creator campaigns. The product is built around an agentic AI operating model: campaign strategy, creator matching, outreach drafts, scheduling proposals, ROI analysis, durable memory, and human approval gates.

Gemini is the AI provider. The app also runs in deterministic demo mode when `GEMINI_API_KEY` is not set.

## What This Solves

Restaurants often coordinate creator campaigns through DMs, spreadsheets, and guesswork. LocalBite Agents focuses on the operational slice that matters most:

- Pick creators using local fit and ROI signals.
- Draft campaigns and invite copy without automatically sending anything.
- Propose visit schedules without changing the restaurant calendar until approved.
- Track deliverables, redemptions, attributed revenue, and campaign ROI.
- Store durable memory so future agent runs reuse restaurant preferences and past learnings.

## Stack

- Next.js, React, TypeScript
- Tailwind CSS
- Prisma with SQLite
- Gemini REST API via `generateContent`
- Local credential auth for the demo workspace
- Zod validation

## Local Setup

```bash
npm.cmd install
copy .env.example .env
npm.cmd run setup
npm.cmd run dev
```

Open `http://localhost:3000`.

Demo login:

```text
owner@localbite.test
demo123
```

## Gemini Provider

Set a Gemini API key in `.env` to use live Gemini output:

```bash
GEMINI_API_KEY="your-key"
GEMINI_MODEL="gemini-3.5-flash"
```

If no key is set, the app still works with deterministic demo-mode agent outputs. Agent runs are always recorded with provider `gemini` and mode `gemini`, `demo`, or `demo-fallback`.

## Scripts

```bash
npm.cmd run dev
npm.cmd run build
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
npm.cmd run db:push
npm.cmd run db:seed
```

## Agent Stack

- Campaign Strategist Agent
- Creator Match Agent
- Outreach Agent
- Scheduling Agent
- ROI Analyst Agent
- Memory Agent

Risky tools are gated by approvals. Creating campaigns, sending invites, and scheduling visits produce pending approval records first. Approving the action executes the database change and records the result.

## GitHub Notes

This repo is designed to be pushed as a clean local GitHub project. It intentionally avoids live social scraping, real DMs, payments, or platform integrations in v1.
