import { useLayoutEffect } from "react";
import { COLUMN_GROUPS, figureColumns, type ColumnGroup, type ExtraColumn, type FigureColumn } from "./figureColumns.js";
import {
  MIN_VISIBLE_COLUMNS,
  orderedColumnIds,
  useColumnWidths,
  visibleColumnIds,
  type MoveDirection,
} from "./columnWidths.js";

export interface ColumnSection<T extends { id: string; group: ColumnGroup | null }> {
  group: ColumnGroup | null;
  columns: T[];
}

export function layoutColumns<T extends { id: string; group: ColumnGroup | null }>(
  columns: readonly T[],
  savedOrder: unknown,
  visibleIds: readonly string[],
): ColumnSection<T>[] {
  return [null, ...COLUMN_GROUPS]
    .map((group) => {
      const own = columns.filter((column) => column.group === group);
      const ids = own.map((column) => column.id);
      const ordered = group === null ? ids : orderedColumnIds(savedOrder, ids);
      return {
        group,
        columns: ordered
          .filter((id) => visibleIds.includes(id))
          .map((id) => own.find((column) => column.id === id)!),
      };
    })
    .filter((section) => section.columns.length > 0);
}

export interface TableColumnsOptions {
  tableKey?: string;
  inheritFrom?: string;
  extraColumns?: readonly ExtraColumn[];
}

const NO_EXTRA_COLUMNS: readonly ExtraColumn[] = [];

export function useTableColumns({
  tableKey = "performance",
  inheritFrom,
  extraColumns = NO_EXTRA_COLUMNS,
}: TableColumnsOptions) {
  const inherit = useColumnWidths((state) => state.inherit);
  useLayoutEffect(() => {
    if (inheritFrom != null && inheritFrom !== tableKey) inherit(tableKey, inheritFrom);
  }, [inherit, tableKey, inheritFrom]);
  const savedColumns = useColumnWidths((state) => state.visibleColumns?.[tableKey]);
  const offeredColumns = useColumnWidths((state) => state.offeredColumns?.[tableKey]);
  const savedOrder = useColumnWidths((state) => state.columnOrder?.[tableKey]);
  const toggleColumn = useColumnWidths((state) => state.toggleColumn);
  const moveColumn = useColumnWidths((state) => state.moveColumn);

  const columns = figureColumns(extraColumns);
  const allIds = columns.map((column) => column.id);
  const extraIds = extraColumns.map((column) => column.id);
  const shownExtraIds = extraColumns.filter((column) => column.shown).map((column) => column.id);
  const visibleIds = visibleColumnIds(savedColumns, extraIds, shownExtraIds, offeredColumns);
  const sections = layoutColumns(columns, savedOrder, visibleIds);

  return {
    tableKey,
    columns,
    sections,
    shown: sections.flatMap((section) => section.columns),
    choices: layoutColumns(columns, savedOrder, allIds),
    isShown: (id: string) => visibleIds.includes(id),
    isLastShown: (id: string) => visibleIds.length <= MIN_VISIBLE_COLUMNS && visibleIds.includes(id),
    toggle: (id: string) => toggleColumn(tableKey, id, extraIds, shownExtraIds),
    move: (column: FigureColumn, direction: MoveDirection) =>
      moveColumn(
        tableKey,
        column.id,
        direction,
        visibleIds,
        allIds,
        columns.filter((candidate) => candidate.group === column.group).map((candidate) => candidate.id),
      ),
  };
}

export type TableColumns = ReturnType<typeof useTableColumns>;
