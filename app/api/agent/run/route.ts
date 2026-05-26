import { NextResponse } from "next/server";
import { z } from "zod";
import { agents, type AgentKey } from "@/lib/agent/types";
import { runAgent } from "@/lib/agent/orchestrator";
import { requireRestaurant } from "@/lib/auth";

const schema = z.object({
  agent: z.string(),
  prompt: z.string().min(3).max(2000)
});

export async function POST(request: Request) {
  try {
    const restaurant = await requireRestaurant();
    const body = schema.parse(await request.json());
    const allowedAgents = agents.map((agent) => agent.key);

    if (!allowedAgents.includes(body.agent as AgentKey)) {
      return NextResponse.json({ error: "Unknown agent." }, { status: 400 });
    }

    const result = await runAgent(restaurant.id, body.agent as AgentKey, body.prompt);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to run agent.";
    const status = message === "UNAUTHENTICATED" ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
