"use client";

import type React from "react";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  Bot,
  Brain,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers3,
  LogOut,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  Workflow
} from "lucide-react";
import { copilotAgents, type CopilotAgentKey, type CopilotOutput } from "@/lib/snaptrude/types";

type Firm = {
  id: string;
  name: string;
  size: string;
  region: string;
  projectTypes: string;
  currentTools: string;
  pilotGoals: string;
  targetWorkflows: string;
  onboardingStage: string;
};

type UploadedDocument = {
  id: string;
  type: string;
  filename: string;
  extractedText: string;
  parsedMetadata: string;
  createdAt: string;
};

type FirmMemory = {
  id: string;
  category: string;
  key: string;
  value: string;
  confidence: number;
  sourceDocumentId?: string | null;
  evidenceText?: string | null;
  tags: string;
};

type TemplateArtifact = {
  id: string;
  title: string;
  projectType: string;
  status: string;
  memoryKeysUsed: string;
  departments?: string;
  spaces?: string;
  stages?: string;
  promptPack?: string;
  checklist?: string;
  agenda?: string;
  successCriteria?: string;
  findings?: string;
  missingItems?: string;
  riskLevel?: string;
};

type PilotMetric = {
  id: string;
  metricName: string;
  value: number;
  unit: string;
  source: string;
  recordedAt: string;
};

type AgentRun = {
  id: string;
  agent: string;
  mode: string;
  prompt: string;
  output: string;
  handoff: string;
  createdAt: string;
  toolCalls: Array<{ id: string; name: string; status: string }>;
};

type DashboardData = {
  firm: Firm;
  documents: UploadedDocument[];
  memories: FirmMemory[];
  programTemplates: TemplateArtifact[];
  workflowTemplates: TemplateArtifact[];
  qaReports: TemplateArtifact[];
  demoPlans: TemplateArtifact[];
  pilotMetrics: PilotMetric[];
  agentRuns: AgentRun[];
};

type AgentResult = {
  mode: string;
  output: CopilotOutput;
  handoff: {
    memoryKeysUsed: string[];
    artifactsCreated: Array<{ type: string; id: string }>;
    openQuestions: string[];
    risks: string[];
  };
  toolCalls: Array<{ name: string; status: string }>;
};

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: Building2 },
  { id: "upload", label: "Upload Center", icon: Upload },
  { id: "pipeline", label: "Agent Pipeline", icon: Bot },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "programs", label: "Programs", icon: Layers3 },
  { id: "workflows", label: "Workflows", icon: Workflow },
  { id: "qa", label: "QA Reports", icon: ClipboardCheck },
  { id: "demos", label: "Training Demos", icon: BookOpenCheck },
  { id: "analytics", label: "Analytics", icon: BarChart3 }
] as const;

function parseJson<T>(value: string | undefined, fallback: T): T {
  if (!value) {
    return fallback;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function formatMetricName(value: string) {
  return value
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function SectionHeader({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-5">
      <p className="metric-label">{kicker}</p>
      <h2 className="mt-1 text-2xl font-semibold text-ink">{title}</h2>
    </div>
  );
}

function Stat({
  label,
  value,
  icon: Icon
}: {
  label: string;
  value: string;
  icon: typeof Building2;
}) {
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="metric-label">{label}</p>
        <Icon className="h-4 w-4 text-lake" aria-hidden="true" />
      </div>
      <p className="mt-3 text-2xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function JsonList({ value }: { value: string | undefined }) {
  const items = parseJson<string[]>(value, []);

  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={`${item}-${index}`} className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {item}
        </li>
      ))}
    </ul>
  );
}

function SmallCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-50 px-3 py-3">
      <p className="metric-label">{label}</p>
      <p className="mt-1 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

