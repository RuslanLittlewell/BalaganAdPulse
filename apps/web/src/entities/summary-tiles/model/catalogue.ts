export const SUMMARY_TILES = [
  "SPEND", "IMPRESSIONS", "REACH", "FREQUENCY", "CPM",
  "CLICKS", "CTR", "CPC",
  "CONVERSIONS", "RESULTS", "CPL", "CR",
  "Q_LEADS", "Q_RESULTS", "CPQL",
  "CLIENTS", "CAC", "SALES", "ROAS",
  "KPI",
] as const;
export type SummaryTile = (typeof SUMMARY_TILES)[number];

export const MAX_SUMMARY_TILES = 5;

export const SUMMARY_SECTIONS = [
  { key: "reach", tiles: ["SPEND", "IMPRESSIONS", "REACH", "FREQUENCY", "CPM"] },
  { key: "clicks", tiles: ["CLICKS", "CTR", "CPC"] },
  { key: "leads", tiles: ["CONVERSIONS", "RESULTS", "CPL", "CR"] },
  { key: "quality", tiles: ["Q_LEADS", "Q_RESULTS", "CPQL"] },
  { key: "sales", tiles: ["CLIENTS", "CAC", "SALES", "ROAS"] },
  { key: "kpi", tiles: ["KPI"] },
] as const satisfies readonly { key: string; tiles: readonly SummaryTile[] }[];

export const CRM_TILES: readonly SummaryTile[] = ["Q_LEADS", "Q_RESULTS", "CPQL", "CLIENTS", "CAC", "SALES", "ROAS"];

export type SummarySectionKey = (typeof SUMMARY_SECTIONS)[number]["key"];
