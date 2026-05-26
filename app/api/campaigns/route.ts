import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRestaurant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  title: z.string().min(3),
  goal: z.string().min(3),
  offer: z.string().min(3),
  budget: z.coerce.number().int().positive(),
  targetCity: z.string().min(2),
  startDate: z.string(),
  endDate: z.string()
});

export async function GET() {
  try {
    const restaurant = await requireRestaurant();
    const campaigns = await prisma.campaign.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { createdAt: "desc" },
      include: { invites: true, metrics: true }
    });
    return NextResponse.json({ campaigns });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load campaigns.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}

export async function POST(request: Request) {
  try {
    const restaurant = await requireRestaurant();
    const body = schema.parse(await request.json());
    const campaign = await prisma.campaign.create({
      data: {
        restaurantId: restaurant.id,
        title: body.title,
        goal: body.goal,
        offer: body.offer,
        budget: body.budget,
        targetCity: body.targetCity,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        status: "PLANNED"
      }
    });
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create campaign.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
