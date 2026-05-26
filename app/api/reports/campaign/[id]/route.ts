import { NextResponse } from "next/server";
import { requireRestaurant } from "@/lib/auth";
import { calculateROI } from "@/lib/agent/tools";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const restaurant = await requireRestaurant();
    const { id } = await context.params;
    const report = await calculateROI(restaurant.id, { campaignId: id });
    return NextResponse.json({ report });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load campaign report.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
