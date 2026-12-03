import { accountKey, MANUAL_KPI, type CarriedKpi, type KpiInput } from "../api/api.js";
import { isMonthly } from "./progress.js";

export type KpiZone = "met" | "behind" | "danger";

const MET_FROM = 90;
const BEHIND_FROM = 70;

export function kpiZone(percent: number | null): KpiZone | null {
  if (percent === null) return null;
  if (percent >= MET_FROM) return "met";
  if (percent >= BEHIND_FROM) return "behind";
  return "danger";
}

const monthOfDate = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}`;

export function pastKpiMonth(range: { to: string }, today = new Date()): string | undefined {
  const month = range.to.slice(0, 7);
  return month < monthOfDate(today) ? month : undefined;
}

export function previousMonthRange(range: { to: string }): { from: string; to: string } {
  const [year, month] = range.to.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(year, month - 2, 1));
  const last = new Date(Date.UTC(year, month - 1, 0));
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

function monthsTouched(range: { from: string; to: string }): number {
  const [fromYear, fromMonth] = range.from.split("-").map(Number) as [number, number];
  const [toYear, toMonth] = range.to.split("-").map(Number) as [number, number];
  return Math.max(1, (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1);
}

export function hasMonthlyGoal(kpi: KpiInput): boolean {
  return kpi.metric === MANUAL_KPI || isMonthly(kpi.metric);
}

export function monthlyGoal(kpi: KpiInput, range: { from: string; to: string }): number | null {
  return hasMonthlyGoal(kpi) ? Number(kpi.target) * monthsTouched(range) : null;
}

const identityOf = (kpi: CarriedKpi) => [
  kpi.metric,
  kpi.resultType ?? "",
  kpi.account ? accountKey(kpi.account) : "",
  kpi.metric === MANUAL_KPI ? kpi.name ?? "" : "",
].join("|");

export function matchingKpi<T extends CarriedKpi>(kpi: CarriedKpi, among: readonly T[] | undefined): T | undefined {
  const identity = identityOf(kpi);
  return among?.find((candidate) => identityOf(candidate) === identity);
}
