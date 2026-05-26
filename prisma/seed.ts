import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password";

const prisma = new PrismaClient();

async function main() {
  await prisma.metric.deleteMany();
  await prisma.deliverable.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.invite.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.toolCall.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.memory.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.creator.deleteMany();
  await prisma.location.deleteMany();
  await prisma.restaurant.deleteMany();

  const restaurant = await prisma.restaurant.create({
    data: {
      name: "Curry & Crave",
      slug: "curry-and-crave",
      email: "owner@localbite.test",
      passwordHash: hashPassword("demo123", "localbite-demo-salt"),
      category: "Fast casual restaurant",
      description:
        "A modern Indian street food restaurant that wants creator visits to produce measurable trial, not vanity impressions.",
      city: "Austin",
      cuisine: "Indian street food, chaat, bowls, vegetarian",
      audience: "students, young professionals, vegetarian food fans, local lunch crowds",
      defaultOffer: "Complimentary tasting for two plus a creator-only 15 percent follower offer",
      budgetPreference: 1800,
      locations: {
        create: [
          {
            name: "Curry & Crave - East Austin",
            address: "1408 East 6th St, Austin, TX",
            city: "Austin",
            serviceHours: "Mon-Fri 11:00-21:00, Sat-Sun 12:00-22:00"
          },
          {
            name: "Curry & Crave - Domain",
            address: "11821 Rock Rose Ave, Austin, TX",
            city: "Austin",
            serviceHours: "Mon-Sun 11:00-22:00"
          }
        ]
      }
    },
    include: { locations: true }
  });

  const creatorData = [
    {
      name: "Maya Patel",
      handle: "@mayaeatsatx",
      city: "Austin",
      primaryPlatform: "Instagram",
      niches: "food, indian, local, vegetarian",
      followerCount: 42000,
      engagementRate: 6.8,
      averageViews: 18500,
      qualityScore: 92,
      reliabilityScore: 94,
      baseRate: 450,
      bio: "Austin food creator known for detailed vegetarian and South Asian restaurant guides."
    },
    {
      name: "Leo Martinez",
      handle: "@tacolunchclub",
      city: "Austin",
      primaryPlatform: "TikTok",
      niches: "food, lunch, local, student",
      followerCount: 68000,
      engagementRate: 5.9,
      averageViews: 31500,
      qualityScore: 86,
      reliabilityScore: 88,
      baseRate: 620,
      bio: "Short-form creator focused on affordable lunch spots around Austin."
    },
    {
      name: "Nora Brooks",
      handle: "@datenightnora",
      city: "Austin",
      primaryPlatform: "Instagram",
      niches: "dining, lifestyle, date night, local",
      followerCount: 31000,
      engagementRate: 4.7,
      averageViews: 12600,
      qualityScore: 90,
      reliabilityScore: 91,
      baseRate: 380,
      bio: "Lifestyle creator with polished restaurant reels and reliable content turnaround."
    },
    {
      name: "Dev Singh",
      handle: "@devtriesdallas",
      city: "Dallas",
      primaryPlatform: "TikTok",
      niches: "food, indian, spicy, travel",
      followerCount: 54000,
      engagementRate: 5.3,
      averageViews: 24000,
      qualityScore: 84,
      reliabilityScore: 82,
      baseRate: 520,
      bio: "Texas food creator who travels for South Asian and spicy food stories."
    },
    {
      name: "Grace Lee",
      handle: "@familyplatesatx",
      city: "Austin",
      primaryPlatform: "Instagram",
      niches: "family, restaurant, local, weekend",
      followerCount: 22000,
      engagementRate: 7.1,
      averageViews: 9800,
      qualityScore: 81,
      reliabilityScore: 96,
      baseRate: 260,
      bio: "Parent-focused creator highlighting family friendly restaurants and weekend offers."
    },
    {
      name: "Amelia Chen",
      handle: "@austinvegtable",
      city: "Austin",
      primaryPlatform: "TikTok",
      niches: "vegetarian, vegan, food, local",
      followerCount: 36000,
      engagementRate: 6.2,
      averageViews: 19800,
      qualityScore: 89,
      reliabilityScore: 90,
      baseRate: 410,
      bio: "Plant-forward creator with strong vegetarian audience overlap."
    },
    {
      name: "Jordan Reed",
      handle: "@512bites",
      city: "Austin",
      primaryPlatform: "Instagram",
      niches: "food, restaurant, nightlife, local",
      followerCount: 78000,
      engagementRate: 3.8,
      averageViews: 28000,
      qualityScore: 78,
      reliabilityScore: 74,
      baseRate: 700,
      bio: "High reach Austin dining account with broad restaurant coverage."
    },
    {
      name: "Priya Nair",
      handle: "@priyaplate",
      city: "Austin",
      primaryPlatform: "Instagram",
      niches: "indian, food, family, vegetarian",
      followerCount: 18500,
      engagementRate: 8.3,
      averageViews: 8500,
      qualityScore: 94,
      reliabilityScore: 97,
      baseRate: 240,
      bio: "Micro creator with excellent audience fit for Indian vegetarian dishes."
    }
  ];

  await prisma.creator.createMany({ data: creatorData });
  const creators = await prisma.creator.findMany();
  const creatorByHandle = Object.fromEntries(creators.map((creator) => [creator.handle, creator]));

  const campaign = await prisma.campaign.create({
    data: {
      restaurantId: restaurant.id,
      title: "Weekday Lunch Trial",
      goal: "Drive first-time lunch visits with measurable creator redemptions",
      offer: "Free signature chaat flight for creator plus 15 percent follower offer",
      budget: 1800,
      targetCity: "Austin",
      startDate: new Date("2026-06-01T00:00:00.000Z"),
      endDate: new Date("2026-06-21T00:00:00.000Z"),
      status: "ACTIVE"
    }
  });

  await prisma.campaign.create({
    data: {
      restaurantId: restaurant.id,
      title: "Vegetarian Bowl Push",
      goal: "Increase vegetarian bowl awareness before the summer menu drop",
      offer: "Creator tasting for two plus vegetarian bowl discount code",
      budget: 1200,
      targetCity: "Austin",
      startDate: new Date("2026-07-05T00:00:00.000Z"),
      endDate: new Date("2026-07-19T00:00:00.000Z"),
      status: "PLANNED"
    }
  });

  const maya = creatorByHandle["@mayaeatsatx"];
  const leo = creatorByHandle["@tacolunchclub"];
  const priya = creatorByHandle["@priyaplate"];
  const grace = creatorByHandle["@familyplatesatx"];

  await prisma.invite.createMany({
    data: [
      {
        campaignId: campaign.id,
        creatorId: maya.id,
        status: "SENT",
        compensation: maya.baseRate,
        message: "Invite sent for Weekday Lunch Trial with chaat flight offer."
      },
      {
        campaignId: campaign.id,
        creatorId: leo.id,
        status: "ACCEPTED",
        compensation: leo.baseRate,
        message: "Invite accepted for creator lunch visit and TikTok deliverable."
      },
      {
        campaignId: campaign.id,
        creatorId: priya.id,
        status: "ACCEPTED",
        compensation: priya.baseRate,
        message: "Invite accepted for vegetarian lunch story and reel."
      }
    ]
  });

  const invites = await prisma.invite.findMany({ where: { campaignId: campaign.id } });
  const inviteByCreatorId = Object.fromEntries(invites.map((invite) => [invite.creatorId, invite]));
  const location = restaurant.locations[0];

  const bookingLeo = await prisma.booking.create({
    data: {
      campaignId: campaign.id,
      inviteId: inviteByCreatorId[leo.id].id,
      creatorId: leo.id,
      locationId: location.id,
      scheduledAt: new Date("2026-06-04T21:30:00.000Z"),
      status: "CONFIRMED",
      notes: "Seat near window; staff should provide discount card for audience offer."
    }
  });

  const bookingPriya = await prisma.booking.create({
    data: {
      campaignId: campaign.id,
      inviteId: inviteByCreatorId[priya.id].id,
      creatorId: priya.id,
      locationId: location.id,
      scheduledAt: new Date("2026-06-06T20:30:00.000Z"),
      status: "CONFIRMED",
      notes: "Vegetarian tasting priority; ask creator to mention follower code."
    }
  });

  const deliverableLeo = await prisma.deliverable.create({
    data: {
      campaignId: campaign.id,
      bookingId: bookingLeo.id,
      creatorId: leo.id,
      platform: "TikTok",
      contentUrl: "https://example.com/tacolunchclub/lunch-trial",
      caption: "Austin lunch find with a measurable follower offer.",
      approvalStatus: "APPROVED",
      postedAt: new Date("2026-06-05T18:00:00.000Z")
    }
  });

  const deliverablePriya = await prisma.deliverable.create({
    data: {
      campaignId: campaign.id,
      bookingId: bookingPriya.id,
      creatorId: priya.id,
      platform: "Instagram",
      contentUrl: "https://example.com/priyaplate/chaat-reel",
      caption: "Vegetarian chaat flight and lunch offer.",
      approvalStatus: "APPROVED",
      postedAt: new Date("2026-06-07T17:00:00.000Z")
    }
  });

  await prisma.metric.createMany({
    data: [
      {
        campaignId: campaign.id,
        deliverableId: deliverableLeo.id,
        creatorId: leo.id,
        views: 34400,
        likes: 2100,
        comments: 94,
        saves: 282,
        shares: 186,
        redemptions: 43,
        attributedRevenue: 1677,
        cost: leo.baseRate
      },
      {
        campaignId: campaign.id,
        deliverableId: deliverablePriya.id,
        creatorId: priya.id,
        views: 9800,
        likes: 1080,
        comments: 71,
        saves: 194,
        shares: 88,
        redemptions: 37,
        attributedRevenue: 1443,
        cost: priya.baseRate
      }
    ]
  });

  await prisma.memory.createMany({
    data: [
      {
        restaurantId: restaurant.id,
        type: "preference",
        key: "creator_size",
        value: "Prefer micro and mid-tier creators with strong local redemption quality over broad reach.",
        confidence: 0.88,
        source: "seed"
      },
      {
        restaurantId: restaurant.id,
        type: "preference",
        key: "best_visit_window",
        value: "Weekday 16:00-17:30 visits are easiest for staff and produce cleaner lunch attribution.",
        confidence: 0.84,
        source: "seed"
      },
      {
        restaurantId: restaurant.id,
        type: "learning",
        key: "high_intent_creators",
        value: "Vegetarian and Indian food creators generate more saves and redemptions than generic nightlife creators.",
        confidence: 0.91,
        source: "Weekday Lunch Trial"
      }
    ]
  });

  const agentRun = await prisma.agentRun.create({
    data: {
      restaurantId: restaurant.id,
      agent: "outreach",
      provider: "gemini",
      mode: "demo",
      prompt: "Draft invites for the best local creators, but do not send before approval.",
      contextSnapshot: JSON.stringify({ restaurant: restaurant.name, campaign: campaign.title }),
      output: JSON.stringify({
        summary: "Drafted invite messages for local creators and queued the send action for approval.",
        recommendations: ["Review creator compensation before approving.", "Keep rights reuse language in every invite."],
        nextActions: ["Approve or reject the pending invite action."],
        riskFlags: ["No message has been sent automatically."]
      }),
      status: "COMPLETED"
    }
  });

  await prisma.toolCall.create({
    data: {
      agentRunId: agentRun.id,
      name: "createInvite",
      input: JSON.stringify({ campaignId: campaign.id, creatorIds: [grace.id] }),
      output: JSON.stringify({ approvalRequired: true }),
      status: "REQUIRES_APPROVAL"
    }
  });

  await prisma.approval.create({
    data: {
      restaurantId: restaurant.id,
      agentRunId: agentRun.id,
      toolName: "createInvite",
      proposedAction: JSON.stringify({
        type: "create_invites",
        campaignId: campaign.id,
        invites: [
          {
            creatorId: grace.id,
            creatorName: grace.name,
            compensation: grace.baseRate,
            message:
              "Hi Grace, Curry & Crave would love to host you for our Weekday Lunch Trial. The offer is a tasting for two plus a follower discount code, with one Instagram deliverable requested within 48 hours."
          }
        ]
      }),
      rationale: "Invites represent external outreach and require restaurant approval before being sent.",
      status: "PENDING"
    }
  });

  console.log("Seeded LocalBite Agents demo workspace.");
  console.log("Login: owner@localbite.test / demo123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
