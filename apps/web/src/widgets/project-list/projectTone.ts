import { figuresOfAccount, type DateRange, type ProjectFigures } from "@/entities/campaign/index.js";
import { kpiResult, kpiZone } from "@/entities/kpi/index.js";

export type ProjectTone = "none" | "danger" | "behind" | "met";

export function projectKpiPercent(figures: ProjectFigures | undefined, range: DateRange): number | null {
  const result = kpiResult(figures?.kpis, (account) => figuresOfAccount(figures, account).performance, range);
  return result === null ? null : Math.round(result);
}

export function toneOfPercent(percent: number | null): ProjectTone {
  return kpiZone(percent) ?? "none";
}

export function projectTone(figures: ProjectFigures | undefined, range: DateRange): ProjectTone {
  return toneOfPercent(projectKpiPercent(figures, range));
}
