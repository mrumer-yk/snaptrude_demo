import { prisma } from "@/lib/prisma";
import { calculateFitScore } from "@/lib/creator-fit";
import { summarizeMetrics } from "@/lib/metrics";

export async function getDashboardData(restaurantId: string) {
  const restaurant = await prisma.restaurant.findUniqueOrThrow({
    where: { id: restaurantId },
    include: { locations: true }
  });

  const [campaigns, creators, bookings, deliverables, metrics, memories, approvals, agentRuns] =
    await Promise.all([
      prisma.campaign.findMany({
        where: { restaurantId },
        orderBy: { createdAt: "desc" },
        include: {
          invites: { include: { creator: true } },
          metrics: true
        }
      }),
      prisma.creator.findMany({ orderBy: { followerCount: "desc" } }),
      prisma.booking.findMany({
        where: { campaign: { restaurantId } },
        orderBy: { scheduledAt: "asc" },
        include: { creator: true, campaign: true, location: true }
      }),
      prisma.deliverable.findMany({
        where: { campaign: { restaurantId } },
        orderBy: { createdAt: "desc" },
        include: { creator: true, campaign: true }
      }),
      prisma.metric.findMany({
        where: { campaign: { restaurantId } },
        include: { creator: true, campaign: true }
      }),
      prisma.memory.findMany({ where: { restaurantId }, orderBy: { updatedAt: "desc" } }),
      prisma.approval.findMany({ where: { restaurantId }, orderBy: { createdAt: "desc" } }),
      prisma.agentRun.findMany({
        where: { restaurantId },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { toolCalls: true }
      })
    ]);

  const activeCampaign = campaigns[0] ?? null;
  const creatorsWithFit = creators
    .map((creator) => ({
      ...creator,
      fitScore: calculateFitScore(restaurant, creator, activeCampaign)
    }))
    .sort((a, b) => b.fitScore - a.fitScore);

  const campaignReports = campaigns.map((campaign) => ({
    campaignId: campaign.id,
    title: campaign.title,
    summary: summarizeMetrics(campaign.metrics)
  }));

  return JSON.parse(
    JSON.stringify({
      restaurant,
      campaigns,
      creators: creatorsWithFit,
      bookings,
      deliverables,
      metrics,
      memories,
      approvals,
      agentRuns,
      campaignReports
    })
  );
}