export function AppShell({ initialData }: { initialData: DashboardData }) {
  const router = useRouter();
  const [active, setActive] = useState<(typeof navItems)[number]["id"]>("dashboard");
  const [agent, setAgent] = useState<CopilotAgentKey>("intake");
  const [prompt, setPrompt] = useState(
    "Prepare ArcWorks for a Snaptrude school pilot using uploaded RFP, program, and standards."
  );
  const [uploadText, setUploadText] = useState("");
  const [uploadFilename, setUploadFilename] = useState("Pilot Notes.txt");
  const [uploadType, setUploadType] = useState("standard");
  const [retrievalQuery, setRetrievalQuery] = useState("Generate a school program template.");
  const [retrievalResult, setRetrievalResult] = useState<{
    memoryKeysUsed: string[];
    structuredMemories: FirmMemory[];
    sourceChunks: Array<{ id: string; text: string; uploadedDocumentId: string }>;
  } | null>(null);
  const [agentResult, setAgentResult] = useState<AgentResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const latestMetrics = useMemo(() => {
    const byName = new Map<string, PilotMetric>();
    for (const metric of initialData.pilotMetrics) {
      if (!byName.has(metric.metricName)) {
        byName.set(metric.metricName, metric);
      }
    }
    return Array.from(byName.values());
  }, [initialData.pilotMetrics]);

  const latestRun = initialData.agentRuns[0];
  const latestOutput = latestRun ? parseJson<CopilotOutput>(latestRun.output, {
    summary: "",
    recommendations: [],
    nextActions: [],
    risks: []
  }) : null;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/firms/${initialData.firm.id}/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: uploadFilename,
        type: uploadType,
        extractedText: uploadText || "Notes uploaded without body text."
      })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? payload.detail ?? "Upload failed.");
      return;
    }

    setUploadText("");
    router.refresh();
  }

  async function runAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setError("");
    const response = await fetch(`/api/firms/${initialData.firm.id}/agents/${agent}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, projectType: "school" })
    });
    setRunning(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? payload.detail ?? "Agent run failed.");
      return;
    }

    setAgentResult((await response.json()) as AgentResult);
    router.refresh();
  }

  async function runPipeline() {
    setRunning(true);
    setError("");
    const response = await fetch(`/api/firms/${initialData.firm.id}/pipeline/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt })
    });
    setRunning(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? payload.detail ?? "Pipeline failed. Check backend logs for details.");
      return;
    }

    router.refresh();
  }

  async function retrieveMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/firms/${initialData.firm.id}/memory/retrieve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task: "program_generation",
        projectType: "school",
        query: retrievalQuery
      })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setError(payload.error ?? payload.detail ?? "Memory retrieval failed.");
      return;
    }

    setRetrievalResult(await response.json());
  }

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r border-line bg-white px-4 py-5 lg:block">
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">Snaptrude Copilot</p>
            <p className="text-xs text-slate-500">Firm onboarding OS</p>
          </div>
        </div>
        <nav className="mt-8 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item.id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
                  selected
                    ? "bg-ink text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 px-5 py-4 backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="metric-label">{initialData.firm.onboardingStage}</p>
              <h1 className="mt-1 text-xl font-semibold text-ink">{initialData.firm.name}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={active}
                onChange={(event) => setActive(event.target.value as (typeof navItems)[number]["id"])}
                className="rounded-md border border-line bg-white px-3 py-2 text-sm lg:hidden"
              >
                {navItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => router.refresh()}
                title="Refresh"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white text-slate-600 hover:text-ink"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white text-slate-600 hover:text-ink"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-5 py-6">
          {error ? (
            <div className="mb-5 rounded-lg border border-tomato/30 bg-red-50 px-4 py-3 text-sm text-tomato">
              {error}
            </div>
          ) : null}

          {active === "dashboard" ? (
            <section>
              <SectionHeader kicker="Firm workspace" title="Enterprise Onboarding Dashboard" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Stat label="Documents" value={String(initialData.documents.length)} icon={FileText} />
                <Stat label="Memories" value={String(initialData.memories.length)} icon={Brain} />
                <Stat label="Artifacts" value={String(initialData.programTemplates.length + initialData.workflowTemplates.length + initialData.qaReports.length + initialData.demoPlans.length)} icon={Layers3} />
                <Stat label="Agent runs" value={String(initialData.agentRuns.length)} icon={Bot} />
              </div>
              <div className="mt-6 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
                <div className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold text-ink">Firm profile</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <SmallCard label="Size" value={initialData.firm.size} />
                    <SmallCard label="Region" value={initialData.firm.region} />
                    <SmallCard label="Current tools" value={initialData.firm.currentTools} />
                    <SmallCard label="Project types" value={initialData.firm.projectTypes} />
                  </div>
                  <p className="mt-4 text-sm leading-6 text-slate-600">{initialData.firm.pilotGoals}</p>
                </div>
                <div className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold text-ink">Latest agent output</p>
                  {latestOutput ? (
                    <div className="mt-3">
                      <p className="text-sm leading-6 text-slate-700">{latestOutput.summary}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {latestRun.toolCalls.map((tool) => (
                          <span key={tool.id} className="rounded-md border border-line px-2 py-1 text-xs text-slate-600">
                            {tool.name}: {tool.status}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">No agent run yet.</p>
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {active === "upload" ? (
            <section>
              <SectionHeader kicker="Source material" title="Upload Center" />
              <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
                <form onSubmit={uploadDocument} className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold text-ink">Add text, RFP, CSV, or standards notes</p>
                  <input
                    value={uploadFilename}
                    onChange={(event) => setUploadFilename(event.target.value)}
                    className="mt-4 w-full rounded-md border border-line px-3 py-2 text-sm"
                    placeholder="Filename"
                  />
                  <select
                    value={uploadType}
                    onChange={(event) => setUploadType(event.target.value)}
                    className="mt-3 w-full rounded-md border border-line bg-white px-3 py-2 text-sm"
                  >
                    <option value="rfp">RFP</option>
                    <option value="excel_program">Excel/program</option>
                    <option value="standard">Firm standard</option>
                    <option value="bim_standard">BIM/Revit notes</option>
                    <option value="presentation">Presentation template</option>
                  </select>
                  <textarea
                    value={uploadText}
                    onChange={(event) => setUploadText(event.target.value)}
                    className="mt-3 min-h-44 w-full rounded-md border border-line px-3 py-2 text-sm leading-6"
                    placeholder="Paste RFP text, CSV rows, standards, or BIM notes..."
                  />
                  <button type="submit" className="mt-4 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Save document
                  </button>
                </form>
                <div className="rounded-lg border border-line bg-white">
                  <div className="divide-y divide-line">
                    {initialData.documents.map((document) => (
                      <div key={document.id} className="px-4 py-4">
                        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                          <div>
                            <p className="font-semibold text-ink">{document.filename}</p>
                            <p className="text-sm text-slate-500">{document.type}</p>
                          </div>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                            {document.extractedText.length} chars
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                          {document.extractedText}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {active === "pipeline" ? (
            <section>
              <SectionHeader kicker="Agent orchestration" title="Intake to Analytics Pipeline" />
              <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
                <form onSubmit={runAgent} className="rounded-lg border border-line bg-white p-4">
                  <label className="block text-sm font-medium text-slate-700">
                    Agent
                    <select
                      value={agent}
                      onChange={(event) => setAgent(event.target.value as CopilotAgentKey)}
                      className="mt-2 w-full rounded-md border border-line bg-white px-3 py-2"
                    >
                      {copilotAgents.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mt-4 block text-sm font-medium text-slate-700">
                    Prompt
                    <textarea
                      value={prompt}
                      onChange={(event) => setPrompt(event.target.value)}
                      className="mt-2 min-h-36 w-full rounded-md border border-line px-3 py-2 text-sm leading-6"
                    />
                  </label>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={running}
                      className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      {running ? "Running" : "Run agent"}
                    </button>
                    <button
                      type="button"
                      disabled={running}
                      onClick={runPipeline}
                      className="inline-flex items-center gap-2 rounded-md border border-line bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
                    >
                      <Workflow className="h-4 w-4" aria-hidden="true" />
                      Run full pipeline
                    </button>
                  </div>
                </form>
                <div className="rounded-lg border border-line bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-ink">Run result</p>
                    <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-lake">
                      {agentResult?.mode ?? "ready"}
                    </span>
                  </div>
                  {agentResult ? (
                    <div className="mt-4 space-y-4">
                      <p className="text-sm leading-6 text-slate-700">{agentResult.output.summary}</p>
                      <ResultList title="Recommendations" items={agentResult.output.recommendations} />
                      <ResultList title="Next actions" items={agentResult.output.nextActions} />
                      <ResultList title="Risks" items={agentResult.output.risks} tone="risk" />
                      <div>
                        <p className="metric-label">Handoff</p>
                        <div className="mt-2 rounded-md bg-slate-50 p-3 text-sm text-slate-700">
                          Memory: {agentResult.handoff.memoryKeysUsed.join(", ") || "none"} · Artifacts:{" "}
                          {agentResult.handoff.artifactsCreated.length}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3">
                      {copilotAgents.map((item, index) => (
                        <div key={item.key} className="flex items-start gap-3 rounded-md bg-slate-50 p-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-xs font-semibold text-ink">
                            {index + 1}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-ink">{item.name}</p>
                            <p className="mt-1 text-sm leading-6 text-slate-600">{item.role}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {active === "memory" ? (
            <section>
              <SectionHeader kicker="Firm defensibility" title="Memory Explorer" />
              <form onSubmit={retrieveMemory} className="mb-5 flex flex-col gap-3 rounded-lg border border-line bg-white p-4 md:flex-row">
                <input
                  value={retrievalQuery}
                  onChange={(event) => setRetrievalQuery(event.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 text-sm"
                />
                <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Retrieve
                </button>
              </form>
              {retrievalResult ? (
                <div className="mb-5 rounded-lg border border-lake/30 bg-blue-50 p-4">
                  <p className="font-semibold text-ink">Retrieved memory keys</p>
                  <p className="mt-2 text-sm text-slate-700">{retrievalResult.memoryKeysUsed.join(", ")}</p>
                </div>
              ) : null}
              <div className="grid gap-4 xl:grid-cols-2">
                {initialData.memories.map((memory) => (
                  <div key={memory.id} className="rounded-lg border border-line bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink">{memory.key}</p>
                        <p className="mt-1 text-xs uppercase text-slate-500">{memory.category}</p>
                      </div>
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                        {Math.round(memory.confidence * 100)}%
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-700">{memory.value}</p>
                    {memory.evidenceText ? (
                      <p className="mt-3 border-l-2 border-line pl-3 text-xs leading-5 text-slate-500">
                        {memory.evidenceText}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {active === "programs" ? (
            <ArtifactSection
              kicker="Program templates"
              title="RFP and Excel to Snaptrude Program"
              artifacts={initialData.programTemplates}
              render={(artifact) => (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="metric-label">Departments</p>
                    <JsonList value={artifact.departments} />
                  </div>
                  <div>
                    <p className="metric-label">Spaces</p>
                    <pre className="mt-2 max-h-60 overflow-auto rounded-md bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                      {JSON.stringify(parseJson(artifact.spaces, []), null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            />
          ) : null}

          {active === "workflows" ? (
            <ArtifactSection
              kicker="Workflow templates"
              title="Snaptrude-Ready Workflow Packs"
              artifacts={initialData.workflowTemplates}
              render={(artifact) => (
                <div className="grid gap-4 md:grid-cols-3">
                  <div>
                    <p className="metric-label">Stages</p>
                    <JsonList value={artifact.stages} />
                  </div>
                  <div>
                    <p className="metric-label">Prompt pack</p>
                    <JsonList value={artifact.promptPack} />
                  </div>
                  <div>
                    <p className="metric-label">Checklist</p>
                    <JsonList value={artifact.checklist} />
                  </div>
                </div>
              )}
            />
          ) : null}

          {active === "qa" ? (
            <ArtifactSection
              kicker="Validation"
              title="QA Reports"
              artifacts={initialData.qaReports}
              render={(artifact) => (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="metric-label">Findings</p>
                    <JsonList value={artifact.findings} />
                  </div>
                  <div>
                    <p className="metric-label">Missing items</p>
                    <JsonList value={artifact.missingItems} />
                    <p className="mt-3 text-sm font-semibold text-tomato">Risk: {artifact.riskLevel}</p>
                  </div>
                </div>
              )}
            />
          ) : null}

          {active === "demos" ? (
            <ArtifactSection
              kicker="Pilot enablement"
              title="Training Demo Plans"
              artifacts={initialData.demoPlans}
              render={(artifact) => (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="metric-label">Agenda</p>
                    <JsonList value={artifact.agenda} />
                  </div>
                  <div>
                    <p className="metric-label">Success criteria</p>
                    <JsonList value={artifact.successCriteria} />
                  </div>
                </div>
              )}
            />
          ) : null}

          {active === "analytics" ? (
            <section>
              <SectionHeader kicker="Pilot success" title="Enterprise Adoption Analytics" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {latestMetrics.map((metric) => (
                  <Stat
                    key={metric.id}
                    label={formatMetricName(metric.metricName)}
                    value={`${metric.value}${metric.unit === "percent" ? "%" : ` ${metric.unit}`}`}
                    icon={CheckCircle2}
                  />
                ))}
              </div>
              <div className="mt-5 rounded-lg border border-line bg-white p-4">
                <p className="font-semibold text-ink">Readiness narrative</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  This dashboard estimates onboarding readiness from uploaded documents, structured memories,
                  generated artifacts, QA coverage, and demo readiness. In a production integration, these
                  metrics would be connected to real Snaptrude usage and customer-success milestones.
                </p>
              </div>
            </section>
          ) : null}
        </main>
      </div>
    </div>
  );
}

function ResultList({
  title,
  items,
  tone = "normal"
}: {
  title: string;
  items: string[];
  tone?: "normal" | "risk";
}) {
  return (
    <div>
      <p className="metric-label">{title}</p>
      <ul className="mt-2 space-y-2">
        {items.length ? (
          items.map((item, index) => (
            <li
              key={`${title}-${index}`}
              className={`rounded-md px-3 py-2 text-sm leading-6 ${
                tone === "risk" ? "bg-amber-50 text-amber-800" : "bg-slate-50 text-slate-700"
              }`}
            >
              {item}
            </li>
          ))
        ) : (
          <li className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-500">None</li>
        )}
      </ul>
    </div>
  );
}

function ArtifactSection({
  kicker,
  title,
  artifacts,
  render
}: {
  kicker: string;
  title: string;
  artifacts: TemplateArtifact[];
  render: (artifact: TemplateArtifact) => React.ReactNode;
}) {
  return (
    <section>
      <SectionHeader kicker={kicker} title={title} />
      <div className="space-y-4">
        {artifacts.map((artifact) => (
          <div key={artifact.id} className="rounded-lg border border-line bg-white p-4">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="font-semibold text-ink">{artifact.title}</p>
                <p className="mt-1 text-sm text-slate-500">{artifact.projectType}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {artifact.status}
                </span>
              </div>
            </div>
            {render(artifact)}
            <p className="mt-4 text-xs text-slate-500">
              Memory used: {parseJson<string[]>(artifact.memoryKeysUsed, []).join(", ") || "none"}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
