import { z } from "zod";
import { calculateFitScore } from "@/lib/creator-fit";
import { summarizeMetrics } from "@/lib/metrics";
import { prisma } from "@/lib/prisma";

export const toolSchemas = {
  searchCreators: z.object({
    city: z.string().optional(),
    niche: z.string().optional(),
    minFitScore: z.number().min(0).max(100).optional()
  }),
  rankCreators: z.object({
    campaignId: z.string().optional(),
    limit: z.number().min(1).max(20).default(8)
  }),
  draftInvite: z.object({
    campaignId: z.string(),
    creatorIds: z.array(z.string()).min(1).max(10)
  }),
  createCampaign: z.object({
    title: z.string().min(3),
    goal: z.string().min(3),
    offer: z.string().min(3),
    budget: z.number().int().positive(),
    targetCity: z.string().min(2),
    startDate: z.string(),
    endDate: z.string()
  }),
  createInvite: z.object({
    campaignId: z.string(),
    creatorId: z.string(),
    compensation: z.number().int().nonnegative(),
    message: z.string().min(10)
  }),
  proposeSchedule: z.object({
    campaignId: z.string(),
    creatorIds: z.array(z.string()).min(1).max(10)
  }),
  recordDeliverable: z.object({
    campaignId: z.string(),
    creatorId: z.string(),
    platform: z.string(),
    contentUrl: z.string(),
    caption: z.string()
  }),
  calculateROI: z.object({
    campaignId: z.string()
  }),
  writeMemory: z.object({
    type: z.string(),
    key: z.string(),
    value: z.string(),
    confidence: z.number().min(0).max(1).default(0.8),
    source: z.string().default("agent")
  }),
  readMemory: z.object({
    type: z.string().optional()
  })
};

export type ToolName = keyof typeof toolSchemas;

export async function buildRestaurantContext(restaurantId: string) {
  const restaurant = await prisma.restaurant.findUniqueOrThrow({
    where: { id: restaurantId },
    include: {
      locations: true,
      memories: { orderBy: { updatedAt: "desc" }, take: 10 },
      campaigns: { orderBy: { createdAt: "desc" }, take: 5, include: { metrics: true } }
    }
  });

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      audience: restaurant.audience,
      defaultOffer: restaurant.defaultOffer,
      budgetPreference: restaurant.budgetPreference
    },
    locations: restaurant.locations,
    memories: restaurant.memories,
    recentCampaigns: restaurant.campaigns.map((campaign) => ({
      id: campaign.id,
      title: campaign.title,
      status: campaign.status,
      targetCity: campaign.targetCity,
      summary: summarizeMetrics(campaign.metrics)
    }))
  };
}

export async function searchCreators(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["searchCreators"]>
) {
  const parsed = toolSchemas.searchCreators.parse(input);
  const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });
  const creators = await prisma.creator.findMany({
    where: {
      city: parsed.city ? { contains: parsed.city } : undefined,
      niches: parsed.niche ? { contains: parsed.niche } : undefined
    },
    orderBy: { followerCount: "desc" }
  });

  return creators
    .map((creator) => ({
      ...creator,
      fitScore: calculateFitScore(restaurant, creator)
    }))
    .filter((creator) => creator.fitScore >= (parsed.minFitScore ?? 0))
    .sort((a, b) => b.fitScore - a.fitScore);
}

export async function rankCreators(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["rankCreators"]>
) {
  const parsed = toolSchemas.rankCreators.parse(input);
  const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });
  const campaign = parsed.campaignId
    ? await prisma.campaign.findFirst({ where: { id: parsed.campaignId, restaurantId } })
    : await prisma.campaign.findFirst({ where: { restaurantId }, orderBy: { createdAt: "desc" } });
  const creators = await prisma.creator.findMany();

  return creators
    .map((creator) => ({
      id: creator.id,
      name: creator.name,
      handle: creator.handle,
      city: creator.city,
      primaryPlatform: creator.primaryPlatform,
      followerCount: creator.followerCount,
      engagementRate: creator.engagementRate,
      baseRate: creator.baseRate,
      niches: creator.niches,
      fitScore: calculateFitScore(restaurant, creator, campaign)
    }))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, parsed.limit);
}

