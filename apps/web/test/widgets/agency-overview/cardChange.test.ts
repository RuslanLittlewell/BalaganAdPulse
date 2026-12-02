import { EMPTY_PERFORMANCE, type Performance } from "@/entities/campaign/index.js";
import { SUMMARY_SECTIONS, SUMMARY_TILES } from "@/entities/summary-tiles/index.js";
import { changeOf, tileChange, valueOf, type CrmTotals } from "@/widgets/agency-overview/cardChange.js";

const figures = (over: Partial<Performance>): Performance => ({ ...EMPTY_PERFORMANCE, ...over });

describe("the change of a card", () => {
  it("is green when a higher figure is better and it rose", () => {
    expect(changeOf(120, 100, 1)).toEqual({ up: true, percent: 20, tone: "better", lowData: false });
  });

  it("is red when a higher figure is better and it fell", () => {
    expect(changeOf(71, 82, 1)).toEqual({ up: false, percent: 13, tone: "worse", lowData: false });
  });

  it("is red when a cost rose and green when it fell", () => {
    expect(changeOf(57.65, 44.51, -1)?.tone).toBe("worse");
    expect(changeOf(40, 44.51, -1)?.tone).toBe("better");
  });

  it("is grey for a figure with no better side, for no change and for an earlier zero", () => {
    expect(changeOf(4093, 3650, 0)?.tone).toBe("neutral");
    expect(changeOf(100, 100, 1)?.tone).toBe("neutral");
    expect(changeOf(5, 0, 1)).toBeNull();
    expect(changeOf(null, 5, 1)).toBeNull();
  });

  it("keeps its colour but is marked as uncertain when either period holds fewer than 30 events", () => {
    expect(changeOf(8, 7, 1, { current: 8, previous: 7 })).toMatchObject({ tone: "better", lowData: true });
    expect(changeOf(1, 4, 1, { current: 1, previous: 4 })).toMatchObject({ tone: "worse", lowData: true });
    expect(changeOf(40, 30, 1, { current: 40, previous: 30 })).toMatchObject({ tone: "better", lowData: false });
    expect(changeOf(40, 29, 1, { current: 40, previous: 29 })?.lowData).toBe(true);
  });
});

describe("the change of a tile from two periods", () => {
  const now = figures({ spend: 4093, impressions: 71905, reach: 51938, clicks: 2193, conversions: 71, cpa: 57.65, cpm: 56.92, cpc: 1.87, ctr: 3.05 });
  const before = figures({ spend: 3650, impressions: 73300, reach: 55020, clicks: 2126, conversions: 82, cpa: 44.51, cpm: 49.8, cpc: 1.72, ctr: 2.9 });

  it("takes leads and their cost from the leads of both periods", () => {
    expect(tileChange("CONVERSIONS", now, before)).toMatchObject({ up: false, percent: 13, tone: "worse", lowData: false });
    expect(tileChange("CPL", now, before)).toMatchObject({ up: true, percent: 30, tone: "worse" });
  });

  it("computes the click to lead rate from clicks and leads", () => {
    expect(tileChange("CR", now, before)).toMatchObject({ up: false, percent: 16, tone: "worse" });
  });

  it("colours spend, impressions, reach, clicks and frequency too", () => {
    expect(tileChange("SPEND", now, before)).toMatchObject({ up: true, tone: "worse" });
    expect(tileChange("IMPRESSIONS", now, before)).toMatchObject({ up: false, tone: "worse" });
    expect(tileChange("REACH", now, before)).toMatchObject({ up: false, tone: "worse" });
    expect(tileChange("CLICKS", now, before)).toMatchObject({ up: true, tone: "better" });
  });

  it("has no change for KPI", () => {
    expect(tileChange("KPI", now, before)).toBeNull();
  });
});

describe("the sections of the card catalogue", () => {
  it("places every card in exactly one section", () => {
    const placed = SUMMARY_SECTIONS.flatMap((section) => [...section.tiles]);
    expect([...placed].sort()).toEqual([...SUMMARY_TILES].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("follows the funnel and keeps KPI last", () => {
    expect(SUMMARY_SECTIONS.map((section) => section.key)).toEqual(["reach", "clicks", "leads", "quality", "sales", "kpi"]);
  });
});

describe("the CRM cards", () => {
  const crm = (over: Partial<CrmTotals>): CrmTotals => ({ qLeads: 32, clients: 8, sales: 12400, hasSuccessColumn: true, ...over });
  const now = { ...figures({ spend: 4093, conversions: 71, results: 71 }), crm: crm({}) };
  const before = { ...figures({ spend: 3650, conversions: 82, results: 82 }), crm: crm({ qLeads: 41, clients: 7, sales: 10900 }) };

  it("takes Q leads from the CRM and prices them against the spend", () => {
    expect(valueOf("Q_LEADS", now)).toBe(32);
    expect(valueOf("CPQL", now)).toBeCloseTo(127.91, 2);
    expect(tileChange("Q_LEADS", now, before)).toMatchObject({ up: false, percent: 22, tone: "worse", lowData: false });
    expect(tileChange("CPQL", now, before)).toMatchObject({ up: true, tone: "worse" });
  });

  it("shows Q results only where results are leads", () => {
    expect(valueOf("Q_RESULTS", now)).toBe(32);
    expect(valueOf("Q_RESULTS", { ...now, results: 74 })).toBeNull();
    expect(valueOf("Q_RESULTS", figures({ results: 0 }))).toBeNull();
  });

  it("counts clients, sales, CAC and ROAS from the successful column", () => {
    expect(valueOf("CLIENTS", now)).toBe(8);
    expect(valueOf("SALES", now)).toBe(12400);
    expect(valueOf("CAC", now)).toBeCloseTo(511.63, 2);
    expect(valueOf("ROAS", now)).toBeCloseTo(3.03, 2);
  });

  it("shows nothing for sales without a successful column and no cost for a zero divisor", () => {
    const unset = { ...now, crm: crm({ hasSuccessColumn: false }) };
    for (const tile of ["CLIENTS", "CAC", "SALES", "ROAS"] as const) expect(valueOf(tile, unset)).toBeNull();
    expect(valueOf("CAC", { ...now, crm: crm({ clients: 0 }) })).toBeNull();
    expect(valueOf("ROAS", { ...figures({ spend: 0 }), crm: crm({}) })).toBeNull();
  });

  it("dims a change that rests on fewer than 30 events", () => {
    expect(tileChange("CLIENTS", now, before)).toMatchObject({ up: true, tone: "better", lowData: true });
    expect(tileChange("Q_LEADS", now, before)?.lowData).toBe(false);
  });
});
