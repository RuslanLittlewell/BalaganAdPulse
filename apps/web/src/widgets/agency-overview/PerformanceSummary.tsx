import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  closestCenter,
  defaultDropAnimation,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  getClientRect,
  MeasuringStrategy,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type ClientRect,
  type DropAnimation,
  type MeasuringConfiguration,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  cn,
  formatCount,
  formatCurrency,
  formatMultiple,
  formatPercent,
  formatRatio,
} from "@/shared/lib/index.js";
import type { Currency } from "@/shared/lib/index.js";
import {
  EMPTY_PERFORMANCE,
  type Performance,
  type CurrencyPerformance,
} from "@/entities/campaign/index.js";
import type { KpiFigures, KpiScope } from "@/entities/kpi/index.js";
import { KpiTile, type ProjectKpiPart } from "@/features/kpi-target/index.js";
import { t } from "@/shared/config/index.js";
import {
  AddTile,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  MetricCard,
  MoveHandle,
  RollingNumber,
  type MoveStep,
  type TileMove,
} from "@/shared/ui/index.js";
import {
  chosenTiles,
  dragStarted,
  draggedOver,
  MAX_SUMMARY_TILES,
  movedTo,
  sameOrder,
  CRM_TILES,
  SUMMARY_SECTIONS,
  SUMMARY_TILES,
  toggledTiles,
  type SummaryTile,
  type TileDrag,
} from "./summaryTiles.js";
import { tileChange, valueOf, type CrmTotals } from "./cardChange.js";
import { ChangeLine } from "./ChangeLine.js";

export interface PerformanceSummaryProps {
  tiles: readonly SummaryTile[];
  onTilesChange?: (tiles: SummaryTile[]) => void;
  configure?: { open: boolean; onOpenChange: (open: boolean) => void };
  range: { from: string; to: string };
  performance?: Performance;
  previous?: Performance;
  previousCurrencyPerformances?: CurrencyPerformance[];
  crm?: CrmTotals;
  previousCrm?: CrmTotals;
  crmEnabled?: boolean;
  currency?: Currency;
  currencyPerformances?: CurrencyPerformance[];
  kpi?: { scope: KpiScope; canEdit: boolean; part?: ProjectKpiPart; projectFigures?: KpiFigures };
}

const LABELS: Record<SummaryTile, string> = {
  SPEND: t("metric.spend"),
  IMPRESSIONS: t("metric.impressions"),
  CLICKS: t("metric.clicks"),
  CONVERSIONS: t("metric.conversions"),
  RESULTS: t("metric.results"),
  CPC: t("metric.cpc"),
  KPI: t("summary.kpi"),
  REACH: t("metric.reach"),
  FREQUENCY: t("metric.frequency"),
  CPM: t("metric.cpm"),
  CTR: t("metric.ctr"),
  CPL: t("metric.cpa"),
  CR: t("metric.cr"),
  Q_LEADS: t("metric.qLeads"),
  Q_RESULTS: t("metric.qResults"),
  CPQL: t("metric.cpql"),
  CLIENTS: t("metric.clients"),
  CAC: t("metric.cac"),
  SALES: t("metric.sales"),
  ROAS: t("metric.roas"),
};

const SILENT: Announcements = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

function measureCell(node: HTMLElement): ClientRect {
  if (getComputedStyle(node).display !== "contents" || node.children.length === 0) return getClientRect(node);
  const rects = Array.from(node.children, (child) => child.getBoundingClientRect());
  const top = Math.min(...rects.map((rect) => rect.top));
  const left = Math.min(...rects.map((rect) => rect.left));
  const right = Math.max(...rects.map((rect) => rect.right));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));
  return { top, left, right, bottom, width: right - left, height: bottom - top };
}

const MEASURING: MeasuringConfiguration = {
  draggable: { measure: measureCell },
  droppable: { measure: measureCell, strategy: MeasuringStrategy.Always },
};

