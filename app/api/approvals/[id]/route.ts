import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRestaurant } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  status: z.enum(["APPROVED", "REJECTED"])
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function executeApproval(restaurantId: string, proposedAction: string) {
  const action = JSON.parse(proposedAction) as {
    type: string;
    campaign?: {
      title: string;
      goal: string;
      offer: string;
      budget: number;
      targetCity: string;
      startDate: string;
      endDate: string;
    };
    campaignId?: string;
    invites?: Array<{ creatorId: string; compensation: number; message: string }>;
    bookings?: Array<{ creatorId: string; locationId: string; scheduledAt: string; notes: string }>;
  };

  if (action.type === "create_campaign" && action.campaign) {
    const campaign = await prisma.campaign.create({
      data: {
        restaurantId,
        title: action.campaign.title,
        goal: action.campaign.goal,
        offer: action.campaign.offer,
        budget: action.campaign.budget,
        targetCity: action.campaign.targetCity,
        startDate: new Date(action.campaign.startDate),
        endDate: new Date(action.campaign.endDate),
        status: "PLANNED"
      }
    });
    return { campaignId: campaign.id };
  }

  if (action.type === "create_invites" && action.campaignId && action.invites?.length) {
    const campaign = await prisma.campaign.findFirstOrThrow({
      where: { id: action.campaignId, restaurantId }
    });
    const result = await prisma.invite.createMany({
      data: action.invites.map((invite) => ({
        campaignId: campaign.id,
        creatorId: invite.creatorId,
        compensation: invite.compensation,
        message: invite.message,
        status: "SENT"
      }))
    });
    return { createdInvites: result.count };
  }

  if (action.type === "schedule_visits" && action.campaignId && action.bookings?.length) {
    const campaign = await prisma.campaign.findFirstOrThrow({
      where: { id: action.campaignId, restaurantId }
    });
    const result = await prisma.booking.createMany({
      data: action.bookings.map((booking) => ({
        campaignId: campaign.id,
        creatorId: booking.creatorId,
        locationId: booking.locationId,
        scheduledAt: new Date(booking.scheduledAt),
        notes: booking.notes,
        status: "CONFIRMED"
      }))
    });
    return { createdBookings: result.count };
  }

  return { skipped: true };
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const restaurant = await requireRestaurant();
    const { id } = await context.params;
    const body = schema.parse(await request.json());
    const approval = await prisma.approval.findFirstOrThrow({
      where: { id, restaurantId: restaurant.id }
    });

    if (approval.status !== "PENDING") {
      return NextResponse.json({ error: "Approval has already been resolved." }, { status: 409 });
    }

    const result =
      body.status === "APPROVED"
        ? await executeApproval(restaurant.id, approval.proposedAction)
        : { rejected: true };

    const updated = await prisma.approval.update({
      where: { id: approval.id },
      data: {
        status: body.status,
        result: JSON.stringify(result)
      }
    });

    return NextResponse.json({ approval: updated, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update approval.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHENTICATED" ? 401 : 400 });
  }
}
