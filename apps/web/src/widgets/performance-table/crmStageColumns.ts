import { t } from "@/shared/config/index.js";
import { LEAD_STAGES, type BoardCounts, type LeadColumn, type LeadStage, type StageCounts } from "@/entities/lead/index.js";
import { formatRatio, type Currency } from "@/shared/lib/index.js";
import type { ExtraColumn } from "./figureColumns.js";

const stageColumnId = (stage: LeadStage) => `crm-${stage}`;

export function crmStageColumns(stages: readonly LeadStage[]): ExtraColumn[] {
  return stages.map((stage) => ({ id: stageColumnId(stage), label: t(`crm.column.${stage}`), group: "quality" }));
}

export function crmStageFigures(
  counts: readonly (StageCounts | undefined)[],
  stages: readonly LeadStage[],
): Record<string, number> {
  return Object.fromEntries(
    stages.map((stage) => [stageColumnId(stage), counts.reduce((sum, row) => sum + (row?.[stage] ?? 0), 0)]),
  );
}

const boardColumnId = (column: Pick<LeadColumn, "id" | "kind">) =>
  column.kind === "FIXED" ? stageColumnId(column.id as LeadStage) : `crm-column-${column.id}`;

const costColumnId = (column: Pick<LeadColumn, "id" | "kind">) =>
  column.kind === "FIXED" ? `crm-cost-${column.id}` : `crm-cost-column-${column.id}`;

const fixedStageColumns = (): LeadColumn[] =>
  LEAD_STAGES.map((stage, position) => ({
    id: stage,
    kind: "FIXED",
    name: t(`crm.column.${stage}`),
    position,
    color: "gray",
  }));

const countOf = (row: BoardCounts | undefined, column: LeadColumn) =>
  (column.kind === "FIXED" ? row?.[column.id as LeadStage] : row?.columns[column.id]) ?? 0;

export function crmBoardColumns(columns: readonly LeadColumn[] | undefined): ExtraColumn[] {
  return (columns ?? fixedStageColumns()).flatMap((column) => [
    { id: boardColumnId(column), label: column.name, group: "stages" as const },
    {
      id: costColumnId(column),
      label: t("crm.column.cost").replace("{name}", column.name),
      group: "stages" as const,
      format: (value: number, currency: Currency) => formatRatio(value, currency),
    },
  ]);
}

export function crmBoardFigures(
  counts: readonly (BoardCounts | undefined)[],
  columns: readonly LeadColumn[] | undefined,
  spend: number,
): Record<string, number | null> {
  return Object.fromEntries(
    (columns ?? fixedStageColumns()).flatMap((column) => {
      const count = counts.reduce((sum, row) => sum + countOf(row, column), 0);
      return [
        [boardColumnId(column), count],
        [costColumnId(column), count > 0 && spend > 0 ? spend / count : null],
      ];
    }),
  );
}