const DROP_ANIMATION: DropAnimation = {
  ...defaultDropAnimation,
  sideEffects: defaultDropAnimationSideEffects({ className: { active: "*:opacity-0" } }),
};

const placeOf = (tile: SummaryTile, order: readonly SummaryTile[]) =>
  `${LABELS[tile]}: ${t("summary.place")} ${order.indexOf(tile) + 1} ${t("summary.placeOf")} ${order.length}`;

function SummaryCell({
  tile,
  movable,
  group,
  children,
}: {
  tile: SummaryTile;
  movable: boolean;
  group: boolean;
  children: ReactNode;
}) {
  const drag = useDraggable({ id: tile, disabled: !movable });
  const drop = useDroppable({ id: tile, disabled: !movable });
  const startDrag = drag.listeners?.onPointerDown;

  return (
    <div
      ref={(node) => {
        drag.setNodeRef(node);
        drop.setNodeRef(node);
      }}
      onPointerDown={movable
        ? (event) => {
            if (event.currentTarget.contains(event.target as Node)) startDrag?.(event);
          }
        : undefined}
      data-testid={group ? undefined : "summary-tile"}
      data-tile={group ? undefined : tile}
      data-dragging={drag.isDragging ? "true" : undefined}
      className={group
        ? cn("contents data-[dragging=true]:*:opacity-40", movable && "*:cursor-grab")
        : cn("group/tile relative data-[dragging=true]:opacity-40", movable && "cursor-grab")}
    >
      {children}
    </div>
  );
}

const MONETARY: ReadonlySet<SummaryTile> = new Set(["SPEND", "CPM", "CPC", "CPL", "CPQL", "CAC", "SALES", "ROAS"]);

function totalsOf(currencyPerformances: CurrencyPerformance[] | undefined, performance: Performance | undefined): Performance {
  if (!currencyPerformances) return performance ?? EMPTY_PERFORMANCE;
  const groups = currencyPerformances.length ? currencyPerformances : [{ currency: null, performance: performance ?? EMPTY_PERFORMANCE }];
  const total = groups.reduce(
    (sum, group) => ({
      ...sum,
      impressions: sum.impressions + group.performance.impressions,
      reach: sum.reach + group.performance.reach,
      clicks: sum.clicks + group.performance.clicks,
      conversions: sum.conversions + group.performance.conversions,
      results: sum.results + group.performance.results,
    }),
    { ...EMPTY_PERFORMANCE },
  );
  total.ctr = total.impressions ? (total.clicks * 100) / total.impressions : null;
  total.frequency = total.reach ? total.impressions / total.reach : null;
  return total;
}

