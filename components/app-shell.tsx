"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bot,
  Brain,
  CalendarDays,
  Check,
  CheckSquare,
  Clock,
  DollarSign,
  LayoutDashboard,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  X
} from "lucide-react";
import { agents, type AgentKey, type AgentOutput } from "@/lib/agent/types";

type Location = {
  id: string;
  name: string;
  address: string;
  city: string;
  serviceHours: string;
};

type Restaurant = {
  id: string;
  name: string;
  category: string;
  description: string;
  city: string;
  cuisine: string;
  audience: string;
  defaultOffer: string;
  budgetPreference: number;
  locations: Location[];
};

type Creator = {
  id: string;
  name: string;
  handle: string;
  city: string;
  primaryPlatform: string;
  niches: string;
  followerCount: number;
  engagementRate: number;
  averageViews: number;
  baseRate: number;
  fitScore: number;
};

type Campaign = {
  id: string;
  title: string;
  goal: string;
  offer: string;
  budget: number;
  targetCity: string;
  status: string;
  startDate: string;
  endDate: string;
  invites: Array<{ id: string; status: string; compensation: number; creator?: Creator }>;
};

type Booking = {
  id: string;
  scheduledAt: string;
  status: string;
  notes: string;
  creator: Creator;
  campaign: Campaign;
  location: Location;
};

type Approval = {
  id: string;
  toolName: string;
  proposedAction: string;
  rationale: string;
  status: string;
  result?: string | null;
  createdAt: string;
};

type Memory = {
  id: string;
  type: string;
  key: string;
  value: string;
  confidence: number;
  source: string;
};

type AgentRun = {
  id: string;
  agent: string;
  provider: string;
  mode: string;
  prompt: string;
  output: string;
  createdAt: string;
  toolCalls: Array<{ id: string; name: string; status: string; input: string; output: string }>;
};

type CampaignReport = {
  campaignId: string;
  title: string;
  summary: {
    views: number;
    engagement: number;
    redemptions: number;
    attributedRevenue: number;
    cost: number;
    roas: number;
    costPerRedemption: number;
    roiPercent: number;
  };
};

type DashboardData = {
  restaurant: Restaurant;
  campaigns: Campaign[];
  creators: Creator[];
  bookings: Booking[];
  approvals: Approval[];
  memories: Memory[];
  agentRuns: AgentRun[];
  campaignReports: CampaignReport[];
};

type AgentRunResult = {
  provider: string;
  mode: string;
  output: AgentOutput;
  toolCalls: Array<{ name: string; status: string }>;
  approvals: Approval[];
};

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "command", label: "AI Command", icon: Bot },
  { id: "campaigns", label: "Campaigns", icon: Target },
  { id: "creators", label: "Creators", icon: Users },
  { id: "approvals", label: "Approvals", icon: CheckSquare },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "memory", label: "Memory", icon: Brain }
] as const;

