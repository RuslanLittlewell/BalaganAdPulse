import { layoutColumns } from "@/widgets/performance-table/columnLayout.js";
import { figureColumns } from "@/widgets/performance-table/figureColumns.js";
import { crmColumns } from "@/widgets/performance-table/crmColumns.js";
import { crmStageColumns } from "@/widgets/performance-table/crmStageColumns.js";
import { ALL_COLUMN_IDS } from "@/widgets/performance-table/columnWidths.js";

const KPI = { id: "kpi", label: "Выполнение KPI", shown: true };
const columns = figureColumns([KPI, ...crmColumns(), ...crmStageColumns(["QUALIFIED"])]);
const everyId = columns.map((column) => column.id);

const idsOf = (sections: ReturnType<typeof layoutColumns>) =>
  sections.map((section) => [section.group, section.columns.map((column) => column.id)]);

describe("the columns of a performance table, grouped", () => {
  it("stand alone first, then reach, clicks, leads, quality and sales", () => {
    expect(idsOf(layoutColumns(columns, undefined, everyId))).toEqual([
      [null, ["kpi", "spend"]],
      ["reach", ["impressions", "reach", "frequency", "cpm"]],
      ["clicks", ["clicks", "ctr", "cpc"]],
      ["leads", ["conversions", "cpa", "cr", "results", "costPerResult"]],
      ["quality", ["qLeads", "cpql", "crm-QUALIFIED"]],
      ["sales", ["clients", "cac", "sales", "roas"]],
    ]);
  });

  it("make the 17 columns of the redesign by default", () => {
    const shown = everyId.filter((id) => !["kpi", "results", "costPerResult", "crm-QUALIFIED"].includes(id));

    expect(layoutColumns(columns, undefined, shown).flatMap((section) => section.columns)).toHaveLength(17);
  });

  it("span only the shown columns and leave out a group with none", () => {
    const shown = everyId.filter((id) => !["frequency", "clicks", "ctr", "cpc"].includes(id));

    const sections = idsOf(layoutColumns(columns, undefined, shown));

    expect(sections).toContainEqual(["reach", ["impressions", "reach", "cpm"]]);
    expect(sections.map(([group]) => group)).not.toContain("clicks");
  });

  it("keep a saved order inside each group", () => {
    const saved = ["cpa", "spend", "cpm", "impressions", "conversions"];

    const sections = idsOf(layoutColumns(columns, saved, everyId));

    expect(sections).toContainEqual(["reach", ["cpm", "impressions", "reach", "frequency"]]);
    expect(sections).toContainEqual(["leads", ["cpa", "conversions", "cr", "results", "costPerResult"]]);
  });

  it("keep the KPI before spend whatever order was saved", () => {
    expect(idsOf(layoutColumns(columns, ["spend", "kpi"], everyId))[0]).toEqual([null, ["kpi", "spend"]]);
  });

  it("no longer offer the pixel ROAS among the built-in columns", () => {
    expect(ALL_COLUMN_IDS).not.toContain("roas");
    expect(ALL_COLUMN_IDS).toContain("cr");
  });
});

describe("the click to lead rate", () => {
  const rate = figureColumns([]).find((column) => column.id === "cr")!;
  const performance = {
    spend: 2410, impressions: 41200, reach: 30100, clicks: 1302, conversions: 44, results: 44, revenue: 0,
    ctr: null, cpc: null, cpm: null, cpa: null, costPerResult: null, roas: null, frequency: null,
  };

  it("is leads per click", () => {
    expect(rate.cell({ performance }, "USD")).toBe("3,38%");
    expect(rate.sortValue({ performance })).toBeCloseTo(3.379, 3);
  });

  it("is a dash without clicks", () => {
    expect(rate.cell({ performance: { ...performance, clicks: 0 } }, "USD")).toBe("—");
  });
});
