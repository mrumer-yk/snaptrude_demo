import type { AgentKey, AgentOutput } from "@/lib/agent/types";
import { buildDemoOutput } from "@/lib/agent/demo";
import { generateWithGemini } from "@/lib/agent/gemini";
import {
  buildRestaurantContext,
  calculateROI,
  draftInvite,
  proposeSchedule,
  rankCreators,
  readMemory,
  searchCreators,
  writeMemory
} from "@/lib/agent/tools";
import { prisma } from "@/lib/prisma";

type ToolTrace = {
  name: string;
  input: unknown;
  output: unknown;
  status: string;
};

type PendingApproval = {
  toolName: string;
  proposedAction: unknown;
  rationale: string;
};

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function inferGoal(prompt: string) {
  const text = prompt.toLowerCase();

  if (text.includes("lunch")) {
    return "Drive measurable lunch trial with local creators";
  }

  if (text.includes("opening") || text.includes("launch")) {
    return "Create awareness for a new menu or location launch";
  }

  if (text.includes("family")) {
    return "Bring family dining guests through creator redemptions";
  }

  return "Increase local creator-driven visits and track redemptions";
}

async function latestCampaignId(restaurantId: string) {
  const campaign = await prisma.campaign.findFirst({
    where: { restaurantId },
    orderBy: { createdAt: "desc" }
  });

  return campaign?.id;
}

async function runTool<T>(
  traces: ToolTrace[],
  name: string,
  input: unknown,
  work: () => Promise<T>
) {
  try {
    const output = await work();
    traces.push({ name, input, output, status: "COMPLETED" });
    return output;
  } catch (error) {
    const output = error instanceof Error ? error.message : "Unknown tool failure";
    traces.push({ name, input, output, status: "FAILED" });
    throw error;
  }
}

