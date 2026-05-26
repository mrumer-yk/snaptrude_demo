export type MetricLike = {
  views: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
  redemptions: number;
  attributedRevenue: number;
  cost: number;
};

export function summarizeMetrics(metrics: MetricLike[]) {
  const totals = metrics.reduce(
    (acc, metric) => {
      acc.views += metric.views;
      acc.likes += metric.likes;
      acc.comments += metric.comments;
      acc.saves += metric.saves;
      acc.shares += metric.shares;
      acc.redemptions += metric.redemptions;
      acc.attributedRevenue += metric.attributedRevenue;
      acc.cost += metric.cost;
      return acc;
    },
    {
      views: 0,
      likes: 0,
      comments: 0,
      saves: 0,
      shares: 0,
      redemptions: 0,
      attributedRevenue: 0,
      cost: 0
    }
  );

  const engagement = totals.likes + totals.comments + totals.saves + totals.shares;
  const profit = totals.attributedRevenue - totals.cost;

  return {
    ...totals,
    engagement,
    roas: totals.cost > 0 ? Number((totals.attributedRevenue / totals.cost).toFixed(2)) : 0,
    costPerRedemption:
      totals.redemptions > 0 ? Number((totals.cost / totals.redemptions).toFixed(2)) : 0,
    engagementRate: totals.views > 0 ? Number(((engagement / totals.views) * 100).toFixed(2)) : 0,
    profit,
    roiPercent: totals.cost > 0 ? Number(((profit / totals.cost) * 100).toFixed(1)) : 0
  };
}
