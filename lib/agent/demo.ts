import type { AgentKey, AgentOutput } from "@/lib/agent/types";

export function buildDemoOutput(agent: AgentKey, toolResults: Record<string, unknown>): AgentOutput {
  const rankedCreators = (toolResults.rankCreators as Array<{ name: string; fitScore: number }>) ?? [];
  const topCreator = rankedCreators[0];

  const copy: Record<AgentKey, AgentOutput> = {
    "campaign-strategist": {
      summary:
        "Built a practical campaign brief with a measurable restaurant offer, local creator criteria, and KPI targets. The campaign creation action is waiting for approval.",
      recommendations: [
        "Use a lunch or early dinner offer so redemptions can be tied to a clean time window.",
        "Prioritize creators with dependable local engagement over raw follower count.",
        topCreator ? `Start with ${topCreator.name}; current fit score is ${topCreator.fitScore}.` : "Start with the highest fit creator in the directory."
      ],
      nextActions: [
        "Review the pending campaign approval.",
        "Run Creator Match after the campaign is approved.",
        "Keep redemptions and attributed revenue mandatory for every deliverable."
      ],
      riskFlags: ["Campaign creation has not been executed yet because it requires approval."]
    },
    "creator-match": {
      summary: "Ranked local creators using location, niche fit, engagement, content quality, reliability, and expected ROI.",
      recommendations: rankedCreators.slice(0, 3).map((creator) => `${creator.name} is a strong fit at ${creator.fitScore}/100.`),
      nextActions: [
        "Shortlist three creators before sending invites.",
        "Use performance guarantees only after the first campaign proves redemption quality."
      ],
      riskFlags: ["Follower count is treated as context, not the main ranking signal."]
    },
    outreach: {
      summary:
        "Drafted creator outreach that explains the offer, visit expectations, deliverables, and compensation. Sending remains blocked behind approval.",
      recommendations: [
        "Keep the first message concise and specific to the creator's niche.",
        "Offer one clear visit window instead of open-ended scheduling.",
        "Ask for rights to reuse content in restaurant-owned channels."
      ],
      nextActions: ["Approve or reject the invite batch.", "Review message tone before sending."],
      riskFlags: ["No creator message is sent automatically."]
    },
    scheduling: {
      summary: "Prepared visit windows that avoid peak service stress and keep creator visits measurable.",
      recommendations: [
        "Use weekday windows for cleaner attribution.",
        "Avoid scheduling more than two creators in the same meal period.",
        "Attach a staff note so hosts know the creator visit is approved."
      ],
      nextActions: ["Approve the proposed booking batch.", "Confirm location staffing for the selected time windows."],
      riskFlags: ["Bookings are proposed only and need approval before they appear as confirmed."]
    },
    "roi-analyst": {
      summary: "Calculated campaign ROI from deliverable metrics, redemptions, attributed revenue, and creator costs.",
      recommendations: [
        "Scale creators with high redemption quality before expanding spend.",
        "Flag deliverables with views but low saves or redemptions for creative review.",
        "Compare cost per redemption against the average order margin."
      ],
      nextActions: ["Use the report tab to inspect ROAS and cost per redemption.", "Write a memory from the campaign learning."],
      riskFlags: ["Attribution is directional until POS or coupon integrations are added."]
    },
    memory: {
      summary: "Captured a durable restaurant preference so future agents can reuse it in campaign strategy and matching.",
      recommendations: [
        "Keep memories specific and measurable.",
        "Delete stale preferences when the restaurant changes target audience.",
        "Use campaign outcomes as higher-confidence memories than one-off notes."
      ],
      nextActions: ["Review the memory list.", "Run Creator Match again to see the updated context in action."],
      riskFlags: ["Memory is local to this workspace in v1."]
    }
  };

  return copy[agent];
}
