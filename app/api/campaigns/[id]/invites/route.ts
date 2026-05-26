import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRestaurant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  creatorId: z.string(),
  compensation: z.coerce.number().int().nonnegative(),
  message: z.string().min(10)
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const restaurant = await requireRestaurant();
    const { id } = await context.params;
    const body = schema.parse(await request.json());
    const campaign = await prisma.campaign.findFirstOrThrow({
      where: { id, restaurantId: restaurant.id }
    });
    const invite = await prisma.invite.create({
      data: {
        campaignId: campaign.id,
        creatorId: body.creatorId,
        compensation: body.compensation,
        message: body.message,
        status: "SENT"
      }
    });
    return NextResponse.json({ invite }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create invite.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
