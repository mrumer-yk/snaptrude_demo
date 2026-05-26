export const agents = [
  {
    key: "campaign-strategist",
    name: "Campaign Strategist",
    role: "Turns restaurant goals into campaign briefs, offers, KPI targets, and creator criteria."
  },
  {
    key: "creator-match",
    name: "Creator Match",
    role: "Ranks creators by local fit, niche fit, engagement, content quality, reliability, and expected ROI."
  },
  {
    key: "outreach",
    name: "Outreach",
    role: "Drafts creator invites and follow-ups while keeping sends behind human approval."
  },
  {
    key: "scheduling",
    name: "Scheduling",
    role: "Proposes creator visit windows based on campaign timing, restaurant location, and creator status."
  },
  {
    key: "roi-analyst",
    name: "ROI Analyst",
    role: "Explains campaign performance, flags weak spots, and recommends next actions."
  },
  {
    key: "memory",
    name: "Memory",
    role: "Stores durable restaurant preferences and learns from campaign outcomes."
  }
] as const;

export type AgentKey = (typeof agents)[number]["key"];

export type AgentOutput = {
  summary: string;
  recommendations: string[];
  nextActions: string[];
  riskFlags: string[];
};
