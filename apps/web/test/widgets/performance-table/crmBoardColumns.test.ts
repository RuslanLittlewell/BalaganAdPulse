import { describe, expect, it } from "vitest";
import type { BoardCounts, LeadColumn } from "@/entities/lead/index.js";
import { visibleColumnIds } from "@/widgets/performance-table/columnWidths.js";
import { COLUMN_GROUPS } from "@/widgets/performance-table/figureColumns.js";
import { crmBoardColumns, crmBoardFigures } from "@/widgets/performance-table/crmStageColumns.js";

const stage = (id: LeadColumn["id"], name: string, position: number): LeadColumn => ({
  id, kind: "FIXED", name, position, color: "gray",
});
const custom = (id: string, name: string, position: number): LeadColumn => ({
  id, kind: "CUSTOM", name, position, color: "gray", success: false,
});

const gealan: LeadColumn[] = [
  stage("NEW", "Новый", 0),
  stage("QUALIFIED", "Квалифицированный", 1),
  stage("TARGET", "Opportunity", 2),
  stage("PROPOSAL", "Quote Sent", 3),
  custom("won", "Closed Won", 0),
  custom("lost", "Closed Lost", 1),
];

const zero: BoardCounts = { NEW: 0, QUALIFIED: 0, TARGET: 0, PROPOSAL: 0, columns: {} };
const counts = (columns: ReturnType<typeof crmBoardColumns>) => columns.filter(({ id }) => !id.startsWith("crm-cost-"));
const costs = (columns: ReturnType<typeof crmBoardColumns>) => columns.filter(({ id }) => id.startsWith("crm-cost-"));

describe("table columns built from a board's columns", () => {
  it("offer a count and a cost for every board column, under the board's names and order", () => {
    const columns = crmBoardColumns(gealan);

    expect(counts(columns).map(({ label }) => label)).toEqual([
      "Новый", "Квалифицированный", "Opportunity", "Quote Sent", "Closed Won", "Closed Lost",
    ]);
    expect(costs(columns).map(({ label }) => label)).toEqual([
      "Цена: Новый", "Цена: Квалифицированный", "Цена: Opportunity", "Цена: Quote Sent", "Цена: Closed Won", "Цена: Closed Lost",
    ]);
  });

  it("keep the ids of the fixed stages that saved layouts already use", () => {
    expect(counts(crmBoardColumns(gealan)).slice(1, 4).map(({ id }) => id)).toEqual(["crm-QUALIFIED", "crm-TARGET", "crm-PROPOSAL"]);
  });

  it("give custom columns and costs ids of their own", () => {
    const ids = crmBoardColumns(gealan).map(({ id }) => id);

    expect(ids).toContain("crm-column-won");
    expect(ids).toContain("crm-cost-TARGET");
    expect(ids).toContain("crm-cost-column-won");
  });

  it("put every column in the stages group and start them hidden", () => {
    const columns = crmBoardColumns(gealan);

    expect(columns.every(({ group }) => group === "stages")).toBe(true);
    expect(columns.some(({ shown }) => shown)).toBe(false);
  });

  it("fall back to the four fixed stages under the default names while the board is unknown", () => {
    expect(counts(crmBoardColumns(undefined)).map(({ id }) => id)).toEqual(["crm-NEW", "crm-QUALIFIED", "crm-TARGET", "crm-PROPOSAL"]);
    expect(costs(crmBoardColumns(undefined))).toHaveLength(4);
  });

  it("write a cost as a price in the table's currency", () => {
    const cost = crmBoardColumns(gealan).find(({ id }) => id === "crm-cost-TARGET")!;

    expect(cost.format!(100, "USD")).toMatch(/100/);
  });
});

describe("the stages group", () => {
  it("follows the sales group", () => {
    expect(COLUMN_GROUPS.indexOf("stages")).toBe(COLUMN_GROUPS.indexOf("sales") + 1);
  });
});

describe("a row's counts and costs per board column", () => {
  it("read a fixed stage from its count and a custom column from the columns map", () => {
    const figures = crmBoardFigures([{ ...zero, TARGET: 2, columns: { won: 3 } }], gealan, 300);

    expect(figures["crm-TARGET"]).toBe(2);
    expect(figures["crm-column-won"]).toBe(3);
    expect(figures["crm-column-lost"]).toBe(0);
  });

  it("divide the spend by the count for a cost", () => {
    const figures = crmBoardFigures([{ ...zero, TARGET: 3, columns: { won: 2 } }], gealan, 300);

    expect(figures["crm-cost-TARGET"]).toBe(100);
    expect(figures["crm-cost-column-won"]).toBe(150);
  });

  it("have no cost for a column without leads or a row without spend", () => {
    const figures = crmBoardFigures([{ ...zero, TARGET: 3 }], gealan, 300);

    expect(figures["crm-cost-PROPOSAL"]).toBeNull();
    expect(figures["crm-cost-column-lost"]).toBeNull();
    expect(crmBoardFigures([{ ...zero, TARGET: 3 }], gealan, 0)["crm-cost-TARGET"]).toBeNull();
  });

  it("divide the total spend by the summed counts for the total row", () => {
    const rows: BoardCounts[] = [{ ...zero, columns: { won: 3 } }, { ...zero, columns: { won: 1 } }];

    const figures = crmBoardFigures(rows, gealan, 400);

    expect(figures["crm-column-won"]).toBe(4);
    expect(figures["crm-cost-column-won"]).toBe(100);
  });

  it("are zero counts and no costs for a row with no counts", () => {
    const figures = crmBoardFigures([undefined], gealan, 300);

    expect(figures["crm-column-won"]).toBe(0);
    expect(figures["crm-cost-column-won"]).toBeNull();
  });

  it("cover only the fixed stages while the board is unknown", () => {
    const figures = crmBoardFigures([{ ...zero, PROPOSAL: 5, columns: { won: 9 } }], undefined, 500);

    expect(Object.keys(figures).sort()).toEqual([
      "crm-NEW", "crm-PROPOSAL", "crm-QUALIFIED", "crm-TARGET",
      "crm-cost-NEW", "crm-cost-PROPOSAL", "crm-cost-QUALIFIED", "crm-cost-TARGET",
    ]);
    expect(figures["crm-cost-PROPOSAL"]).toBe(100);
  });
});

describe("a saved layout against a board's columns", () => {
  it("drops the count and the cost of a column the board no longer has and keeps the rest", () => {
    const extra = crmBoardColumns(gealan.filter(({ id }) => id !== "lost")).map(({ id }) => id);

    const visible = visibleColumnIds(
      ["spend", "crm-column-won", "crm-cost-column-won", "crm-column-lost", "crm-cost-column-lost"],
      extra,
    );

    expect(visible).toEqual(expect.arrayContaining(["crm-column-won", "crm-cost-column-won"]));
    expect(visible).not.toContain("crm-column-lost");
    expect(visible).not.toContain("crm-cost-column-lost");
  });
});
