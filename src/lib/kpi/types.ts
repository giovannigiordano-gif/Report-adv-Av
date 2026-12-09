export type AdRow = {
  date: string;
  campaignId: string; campaignName: string; objective: string | null;
  adsetId: string; adsetName: string;
  adId: string; adName: string;
  spend: number; impressions: number; clicks: number; linkClicks: number;
  purchases: number; purchaseValue: number; follows: number;
};

export type Base = {
  spend: number; impressions: number; clicks: number; linkClicks: number;
  purchases: number; purchaseValue: number; follows: number;
};

export type Totals = Base & {
  reach: number | null;
  frequency: number | null;
  ctr: number | null; cpc: number | null; cpm: number | null;
  cpa: number | null; roas: number | null;
};

export type ReachInfo = { reach: number; frequency: number };

export type AdsetAgg = { id: string; name: string; totals: Totals };
export type CampaignAgg = {
  id: string; name: string; objective: string | null;
  totals: Totals; adsets: AdsetAgg[];
  isFollowerCampaign: boolean;
};
export type AdAgg = {
  id: string; name: string; adsetName: string; campaignName: string; totals: Totals;
  thumbnailUrl: string | null; thumbnailDataUrl?: string | null;
};

export type TrendPoint = { start: string; end: string; label: string } & Totals;

export type Sentiment = "good" | "bad" | "neutral";
export type Delta = { pct: number | null; abs: number; direction: "up" | "down" | "flat"; sentiment: Sentiment };

export type KpiKey = keyof Totals | "campaigns" | "adsets";
