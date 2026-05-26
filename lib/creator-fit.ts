type RestaurantLike = {
  city: string;
  cuisine: string;
  audience: string;
};

type CampaignLike = {
  targetCity?: string | null;
  goal?: string | null;
};

export type CreatorLike = {
  city: string;
  niches: string;
  engagementRate: number;
  qualityScore: number;
  reliabilityScore: number;
};

export function parseNiches(niches: string) {
  return niches
    .split(",")
    .map((niche) => niche.trim().toLowerCase())
    .filter(Boolean);
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function engagementToScore(engagementRate: number) {
  if (engagementRate >= 7) {
    return 100;
  }

  if (engagementRate >= 5) {
    return 88;
  }

  if (engagementRate >= 3.5) {
    return 72;
  }

  if (engagementRate >= 2) {
    return 54;
  }

  return 36;
}

function nicheScore(restaurant: RestaurantLike, creator: CreatorLike, campaign?: CampaignLike | null) {
  const creatorNiches = parseNiches(creator.niches);
  const targetText = `${restaurant.cuisine} ${restaurant.audience} ${campaign?.goal ?? ""}`.toLowerCase();
  const directMatches = creatorNiches.filter((niche) => targetText.includes(niche));

  if (directMatches.length > 1) {
    return 100;
  }

  if (directMatches.length === 1) {
    return 86;
  }

  const foodAdjacent = ["food", "restaurant", "dining", "lifestyle", "family", "local"];
  return creatorNiches.some((niche) => foodAdjacent.includes(niche)) ? 72 : 44;
}

export function calculateFitScore(
  restaurant: RestaurantLike,
  creator: CreatorLike,
  campaign?: CampaignLike | null
) {
  const targetCity = campaign?.targetCity || restaurant.city;
  const locationScore = creator.city.toLowerCase() === targetCity.toLowerCase() ? 100 : 62;
  const weighted =
    locationScore * 0.3 +
    engagementToScore(creator.engagementRate) * 0.25 +
    nicheScore(restaurant, creator, campaign) * 0.2 +
    creator.qualityScore * 0.15 +
    creator.reliabilityScore * 0.1;

  return clampScore(weighted);
}
