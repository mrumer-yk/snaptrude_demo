import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRestaurant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  campaignId: z.string(),
  creatorId: z.string(),
  locationId: z.string(),
  scheduledAt: z.string(),
  notes: z.string().default("")
});

export async function POST(request: Request) {
  try {
    const restaurant = await requireRestaurant();
    const body = schema.parse(await request.json());
    const campaign = await prisma.campaign.findFirstOrThrow({
      where: { id: body.campaignId, restaurantId: restaurant.id }
    });
    const booking = await prisma.booking.create({
      data: {
        campaignId: campaign.id,
        creatorId: body.creatorId,
        locationId: body.locationId,
        scheduledAt: new Date(body.scheduledAt),
        notes: body.notes,
        status: "PROPOSED"
      }
    });
    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create booking.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
