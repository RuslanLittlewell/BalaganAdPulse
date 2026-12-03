import type { Channel } from "@/entities/campaign/index.js";
import { http } from "@/shared/lib/index.js";

export const KPI_METRIC_IDS = [
  "SPEND", "IMPRESSIONS", "REACH", "CLICKS", "CONVERSIONS", "RESULTS", "REVENUE",
  "CTR", "CPC", "CPM", "CPA", "COST_PER_RESULT", "ROAS", "FREQUENCY",
] as const;

export type KpiMetric = (typeof KPI_METRIC_IDS)[number];

export const MANUAL_KPI = "MANUAL";

export const isKpiMetric = (metric: string): metric is KpiMetric =>
  (KPI_METRIC_IDS as readonly string[]).includes(metric);

export interface MeasuredKpiInput {
  metric: KpiMetric;
  target: string;
  resultType?: string;
}

export const TYPED_KPI_METRICS: readonly KpiMetric[] = ["RESULTS", "COST_PER_RESULT"];

export interface ManualKpiInput {
  metric: typeof MANUAL_KPI;
  name: string;
  value: string;
  target: string;
}

export type KpiInput = MeasuredKpiInput | ManualKpiInput;

export type Kpi = KpiInput & { updatedAt: string };

export const MAX_PROJECT_KPIS = 5;

export interface KpiAccount {
  channel: Channel;
  accountId: string;
}

export const accountKey = (account: KpiAccount) => `${account.channel}:${account.accountId}`;

export function sameAccount(a: KpiAccount | null | undefined, b: KpiAccount | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.channel === b.channel && a.accountId === b.accountId;
}

export type ProjectKpiInput = KpiInput & { enabled: boolean; account: KpiAccount | null };

export type ProjectKpi = Kpi & { id: string; enabled: boolean; account: KpiAccount | null };

export interface CarriedKpi {
  metric: string;
  target: string;
  name?: string | null;
  value?: string | null;
  resultType?: string | null;
  enabled?: boolean;
  account?: KpiAccount | null;
}

export function kpiInputOf(carried: CarriedKpi | null | undefined): KpiInput | null {
  if (!carried) return null;
  if (carried.metric === MANUAL_KPI) {
    return carried.name != null && carried.value != null
      ? { metric: MANUAL_KPI, name: carried.name, value: carried.value, target: carried.target }
      : null;
  }
  if (!isKpiMetric(carried.metric)) return null;
  return carried.resultType && TYPED_KPI_METRICS.includes(carried.metric)
    ? { metric: carried.metric, target: carried.target, resultType: carried.resultType }
    : { metric: carried.metric, target: carried.target };
}

export type SingleKpiScope =
  | { kind: "organization" }
  | { kind: "campaign"; id: string };

export type KpiScope = SingleKpiScope | { kind: "project"; id: string };

const pathOf = (scope: SingleKpiScope) => scope.kind === "organization"
  ? "/organization/kpi"
  : `/campaigns/${encodeURIComponent(scope.id)}/kpi`;

export const kpiApi = {
  read: (scope: SingleKpiScope, signal?: AbortSignal) => http.get<Kpi | null>(pathOf(scope), { signal }),
  save: (scope: SingleKpiScope, body: KpiInput) => http.put<Kpi>(pathOf(scope), body),
  clear: (scope: SingleKpiScope) => http.del(pathOf(scope)),
};

const projectPathOf = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/kpis`;

export const projectKpisApi = {
  read: (projectId: string, month?: string, signal?: AbortSignal) =>
    http.get<ProjectKpi[]>(month ? `${projectPathOf(projectId)}?month=${month}` : projectPathOf(projectId), { signal }),
  save: (projectId: string, body: ProjectKpiInput[]) => http.put<ProjectKpi[]>(projectPathOf(projectId), body),
};
