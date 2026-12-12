import { METRIC_COLUMNS, type Performance } from "@/entities/campaign/index.js";
import { t } from "@/shared/config/index.js";
import { formatCount, formatPercent, type Currency, type SortValue } from "@/shared/lib/index.js";

export const COLUMN_GROUPS = ["reach", "clicks", "leads", "quality", "sales", "stages"] as const;
export type ColumnGroup = (typeof COLUMN_GROUPS)[number];

export type ExtraFigures = Record<string, number | string | null>;

export interface RowFigures {
  performance: Performance;
  extra?: ExtraFigures;
  mixedResults?: boolean;
}

export interface ExtraColumn {
  id: string;
  label: string;
  format?: (value: number, currency: Currency) => string;
  shown?: boolean;
  group?: ColumnGroup;
}

export interface FigureColumn {
  id: string;
  label: string;
  group: ColumnGroup | null;
  cell: (figures: RowFigures, currency: Currency) => string | null;
  sortValue: (figures: RowFigures) => SortValue;
}

const leadRate = (performance: Performance) =>
  performance.clicks ? (performance.conversions * 100) / performance.clicks : null;

const BUILT_IN_GROUPS: Record<string, ColumnGroup | null> = {
  spend: null,
  impressions: "reach",
  reach: "reach",
  frequency: "reach",
  cpm: "reach",
  clicks: "clicks",
  ctr: "clicks",
  cpc: "clicks",
  conversions: "leads",
  cpa: "leads",
  cr: "leads",
  results: "leads",
  costPerResult: "leads",
};

const BUILT_IN_ORDER = Object.keys(BUILT_IN_GROUPS);

const metricColumns: FigureColumn[] = METRIC_COLUMNS.map((column) => ({
  id: column.id,
  label: column.label,
  group: BUILT_IN_GROUPS[column.id] ?? null,
  cell: ({ performance, mixedResults }, currency) =>
    mixedResults && column.id === "costPerResult" ? "—" : column.format(performance, currency),
  sortValue: ({ performance }) => performance[column.id] as SortValue,
}));

const leadRateColumn: FigureColumn = {
  id: "cr",
  label: t("metric.crColumn"),
  group: "leads",
  cell: ({ performance }) => formatPercent(leadRate(performance)),
  sortValue: ({ performance }) => leadRate(performance),
};

export const BUILT_IN_COLUMNS: readonly FigureColumn[] = [...metricColumns, leadRateColumn]
  .sort((a, b) => BUILT_IN_ORDER.indexOf(a.id) - BUILT_IN_ORDER.indexOf(b.id));

export const BUILT_IN_COLUMN_IDS = BUILT_IN_COLUMNS.map((column) => column.id);

function extraFigureColumn(column: ExtraColumn): FigureColumn {
  return {
    id: column.id,
    label: column.label,
    group: column.group ?? null,
    cell: ({ extra }, currency) => {
      if (extra == null) return null;
      const value = extra[column.id] ?? null;
      if (typeof value === "string") return value;
      if (column.format == null) return formatCount(value ?? 0);
      return value === null ? "—" : column.format(value, currency);
    },
    sortValue: ({ extra }) => extra?.[column.id] ?? null,
  };
}

export function figureColumns(extraColumns: readonly ExtraColumn[]): FigureColumn[] {
  const extras = extraColumns.map(extraFigureColumn);
  return [
    ...extras.filter((column) => column.group === null),
    ...BUILT_IN_COLUMNS,
    ...extras.filter((column) => column.group !== null),
  ];
}