function currency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function compact(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact" }).format(value);
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function safeJson(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function Stat({
  label,
  value,
  icon: Icon
}: {
  label: string;
  value: string;
  icon: typeof LayoutDashboard;
}) {
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="metric-label">{label}</p>
        <Icon className="h-4 w-4 text-basil" aria-hidden="true" />
      </div>
      <p className="mt-3 text-2xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function SectionHeader({ title, kicker }: { title: string; kicker: string }) {
  return (
    <div className="mb-5 flex flex-col gap-1">
      <p className="metric-label">{kicker}</p>
      <h2 className="text-2xl font-semibold tracking-normal text-ink">{title}</h2>
    </div>
  );
}

export function AppShell({ initialData }: { initialData: DashboardData }) {
  const router = useRouter();
  const [active, setActive] = useState<(typeof navItems)[number]["id"]>("dashboard");
  const [agent, setAgent] = useState<AgentKey>("campaign-strategist");
  const [prompt, setPrompt] = useState(
    "Plan a local creator campaign that improves weekday lunch visits and tracks ROI."
  );
  const [agentResult, setAgentResult] = useState<AgentRunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [actionError, setActionError] = useState("");
  const [creatorCity, setCreatorCity] = useState(initialData.restaurant.city);
  const [creatorNiche, setCreatorNiche] = useState("");
  const [creatorSearchResults, setCreatorSearchResults] = useState<Creator[] | null>(null);
  const [now] = useState(() => Date.now());

  const pendingApprovals = initialData.approvals.filter((approval) => approval.status === "PENDING");
  const latestReport = initialData.campaignReports[0]?.summary;
  const upcomingBookings = initialData.bookings.filter(
    (booking) => new Date(booking.scheduledAt).getTime() >= now
  );
  const displayedCreators = creatorSearchResults ?? initialData.creators;
  const parsedRuns = useMemo(
    () =>
      initialData.agentRuns.map((run) => ({
        ...run,
        parsedOutput: safeJson(run.output) as AgentOutput
      })),
    [initialData.agentRuns]
  );

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function runSelectedAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setActionError("");

    const response = await fetch("/api/agent/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent, prompt })
    });

    setRunning(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setActionError(payload.error ?? "Agent run failed.");
      return;
    }

    const payload = (await response.json()) as AgentRunResult;
    setAgentResult(payload);
    router.refresh();
  }

  async function updateApproval(id: string, status: "APPROVED" | "REJECTED") {
    setActionError("");
    const response = await fetch(`/api/approvals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setActionError(payload.error ?? "Approval update failed.");
      return;
    }

    router.refresh();
  }

  async function searchCreatorDirectory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();

    if (creatorCity) {
      params.set("city", creatorCity);
    }

    if (creatorNiche) {
      params.set("niche", creatorNiche);
    }

    const response = await fetch(`/api/creators?${params.toString()}`);
    const payload = await response.json();

    if (response.ok) {
      setCreatorSearchResults(payload.creators);
    }
  }

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    const response = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (response.ok) {
      event.currentTarget.reset();
      router.refresh();
    } else {
      const payload = await response.json().catch(() => ({}));
      setActionError(payload.error ?? "Campaign creation failed.");
    }
  }

  async function writeManualMemory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    const response = await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (response.ok) {
      event.currentTarget.reset();
      router.refresh();
    } else {
      const payload = await response.json().catch(() => ({}));
      setActionError(payload.error ?? "Memory write failed.");
    }
  }

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-white px-4 py-5 lg:block">
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">LocalBite Agents</p>
            <p className="text-xs text-slate-500">Gemini provider</p>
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

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 px-5 py-4 backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="metric-label">{initialData.restaurant.category}</p>
              <h1 className="mt-1 text-xl font-semibold text-ink">{initialData.restaurant.name}</h1>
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
          {actionError ? (
            <div className="mb-5 rounded-lg border border-tomato/30 bg-red-50 px-4 py-3 text-sm text-tomato">
              {actionError}
            </div>
          ) : null}

          {active === "dashboard" ? (
            <section>
              <SectionHeader title="Restaurant Ops Dashboard" kicker="Workspace context" />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Stat label="Active campaigns" value={String(initialData.campaigns.length)} icon={Target} />
                <Stat label="Pending approvals" value={String(pendingApprovals.length)} icon={ShieldCheck} />
                <Stat label="Upcoming visits" value={String(upcomingBookings.length)} icon={Clock} />
                <Stat
                  label="Current ROAS"
                  value={latestReport ? `${latestReport.roas}x` : "0x"}
                  icon={DollarSign}
                />
              </div>

              <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
                <div className="rounded-lg border border-line bg-white">
                  <div className="border-b border-line px-4 py-3">
                    <p className="font-semibold text-ink">Campaign health</p>
                  </div>
                  <div className="divide-y divide-line">
                    {initialData.campaigns.map((campaign) => (
                      <div key={campaign.id} className="grid gap-4 px-4 py-4 md:grid-cols-[1.2fr_0.7fr_0.7fr]">
                        <div>
                          <p className="font-medium text-ink">{campaign.title}</p>
                          <p className="mt-1 text-sm text-slate-600">{campaign.goal}</p>
                        </div>
                        <div>
                          <p className="metric-label">Budget</p>
                          <p className="mt-1 font-semibold text-ink">{currency(campaign.budget)}</p>
                        </div>
                        <div>
                          <p className="metric-label">Status</p>
                          <p className="mt-1 font-semibold text-basil">{campaign.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold text-ink">Latest agent memory</p>
                  <div className="mt-4 space-y-3">
                    {initialData.memories.slice(0, 4).map((memory) => (
                      <div key={memory.id} className="border-b border-line pb-3 last:border-0">
                        <p className="text-sm font-medium text-ink">{memory.key}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{memory.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {active === "command" ? (
            <section>
              <SectionHeader title="AI Command Center" kicker="Gemini agent manager" />
              <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
                <form onSubmit={runSelectedAgent} className="rounded-lg border border-line bg-white p-4">
                  <label className="block text-sm font-medium text-slate-700">
                    Agent
                    <select
                      value={agent}
                      onChange={(event) => setAgent(event.target.value as AgentKey)}
                      className="mt-2 w-full rounded-md border border-line bg-white px-3 py-2"
                    >
                      {agents.map((item) => (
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
                      className="mt-2 min-h-40 w-full rounded-md border border-line px-3 py-2 leading-6"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={running}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {running ? "Running" : "Run agent"}
                  </button>
                </form>

                <div className="rounded-lg border border-line bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-ink">Agent result</p>
                    <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-basil">
                      {agentResult ? agentResult.mode : "ready"}
                    </span>
                  </div>

                  {agentResult ? (
                    <div className="mt-4 space-y-4">
                      <p className="text-sm leading-6 text-slate-700">{agentResult.output.summary}</p>
                      <div className="grid gap-4 md:grid-cols-2">
                        <ResultList title="Recommendations" items={agentResult.output.recommendations} />
                        <ResultList title="Next actions" items={agentResult.output.nextActions} />
                      </div>
                      <ResultList title="Risk flags" items={agentResult.output.riskFlags} tone="risk" />
                      <div>
                        <p className="metric-label">Tool calls</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {agentResult.toolCalls.map((toolCall, index) => (
                            <span
                              key={`${toolCall.name}-${index}`}
                              className="rounded-md border border-line px-2 py-1 text-xs text-slate-600"
                            >
                              {toolCall.name}: {toolCall.status}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {parsedRuns.slice(0, 3).map((run) => (
                        <div key={run.id} className="border-b border-line pb-4 last:border-0">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-semibold text-ink">{run.agent}</p>
                            <span className="text-xs text-slate-500">{run.mode}</span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-600">{run.parsedOutput.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {active === "campaigns" ? (
            <section>
              <SectionHeader title="Campaigns" kicker="Briefs and budgets" />
              <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
                <form onSubmit={createCampaign} className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold text-ink">Create campaign</p>
                  <div className="mt-4 grid gap-3">
                    <input name="title" required placeholder="Campaign title" className="rounded-md border border-line px-3 py-2 text-sm" />
                    <input name="goal" required placeholder="Goal" className="rounded-md border border-line px-3 py-2 text-sm" />
                    <input name="offer" required placeholder="Offer" className="rounded-md border border-line px-3 py-2 text-sm" />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input name="budget" required type="number" placeholder="Budget" className="rounded-md border border-line px-3 py-2 text-sm" />
                      <input name="targetCity" required defaultValue={initialData.restaurant.city} className="rounded-md border border-line px-3 py-2 text-sm" />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input name="startDate" required type="date" className="rounded-md border border-line px-3 py-2 text-sm" />
                      <input name="endDate" required type="date" className="rounded-md border border-line px-3 py-2 text-sm" />
                    </div>
                  </div>
                  <button type="submit" className="mt-4 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create
                  </button>
                </form>

                <div className="rounded-lg border border-line bg-white">
                  <div className="divide-y divide-line">
                    {initialData.campaigns.map((campaign) => (
                      <div key={campaign.id} className="px-4 py-4">
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div>
                            <p className="font-semibold text-ink">{campaign.title}</p>
                            <p className="mt-1 text-sm leading-6 text-slate-600">{campaign.goal}</p>
                          </div>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                            {campaign.status}
                          </span>
                        </div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <SmallMetric label="Offer" value={campaign.offer} />
                          <SmallMetric label="Budget" value={currency(campaign.budget)} />
                          <SmallMetric label="Invites" value={String(campaign.invites.length)} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {active === "creators" ? (
            <section>
              <SectionHeader title="Creator Matches" kicker="Local fit scoring" />
              <form onSubmit={searchCreatorDirectory} className="mb-5 flex flex-col gap-3 rounded-lg border border-line bg-white p-4 md:flex-row">
                <input
                  value={creatorCity}
                  onChange={(event) => setCreatorCity(event.target.value)}
                  placeholder="City"
                  className="rounded-md border border-line px-3 py-2 text-sm"
                />
                <input
                  value={creatorNiche}
                  onChange={(event) => setCreatorNiche(event.target.value)}
                  placeholder="Niche"
                  className="rounded-md border border-line px-3 py-2 text-sm"
                />
                <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Search
                </button>
              </form>
              <div className="rounded-lg border border-line bg-white">
                <div className="table-grid border-b border-line px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                  <span>Creator</span>
                  <span>Fit</span>
                  <span>Audience</span>
                  <span>Rate</span>
                </div>
                <div className="divide-y divide-line">
                  {displayedCreators.map((creator) => (
                    <div key={creator.id} className="table-grid gap-3 px-4 py-4">
                      <div>
                        <p className="font-semibold text-ink">{creator.name}</p>
                        <p className="text-sm text-slate-500">
                          {creator.handle} · {creator.primaryPlatform} · {creator.niches}
                        </p>
                      </div>
                      <p className="font-semibold text-basil">{creator.fitScore}/100</p>
                      <p className="text-sm text-slate-700">
                        {compact(creator.followerCount)} followers · {creator.engagementRate}% ER
                      </p>
                      <p className="font-semibold text-ink">{currency(creator.baseRate)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {active === "approvals" ? (
            <section>
              <SectionHeader title="Approvals Queue" kicker="Human control layer" />
              <div className="space-y-4">
                {initialData.approvals.map((approval) => (
                  <div key={approval.id} className="rounded-lg border border-line bg-white p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <p className="font-semibold text-ink">{approval.toolName}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{approval.rationale}</p>
                      </div>
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                        {approval.status}
                      </span>
                    </div>
                    <pre className="mt-4 max-h-48 overflow-auto rounded-md bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                      {JSON.stringify(safeJson(approval.proposedAction), null, 2)}
                    </pre>
                    {approval.status === "PENDING" ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => updateApproval(approval.id, "APPROVED")}
                          className="inline-flex items-center gap-2 rounded-md bg-basil px-3 py-2 text-sm font-semibold text-white"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => updateApproval(approval.id, "REJECTED")}
                          className="inline-flex items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {active === "schedule" ? (
            <section>
              <SectionHeader title="Schedule" kicker="Creator visits" />
              <div className="rounded-lg border border-line bg-white">
                <div className="divide-y divide-line">
                  {initialData.bookings.map((booking) => (
                    <div key={booking.id} className="grid gap-4 px-4 py-4 md:grid-cols-[0.9fr_1.1fr_0.8fr]">
                      <div>
                        <p className="font-semibold text-ink">{dateLabel(booking.scheduledAt)}</p>
                        <p className="text-sm text-slate-500">{booking.status}</p>
                      </div>
                      <div>
                        <p className="font-medium text-ink">{booking.creator.name}</p>
                        <p className="mt-1 text-sm text-slate-600">{booking.campaign.title}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-ink">{booking.location.name}</p>
                        <p className="mt-1 text-sm text-slate-600">{booking.notes}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {active === "reports" ? (
            <section>
              <SectionHeader title="ROI Reports" kicker="Campaign scorecards" />
              <div className="grid gap-5 xl:grid-cols-2">
                {initialData.campaignReports.map((report) => (
                  <div key={report.campaignId} className="rounded-lg border border-line bg-white p-4">
                    <p className="font-semibold text-ink">{report.title}</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <SmallMetric label="Views" value={compact(report.summary.views)} />
                      <SmallMetric label="Engagement" value={compact(report.summary.engagement)} />
                      <SmallMetric label="Redemptions" value={String(report.summary.redemptions)} />
                      <SmallMetric label="Revenue" value={currency(report.summary.attributedRevenue)} />
                      <SmallMetric label="Cost" value={currency(report.summary.cost)} />
                      <SmallMetric label="ROAS" value={`${report.summary.roas}x`} />
                      <SmallMetric label="Cost per redemption" value={currency(report.summary.costPerRedemption)} />
                      <SmallMetric label="ROI" value={`${report.summary.roiPercent}%`} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {active === "memory" ? (
            <section>
              <SectionHeader title="Memory & Preferences" kicker="Persistent context" />
              <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
                <form onSubmit={writeManualMemory} className="rounded-lg border border-line bg-white p-4">
                  <p className="font-semibold text-ink">Write memory</p>
                  <div className="mt-4 grid gap-3">
                    <input name="type" defaultValue="preference" className="rounded-md border border-line px-3 py-2 text-sm" />
                    <input name="key" required placeholder="Key" className="rounded-md border border-line px-3 py-2 text-sm" />
                    <textarea name="value" required placeholder="Value" className="min-h-28 rounded-md border border-line px-3 py-2 text-sm" />
                    <input name="confidence" type="number" min="0" max="1" step="0.01" defaultValue="0.8" className="rounded-md border border-line px-3 py-2 text-sm" />
                  </div>
                  <button type="submit" className="mt-4 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white">
                    <Brain className="h-4 w-4" aria-hidden="true" />
                    Save
                  </button>
                </form>
                <div className="rounded-lg border border-line bg-white">
                  <div className="divide-y divide-line">
                    {initialData.memories.map((memory) => (
                      <div key={memory.id} className="px-4 py-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-semibold text-ink">{memory.key}</p>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                            {memory.type} · {Math.round(memory.confidence * 100)}%
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{memory.value}</p>
                        <p className="mt-2 text-xs text-slate-500">Source: {memory.source}</p>
                      </div>
                    ))}
                  </div>
                </div>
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

function SmallMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-50 px-3 py-3">
      <p className="metric-label">{label}</p>
      <p className="mt-1 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}
