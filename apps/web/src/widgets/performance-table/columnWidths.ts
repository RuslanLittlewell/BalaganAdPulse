import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BUILT_IN_COLUMN_IDS } from "./figureColumns.js";

export const MIN_NAME_WIDTH = 80;
export const DEFAULT_NAME_WIDTH = 280;
export const MIN_COLUMN_WIDTH = 72;
export const DEFAULT_COLUMN_WIDTH = 128;
export const ALL_COLUMN_IDS = ["name", ...BUILT_IN_COLUMN_IDS];
const COLUMNS_BEFORE_OFFERED = [
  "name", "spend", "impressions", "reach", "clicks", "conversions", "results",
  "ctr", "cpc", "cpm", "cpa", "costPerResult", "roas", "frequency",
];
export const MIN_VISIBLE_COLUMNS = 2;

export function isRequiredColumn(columnId: string): boolean {
  return columnId === "name";
}

export function visibleColumnIds(
  saved: unknown,
  extraIds: readonly string[] = [],
  shownExtraIds: readonly string[] = [],
  offered?: unknown,
): string[] {
  if (!Array.isArray(saved)) return [...ALL_COLUMN_IDS, ...shownExtraIds.filter((id) => extraIds.includes(id))];
  const seen: readonly unknown[] = Array.isArray(offered) ? offered : [...COLUMNS_BEFORE_OFFERED, ...saved];
  const shownByDefault = [...ALL_COLUMN_IDS, ...shownExtraIds];
  const fresh = (id: string) => shownByDefault.includes(id) && !seen.includes(id);
  const valid = [...ALL_COLUMN_IDS, ...extraIds]
    .filter((id) => saved.includes(id) || isRequiredColumn(id) || fresh(id));
  return valid.length >= MIN_VISIBLE_COLUMNS ? valid : ALL_COLUMN_IDS;
}

export function orderedColumnIds(saved: unknown, ids: readonly string[]): string[] {
  const order = Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  return [
    ...order.filter((id) => ids.includes(id)),
    ...ids.filter((id) => !order.includes(id)),
  ];
}

export function columnWidth(saved: unknown): number {
  return typeof saved === "number" && Number.isFinite(saved)
    ? Math.max(MIN_COLUMN_WIDTH, saved)
    : DEFAULT_COLUMN_WIDTH;
}

export type MoveDirection = "left" | "right";

function copyOf<T>(value: T): T {
  if (Array.isArray(value)) return [...value] as T;
  if (value !== null && typeof value === "object") return { ...value };
  return value;
}

interface ColumnWidthsState {
  nameWidths: Record<string, number>;
  columnWidths: Record<string, Record<string, number>>;
  columnOrder: Record<string, string[]>;
  visibleColumns: Record<string, string[]>;
  offeredColumns: Record<string, string[]>;
  toggleColumn: (
    tableKey: string,
    columnId: string,
    extraIds?: readonly string[],
    shownExtraIds?: readonly string[],
  ) => void;
  setNameWidth: (tableKey: string, width: number) => void;
  setColumnWidth: (tableKey: string, columnId: string, width: number) => void;
  inherit: (tableKey: string, fromKey: string) => void;
  moveColumn: (
    tableKey: string,
    columnId: string,
    direction: MoveDirection,
    visibleIds: readonly string[],
    allIds: readonly string[],
    groupIds: readonly string[],
  ) => void;
}

export const useColumnWidths = create<ColumnWidthsState>()(
  persist(
    (set) => ({
      nameWidths: {},
      columnWidths: {},
      columnOrder: {},
      visibleColumns: {},
      offeredColumns: {},
      toggleColumn: (tableKey, columnId, extraIds = [], shownExtraIds = []) => {
        const known = ALL_COLUMN_IDS.includes(columnId) || extraIds.includes(columnId);
        if (!known || isRequiredColumn(columnId)) return;
        set((state) => {
          const current = visibleColumnIds(
            state.visibleColumns?.[tableKey], extraIds, shownExtraIds, state.offeredColumns?.[tableKey],
          );
          if (current.includes(columnId) && current.length <= MIN_VISIBLE_COLUMNS) return state;
          const next = current.includes(columnId)
            ? current.filter((id) => id !== columnId)
            : [...current, columnId];
          return {
            visibleColumns: { ...state.visibleColumns, [tableKey]: next },
            offeredColumns: { ...state.offeredColumns, [tableKey]: [...ALL_COLUMN_IDS, ...extraIds] },
          };
        });
      },
      setNameWidth: (tableKey, width) => {
        if (!Number.isFinite(width)) return;
        set((state) => ({
          nameWidths: { ...state.nameWidths, [tableKey]: Math.max(MIN_NAME_WIDTH, width) },
        }));
      },
      setColumnWidth: (tableKey, columnId, width) => {
        if (!Number.isFinite(width)) return;
        set((state) => ({
          columnWidths: {
            ...state.columnWidths,
            [tableKey]: { ...state.columnWidths?.[tableKey], [columnId]: Math.max(MIN_COLUMN_WIDTH, width) },
          },
        }));
      },
      inherit: (tableKey, fromKey) => {
        set((state) => {
          const layouts = ["nameWidths", "columnWidths", "columnOrder", "visibleColumns", "offeredColumns"] as const;
          if (layouts.some((layout) => state[layout]?.[tableKey] !== undefined)) return state;
          const copied = layouts.filter((layout) => state[layout]?.[fromKey] !== undefined);
          if (copied.length === 0) return state;
          return Object.fromEntries(copied.map((layout) => [
            layout,
            { ...state[layout], [tableKey]: copyOf(state[layout][fromKey]) },
          ])) as Partial<ColumnWidthsState>;
        });
      },
      moveColumn: (tableKey, columnId, direction, visibleIds, allIds, groupIds) => {
        set((state) => {
          const order = orderedColumnIds(state.columnOrder?.[tableKey], allIds);
          const shown = order.filter((id) => visibleIds.includes(id) && groupIds.includes(id));
          const at = shown.indexOf(columnId);
          const neighbour = shown[direction === "left" ? at - 1 : at + 1];
          if (at < 0 || neighbour == null) return state;
          const next = order.map((id) => (id === columnId ? neighbour : id === neighbour ? columnId : id));
          return { columnOrder: { ...state.columnOrder, [tableKey]: next } };
        });
      },
    }),
    {
      name: "adpulse-performance-column-widths",
      version: 1,
      partialize: (state) => ({
        nameWidths: state.nameWidths,
        columnWidths: state.columnWidths,
        columnOrder: state.columnOrder,
        visibleColumns: state.visibleColumns,
        offeredColumns: state.offeredColumns,
      }),
    },
  ),
);
