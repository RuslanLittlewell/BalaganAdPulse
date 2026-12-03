import { Fragment, useState } from "react";
import {
  kpiInputOf,
  matchingKpi,
  pastKpiMonth,
  previousMonthRange,
  useKpi,
  useProjectKpis,
  type KpiFigures,
  type KpiScope,
  type ProjectKpi,
  type SingleKpiScope,
} from "@/entities/kpi/index.js";
import { figuresOfAccount, useProjectsSummary } from "@/entities/campaign/index.js";
import { t } from "@/shared/config/index.js";
import { useShareScope, type Currency } from "@/shared/lib/index.js";
import { MoveHandle, type TileMove } from "@/shared/ui/index.js";
import { KpiCard, type PreviousKpi } from "./KpiCard.js";
import { isWholeProject, partHolds, type ProjectKpiPart } from "./kpiPart.js";
import { KpiTargetDialog } from "./KpiTargetDialog.js";
import { ProjectKpiDialog } from "./ProjectKpiDialog.js";

export interface KpiTileProps {
  scope: KpiScope;
  canEdit: boolean;
  figures: KpiFigures;
  range: { from: string; to: string };
  currency: Currency;
  currencyFigures?: { currency: Currency; performance: KpiFigures }[];
  part?: ProjectKpiPart;
  projectFigures?: KpiFigures;
  preview?: boolean;
  move?: TileMove;
}

function SingleKpiTile({ scope, canEdit, preview = false, ...rest }: KpiTileProps & { scope: SingleKpiScope }) {
  const kpi = useKpi(scope);
  const [editing, setEditing] = useState(false);
  const current = kpi.data ?? null;

  return (
    <>
      <KpiCard
        {...rest}
        kpi={current}
        pending={kpi.isPending}
        controls={canEdit && !preview}
        onEdit={() => setEditing(true)}
      />
      {editing ? <KpiTargetDialog scope={scope} kpi={current} range={rest.range} onClose={() => setEditing(false)} /> : null}
    </>
  );
}

function ProjectKpiTiles({
  projectId,
  canEdit,
  preview = false,
  part = { kind: "all", account: null },
  projectFigures,
  move,
  ...rest
}: Omit<KpiTileProps, "scope"> & { projectId: string }) {
  const month = pastKpiMonth(rest.range);
  const kpis = useProjectKpis(projectId, month);
  const shared = useShareScope();
  const previousRange = previousMonthRange(rest.range);
  const lastMonth = useProjectsSummary(previousRange, { enabled: !preview && shared === null });
  const [editing, setEditing] = useState(false);
  const listed: readonly ProjectKpi[] = kpis.data ?? [];
  const held = listed.filter((kpi) => partHolds(part, kpi));
  const shownKpis = preview ? held.slice(0, 1) : held;
  const controls = canEdit && !preview && month === undefined;
  const previousOf = (kpi: ProjectKpi | null): PreviousKpi | undefined => {
    const entry = lastMonth.data?.find((figures) => figures.projectId === projectId);
    const before = kpi && kpiInputOf(matchingKpi(kpi, entry?.kpis));
    return entry && before
      ? { kpi: before, figures: figuresOfAccount(entry, kpi.account).performance, range: previousRange }
      : undefined;
  };
  const card = (kpi: ProjectKpi | null, key: string) => {
    const wholeProject = isWholeProject(part, kpi);
    const content = (
      <KpiCard
        {...rest}
        figures={wholeProject && projectFigures ? projectFigures : rest.figures}
        note={wholeProject ? t("kpi.wholeProject") : undefined}
        kpi={kpi}
        enabled={kpi?.enabled ?? true}
        previous={preview ? undefined : previousOf(kpi)}
        pending={kpis.isPending}
        controls={controls}
        onEdit={() => setEditing(true)}
      />
    );
    return preview ? <Fragment key={key}>{content}</Fragment> : (
      <div key={key} className="group/tile relative" data-testid="summary-tile" data-tile="KPI">
        {content}
        {move ? <MoveHandle {...move} /> : null}
      </div>
    );
  };

  return (
    <>
      {shownKpis.length > 0 ? shownKpis.map((kpi, position) => card(kpi, String(position))) : [card(null, "0")]}
      {editing ? (
        <ProjectKpiDialog projectId={projectId} kpis={listed} part={part} {...rest} onClose={() => setEditing(false)} />
      ) : null}
    </>
  );
}

export function KpiTile({ scope, move, ...props }: KpiTileProps) {
  return scope.kind === "project"
    ? <ProjectKpiTiles projectId={scope.id} move={move} {...props} />
    : <SingleKpiTile scope={scope} {...props} />;
}
