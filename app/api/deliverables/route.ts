import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRestaurant } from "@/lib/auth";
import { recordDeliverable } from "@/lib/agent/tools";

const schema = z.object({
  campaignId: z.string(),
  creatorId: z.string(),
  platform: z.string(),
  contentUrl: z.string(),
  caption: z.string()
});

export async function POST(request: Request) {
  try {
    const restaurant = await requireRestaurant();
    const body = schema.parse(await request.json());
    const deliverable = await recordDeliverable(restaurant.id, body);
    return NextResponse.json({ deliverable }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to record deliverable.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
