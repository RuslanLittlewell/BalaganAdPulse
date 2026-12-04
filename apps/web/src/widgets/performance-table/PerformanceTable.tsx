import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRightIcon, TriangleIcon } from "lucide-react";
import {
  SortButton,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/index.js";
import { cn } from "@/shared/lib/utils.js";
import {
  ariaSortOf,
  sortRows,
  useSortState,
  type Currency,
  type SortValue,
  type TableSort,
} from "@/shared/lib/index.js";
import type { Performance, PerformanceTone } from "@/entities/campaign/index.js";
import { t } from "@/shared/config/index.js";
import {
  DEFAULT_NAME_WIDTH,
  MIN_COLUMN_WIDTH,
  MIN_NAME_WIDTH,
  columnWidth,
  useColumnWidths,
  type MoveDirection,
} from "./columnWidths.js";
import { useTableColumns, type ColumnSection, type TableColumnsOptions } from "./columnLayout.js";
import type { ExtraFigures, FigureColumn, RowFigures } from "./figureColumns.js";

export interface PerformanceRow {
  id: string;
  name: string;
  note?: string;
  badge?: ReactNode;
  tone?: PerformanceTone;
  performance: Performance;
  currency?: Currency;
  children?: PerformanceRow[];
  expandable?: boolean;
  extra?: ExtraFigures;
  mixedResults?: boolean;
}

export interface PerformanceTableProps extends TableColumnsOptions {
  heading: string;
  rows: PerformanceRow[];
  totals?: Performance;
  totalsExtra?: ExtraFigures;
  totalsMixedResults?: boolean;
  totalsNote?: string;
  currency?: Currency;
  onOpen?: (id: string) => void;
  onExpandedChange?: (ids: ReadonlySet<string>) => void;
  empty?: string;
  visibleRows?: number;
  highlightedId?: string;
}

const NAME_COLUMN = "name";

type Section = ColumnSection<FigureColumn>;

const figuresOf = (row: PerformanceRow): RowFigures => ({
  performance: row.performance,
  extra: row.extra ?? {},
  mixedResults: row.mixedResults,
});

function sortTree(rows: PerformanceRow[], sort: TableSort | null, columns: readonly FigureColumn[]): PerformanceRow[] {
  if (sort === null) return rows;
  const column = columns.find((candidate) => candidate.id === sort.key);
  const value = (row: PerformanceRow): SortValue =>
    sort.key === NAME_COLUMN ? row.name : column ? column.sortValue(figuresOf(row)) : null;
  return sortRows(rows, value, sort.direction).map((row) =>
    row.children == null ? row : { ...row, children: sortTree(row.children, sort, columns) },
  );
}

interface ShownRow {
  key: string;
  row: PerformanceRow;
  depth: number;
}

function shownRows(rows: readonly PerformanceRow[], expanded: ReadonlySet<string>, parent = "", depth = 0): ShownRow[] {
  return rows.flatMap((row) => {
    const key = `${parent}/${row.id}`;
    return [
      { key, row, depth },
      ...(expanded.has(row.id) ? shownRows(row.children ?? [], expanded, key, depth + 1) : []),
    ];
  });
}

function useScrollCap(total: number, limit: number | undefined) {
  const scroller = useRef<HTMLDivElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);
  const capped = limit != null && total > limit;

  useLayoutEffect(() => {
    const element = scroller.current;
    const table = element?.querySelector("table");
    if (!capped || limit == null || !element || !table) {
      setMaxHeight(undefined);
      return;
    }
    const measure = () => {
      const last = element.querySelectorAll("tbody tr")[limit - 1];
      if (!last) return;
      const bottom = last.getBoundingClientRect().bottom - table.getBoundingClientRect().top;
      const foot = element.querySelector("tfoot")?.getBoundingClientRect().height ?? 0;
      setMaxHeight(bottom + foot + element.offsetHeight - element.clientHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, [capped, limit]);

  const reveal = useCallback((index: number) => {
    const element = scroller.current;
    const row = element?.querySelectorAll<HTMLElement>("tbody tr")[index];
    if (!capped || !element || !row) return;
    const head = element.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const foot = element.querySelector("tfoot")?.getBoundingClientRect().height ?? 0;
    const top = row.getBoundingClientRect().top - element.getBoundingClientRect().top;
    const height = row.getBoundingClientRect().height;
    if (top >= head && top + height <= element.clientHeight - foot) return;
    element.scrollTop += top - (head + element.clientHeight - foot - height) / 2;
  }, [capped]);

  return { scroller, maxHeight, reveal };
}

const RESERVED_COLUMN_WIDTH = 40;

const DIVIDER = "border-l border-border";

const startsSection = (sections: readonly Section[], column: FigureColumn) =>
  sections.some((section) => section.columns[0] === column);

function Figures({
  sections,
  figures,
  currency,
}: {
  sections: readonly Section[];
  figures: RowFigures;
  currency: Currency;
}) {
  return (
    <>
      {sections.flatMap((section) => section.columns.map((column, index) => (
        <TableCell
          key={column.id}
          className={cn("overflow-hidden pr-8 text-right tabular-nums whitespace-nowrap", index === 0 && DIVIDER)}
        >
          {column.cell(figures, currency)}
        </TableCell>
      )))}
    </>
  );
}

function ColumnResizer({
  label,
  width,
  min,
  onResize,
}: {
  label: string;
  width: number;
  min: number;
  onResize: (width: number) => void;
}) {
  const resize = useRef<{ x: number; width: number } | null>(null);
  return (
    <span
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuenow={width}
      className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none select-none border-r-2 border-transparent hover:border-primary focus-visible:border-primary focus-visible:outline-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        resize.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        if (resize.current == null) return;
        onResize(resize.current.width + event.clientX - resize.current.x);
      }}
      onPointerUp={(event) => {
        resize.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      onPointerCancel={() => {
        resize.current = null;
      }}
      onLostPointerCapture={() => {
        resize.current = null;
      }}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
        event.preventDefault();
        onResize(
          event.key === "Home"
            ? min
            : width + (event.key === "ArrowLeft" ? -10 : 10),
        );
      }}
    />
  );
}

function MoveButton({
  label,
  direction,
  onMove,
}: {
  label: string;
  direction: MoveDirection;
  onMove: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${t(direction === "left" ? "table.moveLeft" : "table.moveRight")} «${label}»`}
      className={cn(
        "absolute top-1/2 grid size-3 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring group-hover/column:opacity-100",
        direction === "left" ? "left-0.5" : "right-2",
      )}
      onClick={onMove}
    >
      <TriangleIcon
        aria-hidden
        className={cn(
          "size-2 fill-current",
          direction === "left" ? "-rotate-90" : "rotate-90",
        )}
      />
    </button>
  );
}

const STRIPE: Record<PerformanceTone, string> = {
  idle: "bg-muted-foreground/40",
  danger: "bg-red-500",
  stable: "bg-amber-400",
  profitable: "bg-emerald-500",
};

function Name({
  row,
  depth,
  expandable,
  expanded,
  onActivate,
}: {
  row: PerformanceRow;
  depth: number;
  expandable: boolean;
  expanded?: boolean;
  onActivate?: () => void;
}) {
  const body = (
    <>
      {row.tone != null && (
        <span aria-hidden className={cn("w-[3px] shrink-0 self-stretch rounded-full", STRIPE[row.tone])} />
      )}
      {expandable && (
        <ChevronRightIcon
          aria-hidden
          className={cn(
            "size-3 shrink-0 transition-transform",
            expanded === true && "rotate-90",
          )}
        />
      )}
      <span className="min-w-0 flex-1">
        <span
          title={row.name}
          className="block truncate font-medium text-foreground"
        >
          {row.name}
        </span>
        {row.note != null && (
          <span
            title={row.note}
            className="block truncate text-xs text-muted-foreground"
          >
            {row.note}
          </span>
        )}
      </span>
      {row.badge != null && (
        <span className="max-w-[35%] overflow-hidden">{row.badge}</span>
      )}
      {row.tone != null && <span className="sr-only">{t(`tone.${row.tone}`)}</span>}
    </>
  );

  return (
    <TableHead
      scope="row"
      className="sticky left-0 z-10 overflow-hidden table-sticky font-normal shadow-[inset_0_1px_0_var(--border)] group-[:hover:not([data-highlighted=true])]:table-sticky-hover group-data-[highlighted=true]:table-sticky-highlighted"
      style={{
        paddingLeft: depth === 0 ? undefined : `${depth * 1.5 + 0.75}rem`,
      }}
    >
      {onActivate == null ? (
        <span className="flex items-center gap-2 py-1" data-tone={row.tone}>{body}</span>
      ) : (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onActivate();
          }}
          aria-expanded={expandable ? expanded === true : undefined}
          data-tone={row.tone}
          className="flex w-full items-center gap-2 rounded py-1 text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          {body}
        </button>
      )}
    </TableHead>
  );
}

export function PerformanceTable({
  tableKey,
  inheritFrom,
  extraColumns,
  heading,
  rows,
  totals,
  totalsExtra,
  totalsMixedResults,
  totalsNote,
  currency = "RUB",
  onOpen,
  onExpandedChange,
  empty,
  visibleRows,
  highlightedId,
}: PerformanceTableProps) {
  const layout = useTableColumns({ tableKey, inheritFrom, extraColumns });
  const { sections, columns } = layout;
  const key = layout.tableKey;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const sorting = useSortState();
  const shown = shownRows(sortTree(rows, sorting.sort, columns), expanded);
  const scrollCap = useScrollCap(shown.length, visibleRows);
  const highlightedIndex = highlightedId == null ? -1 : shown.findIndex(({ row }) => row.id === highlightedId);
  const { reveal } = scrollCap;
  useEffect(() => {
    if (highlightedIndex >= 0) reveal(highlightedIndex);
  }, [highlightedIndex, reveal]);
  const savedWidth = useColumnWidths((state) => state.nameWidths?.[key]);
  const nameWidth =
    typeof savedWidth === "number" && Number.isFinite(savedWidth)
      ? Math.max(MIN_NAME_WIDTH, savedWidth)
      : DEFAULT_NAME_WIDTH;
  const saveNameWidth = useColumnWidths((state) => state.setNameWidth);
  const savedWidths = useColumnWidths((state) => state.columnWidths?.[key]);
  const setColumnWidth = useColumnWidths((state) => state.setColumnWidth);
  const widthOf = (id: string) => columnWidth(savedWidths?.[id]);
  const figures = layout.shown;

  const toggle = (id: string) => {
    const next = new Set(expanded);
    if (!next.delete(id)) next.add(id);
    setExpanded(next);
    onExpandedChange?.(next);
  };

  if (rows.length === 0 && empty != null) {
    return (
      <div className="rounded-lg border border-border p-6 text-center text-sm text-muted-foreground flex items-center justify-center">
        {empty}
      </div>
    );
  }

  const columnHead = (column: FigureColumn, section: Section, index: number, spanned: boolean) => (
    <TableHead
      key={column.id}
      scope="col"
      rowSpan={spanned ? 2 : undefined}
      aria-label={column.label}
      aria-sort={ariaSortOf(sorting.directionOf(column.id))}
      className={cn(
        "group/column relative pl-2 pr-5 py-2 text-right text-xs font-normal text-muted-foreground whitespace-nowrap",
        spanned && "align-bottom",
        startsSection(sections, column) && DIVIDER,
      )}
    >
      <SortButton
        label={column.label}
        direction={sorting.directionOf(column.id)}
        align="end"
        onSort={() => sorting.toggle(column.id)}
      />
      {section.group !== null && index > 0 && (
        <MoveButton label={column.label} direction="left" onMove={() => layout.move(column, "left")} />
      )}
      {section.group !== null && index < section.columns.length - 1 && (
        <MoveButton label={column.label} direction="right" onMove={() => layout.move(column, "right")} />
      )}
      <ColumnResizer
        label={`${t("table.resizeColumn")} «${column.label}»`}
        width={widthOf(column.id)}
        min={MIN_COLUMN_WIDTH}
        onResize={(width) => setColumnWidth(key, column.id, width)}
      />
    </TableHead>
  );

  const renderRow = ({ key: rowKey, row, depth }: ShownRow): ReactNode => {
    const expandable = row.expandable ?? row.children != null;
    const activate = expandable
      ? () => toggle(row.id)
      : onOpen != null
        ? () => onOpen(row.id)
        : undefined;

    const highlighted = highlightedId != null && row.id === highlightedId;

    return (
      <TableRow
        key={rowKey}
        data-highlighted={highlighted ? "true" : undefined}
        onClick={activate}
        className={cn(
          "group cursor-pointer",
          highlighted && "bg-primary/15 outline-1 -outline-offset-1 outline-primary/60 hover:bg-primary/15",
        )}
      >
        <Name
          row={row}
          depth={depth}
          expandable={expandable}
          expanded={expandable ? expanded.has(row.id) : undefined}
          onActivate={activate}
        />
        <Figures sections={sections} figures={figuresOf(row)} currency={row.currency ?? currency} />
        <TableCell aria-hidden className="text-muted-foreground">
          {!expandable && onOpen != null ? <ChevronRightIcon className="size-3.5" /> : null}
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div
      ref={scrollCap.scroller}
      className="min-h-0 overflow-auto rounded-lg border border-border"
      style={{ maxHeight: scrollCap.maxHeight }}
    >
      <table
        data-slot="table"
        className="w-full table-fixed caption-bottom text-sm"
        style={{
          width:
            nameWidth +
            figures.reduce((sum, column) => sum + widthOf(column.id), 0) +
            RESERVED_COLUMN_WIDTH,
          minWidth: "100%",
        }}
      >
        <colgroup>
          <col style={{ width: nameWidth }} />
          {figures.map((column) => (
            <col key={column.id} style={{ width: widthOf(column.id) }} />
          ))}
          <col />
        </colgroup>
        <TableHeader className="sticky top-0 z-20 [&_th]:table-sticky [&_tr]:border-border">
          <TableRow className="border-b-0 hover:bg-transparent">
            <TableHead
              scope="col"
              rowSpan={2}
              aria-label={heading}
              aria-sort={ariaSortOf(sorting.directionOf(NAME_COLUMN))}
              className="sticky left-0 z-10 py-2 pr-2 align-bottom text-xs font-normal text-muted-foreground"
            >
              <SortButton
                label={heading}
                direction={sorting.directionOf(NAME_COLUMN)}
                onSort={() => sorting.toggle(NAME_COLUMN)}
              />
              <ColumnResizer
                label={t("table.resizeName")}
                width={nameWidth}
                min={MIN_NAME_WIDTH}
                onResize={(width) => saveNameWidth(key, width)}
              />
            </TableHead>
            {sections.flatMap((section) =>
              section.group === null
                ? section.columns.map((column, index) => columnHead(column, section, index, true))
                : [
                    <TableHead
                      key={`group-${section.group}`}
                      scope="colgroup"
                      colSpan={section.columns.length}
                      className={cn("py-1 text-center align-middle text-xs font-semibold", DIVIDER)}
                    >
                      <span className="block truncate">{t(`table.group.${section.group}`)}</span>
                    </TableHead>,
                  ],
            )}
            <TableHead rowSpan={2} aria-hidden />
          </TableRow>
          <TableRow className="hover:bg-transparent">
            {sections.flatMap((section) =>
              section.group === null
                ? []
                : section.columns.map((column, index) => columnHead(column, section, index, false)),
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((entry) => renderRow(entry))}
        </TableBody>
        {totals != null && (
          <TableFooter className="sticky bottom-0 z-20 [&_th]:table-sticky [&_td]:table-sticky">
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead
                scope="row"
                className="sticky left-0 z-10 truncate py-2 font-semibold shadow-[inset_0_1px_0_var(--border)]"
              >
                {t("metric.total")}
                {totalsNote != null && (
                  <span className="text-xs font-normal text-muted-foreground">{` · ${totalsNote}`}</span>
                )}
              </TableHead>
              <Figures
                sections={sections}
                figures={{ performance: totals, extra: totalsExtra, mixedResults: totalsMixedResults }}
                currency={currency}
              />
              <TableCell aria-hidden />
            </TableRow>
          </TableFooter>
        )}
      </table>
    </div>
  );
}
