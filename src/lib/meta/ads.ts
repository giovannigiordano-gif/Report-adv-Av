import { addDays, eachDay } from "../dates";
import type { AdRow, ReachInfo } from "../kpi/types";
import { graphGet, graphGetAll, normalizeAdAccountId } from "./graph";

type Action = { action_type: string; value: string };

/** Ordine di priorità: si prende UN solo tipo (mai la somma) per non contare due volte lo stesso acquisto. */
export const PURCHASE_TYPES = ["purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase", "onsite_web_purchase", "onsite_web_app_purchase", "web_in_store_purchase"];
export const FOLLOW_TYPES = ["follow", "onsite_conversion.follow", "instagram_profile_follow"];

export function pickAction(list: Action[] | undefined, types: string[]): number {
  if (!list?.length) return 0;
  for (const t of types) {
    const f = list.find((a) => a.action_type === t);
    if (f) return Number(f.value) || 0;
  }
  return 0;
}

type RawInsight = {
  date_start: string; campaign_id: string; campaign_name: string; objective?: string;
  adset_id: string; adset_name: string; ad_id: string; ad_name: string;
  spend?: string; impressions?: string; clicks?: string; inline_link_clicks?: string;
  actions?: Action[]; action_values?: Action[];
};

export function parseInsightRow(r: RawInsight): AdRow {
  return {
    date: r.date_start,
    campaignId: r.campaign_id, campaignName: r.campaign_name, objective: r.objective ?? null,
    adsetId: r.adset_id, adsetName: r.adset_name, adId: r.ad_id, adName: r.ad_name,
    spend: Number(r.spend) || 0, impressions: Number(r.impressions) || 0, clicks: Number(r.clicks) || 0,
    linkClicks: Number(r.inline_link_clicks) || 0,
    purchases: pickAction(r.actions, PURCHASE_TYPES),
    purchaseValue: pickAction(r.action_values, PURCHASE_TYPES),
    follows: pickAction(r.actions, FOLLOW_TYPES),
  };
}

export type AdAccountInfo = { id: string; accountId: string; name: string; status: number; currency?: string; business?: string };

export async function listAdAccounts(token: string): Promise<AdAccountInfo[]> {
  const raw = await graphGetAll<{ id: string; account_id: string; name: string; account_status: number; currency?: string; business?: { name?: string } }>(
    "me/adaccounts", { fields: "id,account_id,name,account_status,currency,business{name}" }, token,
  );
  return raw.map((a) => ({ id: a.id, accountId: a.account_id, name: a.name, status: a.account_status, currency: a.currency, business: a.business?.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
}

export async function fetchDailyAdRows(token: string, adAccountId: string, since: string, until: string): Promise<AdRow[]> {
  const raw = await graphGetAll<RawInsight>(`${normalizeAdAccountId(adAccountId)}/insights`, {
    level: "ad", time_increment: 1,
    time_range: JSON.stringify({ since, until }),
    fields: "date_start,campaign_id,campaign_name,objective,adset_id,adset_name,ad_id,ad_name,spend,impressions,clicks,inline_link_clicks,actions,action_values",
    limit: 500,
  }, token);
  return raw.map(parseInsightRow);
}

/** Reach/frequenza NON sono additivi: si chiedono sul periodo intero, per livello. Chiave "account" per il totale. */
export async function fetchReach(token: string, adAccountId: string, level: "account" | "campaign" | "adset", since: string, until: string): Promise<Map<string, ReachInfo>> {
  const idField = level === "campaign" ? "campaign_id" : level === "adset" ? "adset_id" : "";
  const raw = await graphGetAll<{ campaign_id?: string; adset_id?: string; reach?: string; frequency?: string }>(
    `${normalizeAdAccountId(adAccountId)}/insights`, {
      level, time_range: JSON.stringify({ since, until }),
      fields: `${idField ? idField + "," : ""}reach,frequency,impressions`, limit: 500,
    }, token);
  const out = new Map<string, ReachInfo>();
  for (const r of raw) {
    const key = level === "account" ? "account" : (level === "campaign" ? r.campaign_id : r.adset_id) ?? "";
    out.set(key, { reach: Number(r.reach) || 0, frequency: Number(r.frequency) || 0 });
  }
  return out;
}

/** campaignId → optimization_goal degli adset (per riconoscere campagne follower/profilo). */
export async function fetchAdsetGoals(token: string, adAccountId: string): Promise<Map<string, string[]>> {
  const raw = await graphGetAll<{ campaign_id: string; optimization_goal?: string }>(
    `${normalizeAdAccountId(adAccountId)}/adsets`, { fields: "campaign_id,optimization_goal" }, token, 10);
  const out = new Map<string, string[]>();
  for (const a of raw) if (a.optimization_goal) out.set(a.campaign_id, [...(out.get(a.campaign_id) ?? []), a.optimization_goal]);
  return out;
}

/** Miniature delle creatività (thumbnail_url, 480px). */
export async function fetchThumbnails(token: string, adIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!adIds.length) return out;
  const res = await graphGet<Record<string, { creative?: { thumbnail_url?: string; image_url?: string } }>>(
    "", { ids: adIds.join(","), fields: "creative.thumbnail_width(480).thumbnail_height(480){thumbnail_url,image_url}" }, token);
  for (const [id, v] of Object.entries(res)) {
    const url = v.creative?.thumbnail_url || v.creative?.image_url;
    if (url) out.set(id, url);
  }
  return out;
}

export const daysBetween = eachDay;
export const dayAfter = (d: string) => addDays(d, 1);
