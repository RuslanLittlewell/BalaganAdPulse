import type { Performance } from "@/entities/campaign/index.js";
import type { SummaryTile } from "@/entities/summary-tiles/index.js";

export const LOW_DATA_EVENTS = 30;

export type Direction = 1 | -1 | 0;
export type Tone = "better" | "worse" | "neutral";

export interface CrmTotals {
  qLeads: number;
  clients: number;
  sales: number;
  hasSuccessColumn: boolean;
}

export type Figures = Performance & { crm?: CrmTotals | null };

export interface CardChange {
  readonly up: boolean;
  readonly percent: number;
  readonly tone: Tone;
  readonly lowData: boolean;
}

export const DIRECTION: Partial<Record<SummaryTile, Direction>> = {
  SPEND: -1, IMPRESSIONS: 1, REACH: 1, FREQUENCY: -1, CPM: -1,
  CLICKS: 1, CTR: 1, CPC: -1,
  CONVERSIONS: 1, RESULTS: 1, CPL: -1, CR: 1,
  Q_LEADS: 1, Q_RESULTS: 1, CPQL: -1,
  CLIENTS: 1, CAC: -1, SALES: 1, ROAS: 1,
};

const clickToLead = (figures: Performance): number | null =>
  figures.clicks ? (figures.conversions * 100) / figures.clicks : null;

const per = (amount: number, count: number): number | null => (count > 0 ? amount / count : null);

const qResults = (figures: Figures): number | null =>
  figures.crm && figures.results > 0 && figures.results === figures.conversions ? figures.crm.qLeads : null;

export function valueOf(tile: SummaryTile, figures: Figures): number | null {
  const crm = figures.crm ?? null;
  const sold = crm?.hasSuccessColumn ? crm : null;
  switch (tile) {
    case "SPEND": return figures.spend;
    case "IMPRESSIONS": return figures.impressions;
    case "REACH": return figures.reach;
    case "FREQUENCY": return figures.frequency;
    case "CPM": return figures.cpm;
    case "CLICKS": return figures.clicks;
    case "CTR": return figures.ctr;
    case "CPC": return figures.cpc;
    case "CONVERSIONS": return figures.conversions;
    case "RESULTS": return figures.results;
    case "CPL": return figures.cpa;
    case "CR": return clickToLead(figures);
    case "Q_LEADS": return crm ? crm.qLeads : null;
    case "Q_RESULTS": return qResults(figures);
    case "CPQL": return crm ? per(figures.spend, crm.qLeads) : null;
    case "CLIENTS": return sold ? sold.clients : null;
    case "CAC": return sold ? per(figures.spend, sold.clients) : null;
    case "SALES": return sold ? sold.sales : null;
    case "ROAS": return sold && figures.spend > 0 ? sold.sales / figures.spend : null;
    case "KPI": return null;
  }
}

export function eventsOf(tile: SummaryTile, figures: Figures): number | null {
  switch (tile) {
    case "CONVERSIONS":
    case "CPL":
    case "CR":
      return figures.conversions;
    case "RESULTS":
      return figures.results;
    case "Q_LEADS":
    case "Q_RESULTS":
    case "CPQL":
      return figures.crm ? figures.crm.qLeads : null;
    case "CLIENTS":
    case "CAC":
    case "SALES":
    case "ROAS":
      return figures.crm ? figures.crm.clients : null;
    default:
      return null;
  }
}

export function changeOf(
  current: number | null,
  previous: number | null,
  direction: Direction,
  events?: { current: number; previous: number } | null,
): CardChange | null {
  if (current === null || previous === null || previous === 0) return null;
  const delta = (current / previous - 1) * 100;
  const percent = Math.round(Math.abs(delta));
  const lowData = events != null && (events.current < LOW_DATA_EVENTS || events.previous < LOW_DATA_EVENTS);
  const tone: Tone = direction === 0 || percent === 0 ? "neutral" : delta * direction > 0 ? "better" : "worse";
  return { up: delta >= 0, percent, tone, lowData };
}

export function tileChange(tile: SummaryTile, current: Figures, previous: Figures): CardChange | null {
  const direction = DIRECTION[tile];
  if (direction === undefined) return null;
  const now = eventsOf(tile, current);
  const before = eventsOf(tile, previous);
  return changeOf(
    valueOf(tile, current),
    valueOf(tile, previous),
    direction,
    now !== null && before !== null ? { current: now, previous: before } : null,
  );
}