export async function runAgent(restaurantId: string, agent: AgentKey, prompt: string) {
  const context = await buildRestaurantContext(restaurantId);
  const traces: ToolTrace[] = [];
  const approvals: PendingApproval[] = [];
  const toolResults: Record<string, unknown> = {};
  const activeCampaignId = await latestCampaignId(restaurantId);

  if (agent === "campaign-strategist") {
    toolResults.readMemory = await runTool(traces, "readMemory", { type: "preference" }, () =>
      readMemory(restaurantId, { type: "preference" })
    );
    toolResults.rankCreators = await runTool(traces, "rankCreators", { limit: 5 }, () =>
      rankCreators(restaurantId, { limit: 5 })
    );

    const restaurant = context.restaurant;
    const startDate = addDays(new Date(), 7);
    const endDate = addDays(startDate, 14);
    const campaign = {
      title: `${restaurant.name} Creator Trial`,
      goal: inferGoal(prompt),
      offer: restaurant.defaultOffer,
      budget: restaurant.budgetPreference,
      targetCity: restaurant.city,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString()
    };

    traces.push({
      name: "createCampaign",
      input: campaign,
      output: { approvalRequired: true, campaign },
      status: "REQUIRES_APPROVAL"
    });
    approvals.push({
      toolName: "createCampaign",
      proposedAction: { type: "create_campaign", campaign },
      rationale: "Creating a campaign changes the restaurant workspace, so it requires approval."
    });
  }

  if (agent === "creator-match") {
    toolResults.searchCreators = await runTool(
      traces,
      "searchCreators",
      { city: context.restaurant.city, minFitScore: 60 },
      () => searchCreators(restaurantId, { city: context.restaurant.city, minFitScore: 60 })
    );
    toolResults.rankCreators = await runTool(traces, "rankCreators", { campaignId: activeCampaignId, limit: 8 }, () =>
      rankCreators(restaurantId, { campaignId: activeCampaignId, limit: 8 })
    );
  }

  if (agent === "outreach") {
    const ranked = await runTool(traces, "rankCreators", { campaignId: activeCampaignId, limit: 3 }, () =>
      rankCreators(restaurantId, { campaignId: activeCampaignId, limit: 3 })
    );
    toolResults.rankCreators = ranked;

    if (activeCampaignId) {
      const creatorIds = ranked.map((creator) => creator.id);
      const drafts = await runTool(traces, "draftInvite", { campaignId: activeCampaignId, creatorIds }, () =>
        draftInvite(restaurantId, { campaignId: activeCampaignId, creatorIds })
      );
      toolResults.draftInvite = drafts;
      traces.push({
        name: "createInvite",
        input: { campaignId: activeCampaignId, invites: drafts },
        output: { approvalRequired: true },
        status: "REQUIRES_APPROVAL"
      });
      approvals.push({
        toolName: "createInvite",
        proposedAction: { type: "create_invites", campaignId: activeCampaignId, invites: drafts },
        rationale: "Creator outreach changes campaign state and represents an external-send action."
      });
    }
  }

  if (agent === "scheduling") {
    const ranked = await runTool(traces, "rankCreators", { campaignId: activeCampaignId, limit: 3 }, () =>
      rankCreators(restaurantId, { campaignId: activeCampaignId, limit: 3 })
    );
    toolResults.rankCreators = ranked;

    if (activeCampaignId) {
      const creatorIds = ranked.map((creator) => creator.id);
      const proposed = await runTool(traces, "proposeSchedule", { campaignId: activeCampaignId, creatorIds }, () =>
        proposeSchedule(restaurantId, { campaignId: activeCampaignId, creatorIds })
      );
      toolResults.proposeSchedule = proposed;
      approvals.push({
        toolName: "proposeSchedule",
        proposedAction: { type: "schedule_visits", campaignId: activeCampaignId, bookings: proposed },
        rationale: "Visit scheduling affects restaurant operations and needs a human check."
      });
    }
  }

  if (agent === "roi-analyst" && activeCampaignId) {
    toolResults.calculateROI = await runTool(traces, "calculateROI", { campaignId: activeCampaignId }, () =>
      calculateROI(restaurantId, { campaignId: activeCampaignId })
    );
  }

  if (agent === "memory") {
    toolResults.readMemory = await runTool(traces, "readMemory", {}, () =>
      readMemory(restaurantId, {})
    );
    toolResults.writeMemory = await runTool(
      traces,
      "writeMemory",
      {
        type: "preference",
        key: "latest_agent_note",
        value: prompt,
        confidence: 0.72,
        source: "memory-agent"
      },
      () =>
        writeMemory(restaurantId, {
          type: "preference",
          key: "latest_agent_note",
          value: prompt,
          confidence: 0.72,
          source: "memory-agent"
        })
    );
  }

  let mode = "demo";
  let output: AgentOutput = buildDemoOutput(agent, toolResults);

  try {
    const geminiOutput = await generateWithGemini({ agent, prompt, context, toolResults });

    if (geminiOutput) {
      mode = "gemini";
      output = geminiOutput;
    }
  } catch (error) {
    mode = "demo-fallback";
    output.riskFlags = [
      ...output.riskFlags,
      error instanceof Error ? `Gemini fallback: ${error.message}` : "Gemini fallback: unknown error"
    ];
  }

  const agentRun = await prisma.agentRun.create({
    data: {
      restaurantId,
      agent,
      provider: "gemini",
      mode,
      prompt,
      contextSnapshot: JSON.stringify(context),
      output: JSON.stringify(output),
      status: "COMPLETED"
    }
  });

  await prisma.toolCall.createMany({
    data: traces.map((trace) => ({
      agentRunId: agentRun.id,
      name: trace.name,
      input: JSON.stringify(trace.input),
      output: JSON.stringify(trace.output),
      status: trace.status
    }))
  });

  const createdApprovals = approvals.length
    ? await Promise.all(
        approvals.map((approval) =>
          prisma.approval.create({
            data: {
              restaurantId,
              agentRunId: agentRun.id,
              toolName: approval.toolName,
              proposedAction: JSON.stringify(approval.proposedAction),
              rationale: approval.rationale,
              status: "PENDING"
            }
          })
        )
      )
    : [];

  return {
    agentRunId: agentRun.id,
    provider: "gemini",
    mode,
    output,
    toolCalls: traces,
    approvals: createdApprovals
  };
}
