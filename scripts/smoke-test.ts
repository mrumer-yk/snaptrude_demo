import { calculateFitScore } from "../lib/creator-fit";
import { summarizeMetrics } from "../lib/metrics";
import { prisma } from "../lib/prisma";

async function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
  const restaurant = await prisma.restaurant.findUnique({
    where: { email: "owner@localbite.test" },
    include: { campaigns: { include: { metrics: true } } }
  });

  await assert(restaurant, "Seeded restaurant is missing.");

  const creators = await prisma.creator.findMany();
  await assert(creators.length >= 6, "Expected at least six seeded creators.");

  const bestCreator = creators
    .map((creator) => ({
      creator,
      fitScore: calculateFitScore(restaurant!, creator, restaurant!.campaigns[0])
    }))
    .sort((a, b) => b.fitScore - a.fitScore)[0];

  await assert(bestCreator.fitScore >= 75, "Creator fit score should rank a strong local match.");

  const campaign = restaurant!.campaigns[0];
  const summary = summarizeMetrics(campaign.metrics);
  await assert(summary.views > 0, "ROI summary should include seeded views.");
  await assert(summary.roas > 1, "Seeded campaign should have positive ROAS.");

  const pendingApproval = await prisma.approval.findFirst({
    where: { restaurantId: restaurant!.id, status: "PENDING" }
  });
  await assert(pendingApproval, "Expected at least one pending approval.");

  console.log("Smoke test passed.");
  console.log(`Top creator: ${bestCreator.creator.name} (${bestCreator.fitScore}/100 fit)`);
  console.log(`Campaign ROAS: ${summary.roas}x`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
