import { Fragment } from "react";
import { Pencil } from "lucide-react";
import {
  kpiMetricDefinition,
  kpiProgress,
  kpiZone,
  MANUAL_KPI,
  monthlyGoal,
  type KpiFigures,
  type KpiFormat,
  type KpiInput,
  type KpiZone,
} from "@/entities/kpi/index.js";
import { cn, type Currency } from "@/shared/lib/index.js";
import { t } from "@/shared/config/index.js";
import { Button, RollingNumber } from "@/shared/ui/index.js";
import { formatKpiTarget, formatKpiValue } from "./format.js";
import { kpiTitle } from "./kpiTitle.js";

const STATUS = { exceeded: "kpi.exceeded", met: "kpi.met" } as const;

const ZONE_COLOR: Record<KpiZone, string> = {
  met: "var(--kpi-marker-met)",
  behind: "var(--kpi-marker-behind)",
  danger: "var(--kpi-marker-danger)",
};

export interface PreviousKpi {
  kpi: KpiInput;
  figures: KpiFigures;
  range: { from: string; to: string };
}

function previousLine(previous: PreviousKpi, format: KpiFormat, currency: Currency): string | null {
  const progress = kpiProgress(previous.figures, previous.kpi, previous.range);
  if (progress.state === "unmeasured" || progress.actual === null) return null;
  const actual = formatKpiValue(format, progress.actual, currency);
  const goal = monthlyGoal(previous.kpi, previous.range);
  const percent = progress.percent === null ? "" : ` · ${Math.round(progress.percent)}%`;
  const against = goal === null
    ? `${actual} · ${t("kpi.planInline")} ${formatKpiTarget(format, progress.target, currency)}`
    : `${actual} ${t("kpi.of")} ${formatKpiTarget(format, goal, currency)}`;
  return `${t("kpi.previousMonth")}: ${against}${percent}`;
}

export interface KpiCardProps {
  kpi: KpiInput | null;
  enabled?: boolean;
  pending: boolean;
  figures: KpiFigures;
  range: { from: string; to: string };
  currency: Currency;
  currencyFigures?: { currency: Currency; performance: KpiFigures }[];
  controls: boolean;
  onEdit: () => void;
  note?: string;
  previous?: PreviousKpi;
  testId?: string;
}

export function KpiCard({
  kpi: current,
  enabled,
  pending,
  figures,
  range,
  currency,
  currencyFigures,
  controls,
  onEdit,
  note,
  previous,
  testId = "kpi-tile",
}: KpiCardProps) {
  const definition = current && current.metric !== MANUAL_KPI ? kpiMetricDefinition(current.metric) ?? null : null;
  const title = current?.metric === MANUAL_KPI ? current.name : current ? kpiTitle(current) : null;
  const format: KpiFormat | null = current?.metric === MANUAL_KPI ? "number" : definition?.format ?? null;
  const progress = current && format ? kpiProgress(figures, current, range) : null;
  const goal = current ? monthlyGoal(current, range) : null;
  const lastMonth = previous && format ? previousLine(previous, format, currency) : null;
  const monetary =
    definition?.format === "currency" ||
    definition?.format === "ratio" ||
    definition?.figure === "roas";
  const rows =
    current && monetary && currencyFigures?.length
      ? currencyFigures.map((group) => ({
          currency: group.currency,
          progress: kpiProgress(group.performance, current, range),
        }))
      : [{ currency, progress }];

  return (
    <div
      data-testid={testId}
      data-state={rows.length === 1 ? rows[0]?.progress?.state : undefined}
      data-enabled={enabled}
      className="flex h-full flex-col rounded-lg border border-border glass-card p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {enabled === undefined ? null : (
            <span
              role="img"
              aria-label={t(enabled ? "kpi.on" : "kpi.off")}
              title={t(enabled ? "kpi.on" : "kpi.off")}
              className={cn("size-2 shrink-0 rounded-full", enabled ? "bg-emerald-500" : "bg-muted-foreground/50")}
            />
          )}
          {title ? `${t("summary.kpi")} · ${title}` : t("summary.kpi")}
        </div>
        {controls && current ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="-mr-2 -mt-2"
            aria-label={t("kpi.edit")}
            onClick={onEdit}
          >
            <Pencil aria-hidden className="size-3" />
          </Button>
        ) : null}
      </div>
      {note ? <div className="mt-0.5 text-xs text-muted-foreground">{note}</div> : null}

      {current && format && progress ? (
        <>
          {rows.map(
            ({ currency: rowCurrency, progress: rowProgress }, index) => {
              const progress = rowProgress!;
              const percent =
                progress.percent == null ? null : Math.round(progress.percent);
              const zone = kpiZone(percent ?? 100) ?? "met";
              return (
                <Fragment key={index}>
                  <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-2xl font-semibold text-foreground">
                      {definition?.figure === "roas" &&
                      currencyFigures &&
                      rowCurrency
                        ? `${rowCurrency} · `
                        : ""}
                      <RollingNumber
                        value={
                          progress.state === "unmeasured"
                            ? "—"
                            : formatKpiValue(
                                format,
                                progress.actual,
                                rowCurrency,
                              )
                        }
                      />
                    </span>
                    {goal === null || progress.state === "unmeasured" ? null : (
                      <span className="text-sm text-muted-foreground">
                        {`${t("kpi.of")} ${formatKpiTarget(format, goal, rowCurrency)}`}
                      </span>
                    )}
                  </div>
                  {progress.state === "unmeasured" ? null : (
                    <div
                      role="progressbar"
                      aria-label={t("kpi.progress")}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.min(100, percent ?? 100)}
                      className="mt-2 h-1 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        data-zone={zone}
                        className={cn(
                          "h-full rounded-full",
                          progress.state === "exceeded" && "kpi-exceeded-bar",
                        )}
                        style={{
                          width: `${Math.min(100, percent ?? 100)}%`,
                          backgroundColor: ZONE_COLOR[zone],
                        }}
                      />
                    </div>
                  )}
                  <div className="mt-2 text-xs text-muted-foreground">
                    {`${t("kpi.plan")} ${formatKpiTarget(format, progress.target, rowCurrency)}${percent === null ? "" : ` · ${percent}%`}`}
                  </div>
                  {progress.state === "exceeded" || progress.state === "met" ? (
                    <div className="mt-1 text-xs font-medium text-emerald-600">
                      {t(STATUS[progress.state])}
                    </div>
                  ) : null}
                </Fragment>
              );
            },
          )}
          {lastMonth ? (
            <div className="mt-1 text-xs text-muted-foreground" data-testid="kpi-previous-month">{lastMonth}</div>
          ) : null}
        </>
      ) : (
        <>
          <div className="mt-1 text-sm text-muted-foreground">
            {pending ? "—" : t("kpi.none")}
          </div>
          {controls && !pending ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 self-start"
              onClick={onEdit}
            >
              {t("kpi.set")}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
