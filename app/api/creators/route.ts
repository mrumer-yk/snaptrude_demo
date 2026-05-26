import { NextResponse } from "next/server";
import { calculateFitScore } from "@/lib/creator-fit";
import { requireRestaurant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const restaurant = await requireRestaurant();
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city") ?? undefined;
    const niche = searchParams.get("niche") ?? undefined;
    const minFitScore = Number(searchParams.get("minFitScore") ?? 0);

    const campaign = await prisma.campaign.findFirst({
      where: { restaurantId: restaurant.id },
      orderBy: { createdAt: "desc" }
    });
    const creators = await prisma.creator.findMany({
      where: {
        city: city ? { contains: city } : undefined,
        niches: niche ? { contains: niche } : undefined
      }
    });

    const ranked = creators
      .map((creator) => ({ ...creator, fitScore: calculateFitScore(restaurant, creator, campaign) }))
      .filter((creator) => creator.fitScore >= minFitScore)
      .sort((a, b) => b.fitScore - a.fitScore);

    return NextResponse.json({ creators: ranked });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load creators.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