export async function draftInvite(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["draftInvite"]>
) {
  const parsed = toolSchemas.draftInvite.parse(input);
  const campaign = await prisma.campaign.findFirstOrThrow({
    where: { id: parsed.campaignId, restaurantId },
    include: { restaurant: true }
  });
  const creators = await prisma.creator.findMany({ where: { id: { in: parsed.creatorIds } } });

  return creators.map((creator) => ({
    creatorId: creator.id,
    creatorName: creator.name,
    compensation: creator.baseRate,
    message: [
      `Hi ${creator.name}, ${campaign.restaurant.name} is inviting a small group of local creators for "${campaign.title}".`,
      `The offer is ${campaign.offer}, and we are looking for content around ${campaign.goal.toLowerCase()}.`,
      `Expected deliverable: one ${creator.primaryPlatform} post or reel within 48 hours of the visit, with redemption tracking included.`,
      `Proposed compensation: $${creator.baseRate}.`
    ].join(" ")
  }));
}

export async function proposeSchedule(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["proposeSchedule"]>
) {
  const parsed = toolSchemas.proposeSchedule.parse(input);
  const campaign = await prisma.campaign.findFirstOrThrow({
    where: { id: parsed.campaignId, restaurantId },
    include: { restaurant: { include: { locations: true } } }
  });
  const creators = await prisma.creator.findMany({ where: { id: { in: parsed.creatorIds } } });
  const location = campaign.restaurant.locations[0];
  const start = new Date(campaign.startDate);

  return creators.map((creator, index) => {
    const scheduledAt = new Date(start);
    scheduledAt.setDate(start.getDate() + index + 1);
    scheduledAt.setHours(16, 30, 0, 0);

    return {
      creatorId: creator.id,
      creatorName: creator.name,
      locationId: location.id,
      locationName: location.name,
      scheduledAt: scheduledAt.toISOString(),
      notes: "Proposed creator visit window before dinner rush with staff handoff note."
    };
  });
}

export async function calculateROI(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["calculateROI"]>
) {
  const parsed = toolSchemas.calculateROI.parse(input);
  const campaign = await prisma.campaign.findFirstOrThrow({
    where: { id: parsed.campaignId, restaurantId },
    include: { metrics: { include: { creator: true } } }
  });

  const creatorBreakdown = campaign.metrics.reduce<Record<string, typeof campaign.metrics>>(
    (acc, metric) => {
      acc[metric.creatorId] = acc[metric.creatorId] ?? [];
      acc[metric.creatorId].push(metric);
      return acc;
    },
    {}
  );

  return {
    campaignId: campaign.id,
    campaignTitle: campaign.title,
    summary: summarizeMetrics(campaign.metrics),
    creators: Object.entries(creatorBreakdown)
      .map(([creatorId, creatorMetrics]) => ({
        creatorId,
        creatorName: creatorMetrics[0]?.creator.name ?? "Creator",
        summary: summarizeMetrics(creatorMetrics)
      }))
      .sort((a, b) => b.summary.roas - a.summary.roas)
  };
}

export async function readMemory(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["readMemory"]>
) {
  const parsed = toolSchemas.readMemory.parse(input);
  return prisma.memory.findMany({
    where: {
      restaurantId,
      type: parsed.type ?? undefined
    },
    orderBy: { updatedAt: "desc" },
    take: 20
  });
}

export async function writeMemory(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["writeMemory"]>
) {
  const parsed = toolSchemas.writeMemory.parse(input);
  return prisma.memory.create({
    data: {
      restaurantId,
      type: parsed.type,
      key: parsed.key,
      value: parsed.value,
      confidence: parsed.confidence,
      source: parsed.source
    }
  });
}

export async function recordDeliverable(
  restaurantId: string,
  input: z.infer<(typeof toolSchemas)["recordDeliverable"]>
) {
  const parsed = toolSchemas.recordDeliverable.parse(input);
  const campaign = await prisma.campaign.findFirstOrThrow({
    where: { id: parsed.campaignId, restaurantId }
  });

  return prisma.deliverable.create({
    data: {
      campaignId: campaign.id,
      creatorId: parsed.creatorId,
      platform: parsed.platform,
      contentUrl: parsed.contentUrl,
      caption: parsed.caption,
      approvalStatus: "NEEDS_REVIEW"
    }
  });
}