export function PerformanceSummary({
  tiles,
  onTilesChange,
  configure,
  range,
  performance,
  previous,
  previousCurrencyPerformances,
  crm,
  previousCrm,
  crmEnabled = crm !== undefined,
  currency = "RUB",
  currencyPerformances,
  kpi,
}: PerformanceSummaryProps) {
  const groups = currencyPerformances?.length
    ? currencyPerformances
    : [{ currency, performance: performance ?? EMPTY_PERFORMANCE }];
  const figures = totalsOf(currencyPerformances, performance);
  const previousGroups = previousCurrencyPerformances?.length
    ? previousCurrencyPerformances
    : previous
      ? [{ currency, performance: previous }]
      : [];
  const previousFigures = previousGroups.length || previous
    ? totalsOf(previousCurrencyPerformances, previous)
    : null;
  const changeOf = (tile: SummaryTile, was: (p: Performance, c: Currency) => string): ReactNode => {
    if (previousFigures === null) return undefined;
    const single = groups.length === 1 && previousGroups.length === 1;
    const change = MONETARY.has(tile)
      ? single
        ? tileChange(tile, { ...groups[0]!.performance, crm }, { ...previousGroups[0]!.performance, crm: previousCrm })
        : null
      : tileChange(tile, { ...figures, crm }, { ...previousFigures, crm: previousCrm });
    if (change === null) return undefined;
    const source = MONETARY.has(tile) ? previousGroups[0]!.performance : previousFigures;
    return <ChangeLine change={change} was={was(source, (groups[0]?.currency ?? currency) as Currency)} />;
  };
  const monetary = (
    format: (p: Performance, currency: Currency) => ReactNode,
  ) => (
    <>
      {groups.map((group) => (
        <div key={group.currency ?? "unknown"}>
          {format(group.performance, group.currency)}
        </div>
      ))}
    </>
  );
  const crmCard = (tile: SummaryTile, format: (value: number, currency: Currency) => string, was: (previousValue: number, currency: Currency) => string) => {
    const money = MONETARY.has(tile);
    const unit = (groups[0]?.currency ?? currency) as Currency;
    const single = groups.length === 1;
    const own = money ? (single ? { ...groups[0]!.performance, crm } : null) : { ...figures, crm };
    const value = own ? valueOf(tile, own) : null;
    const before = money && previousGroups.length === 1 ? { ...previousGroups[0]!.performance, crm: previousCrm } : !money && previousFigures ? { ...previousFigures, crm: previousCrm } : null;
    const previousValue = before ? valueOf(tile, before) : null;
    return {
      value: value === null ? "—" : format(value, unit),
      hint: previousValue === null ? changeOf(tile, () => "—") : changeOf(tile, () => was(previousValue, unit)),
    };
  };
  const [ownConfiguring, setOwnConfiguring] = useState(false);
  const configuring = configure?.open ?? ownConfiguring;
  const setConfiguring = configure?.onOpenChange ?? setOwnConfiguring;
  const [drag, setDragState] = useState<TileDrag | null>(null);
  const [dropped, setDropped] = useState<{ order: SummaryTile[]; from: string } | null>(null);
  const dragRef = useRef<TileDrag | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const configurable = onTilesChange !== undefined;

  const offered = SUMMARY_TILES.filter(
    (tile) => (tile !== "KPI" || kpi !== undefined) && (!CRM_TILES.includes(tile) || crmEnabled),
  );
  const chosen = chosenTiles(tiles, offered);
  const atLimit = chosen.length >= MAX_SUMMARY_TILES;
  const orderKey = chosen.join(" ");
  const settled = dropped?.from === orderKey ? dropped.order : chosen;
  const shown = drag?.order ?? settled;
  const movable = configurable && chosen.length > 1;
  const kpiGroup = kpi?.scope.kind === "project";

  useLayoutEffect(() => setDropped(null), [orderKey]);

  const setDrag = (next: TileDrag | null) => {
    dragRef.current = next;
    setDragState(next);
  };
  const tileOf = (id: UniqueIdentifier | undefined) =>
    chosen.find((tile) => tile === id) ?? null;
  const arrange = (next: SummaryTile[], tile: SummaryTile) => {
    setDropped({ order: next, from: orderKey });
    onTilesChange?.(next);
    setAnnouncement(placeOf(tile, next));
  };
  const step = (tile: SummaryTile, by: MoveStep) => {
    const next = movedTo(settled, tile, settled.indexOf(tile) + by);
    if (sameOrder(next, settled)) return;
    arrange(next, tile);
  };
  const moveOf = (tile: SummaryTile): TileMove => ({
    label: `${t("summary.move")}: ${LABELS[tile]}`,
    hint: t("summary.move.hint"),
    onStep: (by) => step(tile, by),
  });

  const render = (
    tile: SummaryTile,
    { preview = false, move }: { preview?: boolean; move?: TileMove } = {},
  ): ReactNode => {
    switch (tile) {
      case "SPEND":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.SPEND}
            value={monetary((p, c) => (
              <RollingNumber value={formatCurrency(p.spend, c)} />
            ))}
            hint={changeOf("SPEND", (p, c) => formatCurrency(p.spend, c))}
          />
        );
      case "IMPRESSIONS":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.IMPRESSIONS}
            value={formatCount(figures.impressions)}
            hint={changeOf("IMPRESSIONS", (p) => formatCount(p.impressions))}
          />
        );
      case "REACH":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.REACH}
            value={formatCount(figures.reach)}
            hint={changeOf("REACH", (p) => formatCount(p.reach))}
          />
        );
      case "FREQUENCY":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.FREQUENCY}
            value={formatMultiple(figures.frequency)}
            hint={changeOf("FREQUENCY", (p) => formatMultiple(p.frequency))}
          />
        );
      case "CPM":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CPM}
            value={monetary((p, c) => <RollingNumber value={formatRatio(p.cpm, c)} />)}
            hint={changeOf("CPM", (p, c) => formatRatio(p.cpm, c))}
          />
        );
      case "CLICKS":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CLICKS}
            value={formatCount(figures.clicks)}
            hint={changeOf("CLICKS", (p) => formatCount(p.clicks))}
          />
        );
      case "CTR":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CTR}
            value={formatPercent(figures.ctr)}
            hint={changeOf("CTR", (p) => formatPercent(p.ctr))}
          />
        );
      case "CONVERSIONS":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CONVERSIONS}
            value={formatCount(figures.conversions)}
            hint={changeOf("CONVERSIONS", (p) => formatCount(p.conversions))}
          />
        );
      case "CPL":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CPL}
            value={monetary((p, c) => <RollingNumber value={formatRatio(p.cpa, c)} />)}
            hint={changeOf("CPL", (p, c) => formatRatio(p.cpa, c))}
          />
        );
      case "CR":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CR}
            value={formatPercent(figures.clicks ? (figures.conversions * 100) / figures.clicks : null)}
            hint={changeOf("CR", (p) => formatPercent(p.clicks ? (p.conversions * 100) / p.clicks : null))}
          />
        );
      case "RESULTS":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.RESULTS}
            value={formatCount(figures.results)}
            hint={changeOf("RESULTS", (p) => formatCount(p.results))}
          />
        );
      case "CPC":
        return (
          <MetricCard
            className="h-full"
            label={LABELS.CPC}
            value={monetary((p, c) => (
              <RollingNumber value={formatRatio(p.cpc, c)} />
            ))}
            hint={changeOf("CPC", (p, c) => formatRatio(p.cpc, c))}
          />
        );
      case "Q_LEADS":
      case "Q_RESULTS": {
        const card = crmCard(tile, (value) => formatCount(value), (value) => formatCount(value));
        return <MetricCard className="h-full" label={LABELS[tile]} value={card.value} hint={card.hint} />;
      }
      case "CPQL":
      case "CAC": {
        const card = crmCard(tile, (value, c) => formatRatio(value, c), (value, c) => formatRatio(value, c));
        return <MetricCard className="h-full" label={LABELS[tile]} value={card.value} hint={card.hint} />;
      }
      case "CLIENTS": {
        const card = crmCard(tile, (value) => formatCount(value), (value) => formatCount(value));
        return <MetricCard className="h-full" label={LABELS[tile]} value={card.value} hint={card.hint} />;
      }
      case "SALES": {
        const card = crmCard(tile, (value, c) => formatCurrency(value, c), (value, c) => formatCurrency(value, c));
        return <MetricCard className="h-full" label={LABELS[tile]} value={card.value} hint={card.hint} />;
      }
      case "ROAS": {
        const card = crmCard(tile, (value) => formatMultiple(value), (value) => formatMultiple(value));
        return <MetricCard className="h-full" label={LABELS[tile]} value={card.value} hint={card.hint} />;
      }
      case "KPI":
        return kpi ? (
          <KpiTile
            {...kpi}
            figures={figures}
            range={range}
            currency={currency}
            currencyFigures={currencyPerformances}
            preview={preview}
            move={move}
          />
        ) : null;
    }
  };

  const cell = (tile: SummaryTile) => {
    const group = tile === "KPI" && kpiGroup;
    const move = movable ? moveOf(tile) : undefined;
    return (
      <SummaryCell key={tile} tile={tile} movable={movable} group={group}>
        {group ? render(tile, { move }) : (
          <>
            {render(tile)}
            {move ? <MoveHandle {...move} /> : null}
          </>
        )}
      </SummaryCell>
    );
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        measuring={MEASURING}
        accessibility={{
          announcements: SILENT,
          screenReaderInstructions: { draggable: t("summary.move.hint") },
        }}
        onDragStart={({ active }) => {
          const tile = tileOf(active.id);
          if (tile) setDrag(dragStarted(settled, tile));
        }}
        onDragOver={({ over }) => {
          const current = dragRef.current;
          if (!current) return;
          const next = draggedOver(current, tileOf(over?.id));
          if (next !== current) setDrag(next);
        }}
        onDragEnd={() => {
          const done = dragRef.current;
          setDrag(null);
          if (done && !sameOrder(done.order, settled)) arrange(done.order, done.tile);
        }}
        onDragCancel={() => setDrag(null)}
      >
        <div
          role="group"
          aria-label={t("summary.title")}
          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        >
          {shown.map(cell)}
          {configurable && !configure ? (
            <AddTile
              label={t("summary.configure")}
              onClick={() => setConfiguring(true)}
            />
          ) : null}
        </div>
        {createPortal(
          <DragOverlay dropAnimation={DROP_ANIMATION}>
            {drag ? (
              <div
                className={cn(
                  "h-full cursor-grabbing",
                  drag.tile === "KPI" && kpiGroup && "grid grid-flow-col auto-cols-fr gap-2",
                )}
              >
                {render(drag.tile)}
              </div>
            ) : null}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>
      <p aria-live="polite" className="sr-only">{announcement}</p>

      <Dialog open={configurable && configuring} onOpenChange={setConfiguring}>
        <DialogContent className="w-[min(760px,calc(100vw-2rem))] max-w-none">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-6">
              <DialogTitle>{t("summary.title")}</DialogTitle>
              <span className="text-sm tabular-nums text-muted-foreground">
                {chosen.length}/{MAX_SUMMARY_TILES}
              </span>
            </div>
            <DialogDescription>
              {atLimit ? t("summary.limit") : t("summary.choose")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-5">
            {SUMMARY_SECTIONS.map((section) => {
              const inSection = section.tiles.filter((tile) => offered.includes(tile));
              if (inSection.length === 0) return null;
              return (
                <section key={section.key} aria-labelledby={`summary-section-${section.key}`} className="flex flex-col gap-2">
                  <div>
                    <h3 id={`summary-section-${section.key}`} className="text-sm font-semibold text-foreground">
                      {t(`summary.section.${section.key}`)}
                    </h3>
                    <p className="text-xs text-muted-foreground">{t(`summary.section.${section.key}.note`)}</p>
                  </div>
                  <div className="grid auto-rows-fr gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {inSection.map((tile) => {
                      const selected = chosen.includes(tile);
                      return (
                        <button
                          key={tile}
                          type="button"
                          aria-label={LABELS[tile]}
                          aria-pressed={selected}
                          data-selected={selected ? "true" : "false"}
                          disabled={!selected && atLimit}
                          onClick={() => onTilesChange?.(toggledTiles(tiles, tile, offered))}
                          className={cn(
                            "h-full rounded-xl border-2 p-1 text-left transition-colors",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            "disabled:cursor-not-allowed disabled:opacity-50",
                            selected ? "border-primary bg-primary/5" : "border-transparent hover:border-border",
                          )}
                        >
                          <div className="pointer-events-none h-full">
                            {render(tile, { preview: true })}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
