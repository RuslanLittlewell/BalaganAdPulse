import { campaignCrm, crmFigures, sumCrm } from "@/widgets/performance-table/crmColumns.js";

const sold = { qLeads: 21, clients: 6, sales: 9300, hasSuccessColumn: true };

describe("a row's CRM figures", () => {
  it("are computed as the summary cards compute them", () => {
    const figures = crmFigures(sold, 2410);

    expect(figures.qLeads).toBe(21);
    expect(figures.cpql).toBeCloseTo(114.76, 2);
    expect(figures.clients).toBe(6);
    expect(figures.cac).toBeCloseTo(401.67, 2);
    expect(figures.sales).toBe(9300);
    expect(figures.roas).toBeCloseTo(3.86, 2);
  });

  it("leave the sales figures out when the board has no success column", () => {
    expect(crmFigures({ ...sold, hasSuccessColumn: false }, 2410)).toEqual({
      qLeads: 21, cpql: 2410 / 21, clients: null, cac: null, sales: null, roas: null,
    });
  });

  it("have no price without a Q lead or a client, and no ROAS without spend", () => {
    expect(crmFigures({ ...sold, qLeads: 0, clients: 0 }, 2410)).toMatchObject({ cpql: null, cac: null });
    expect(crmFigures(sold, 0).roas).toBeNull();
  });

  it("are empty while the CRM figures load", () => {
    expect(crmFigures(undefined, 2410)).toEqual({});
  });
});

describe("the CRM figures of a campaign", () => {
  const report = [{
    projectId: "p1", qLeads: 30, clients: 8, sales: "12400.0000", hasSuccessColumn: true,
    campaigns: [{ campaignId: "c1", qLeads: 21, clients: 6, sales: "9300.0000" }],
  }];

  it("take the campaign's own figures and the project's success column", () => {
    expect(campaignCrm(report, "p1", "c1")).toEqual(sold);
  });

  it("are zero for a campaign without CRM leads in a project with a success column", () => {
    expect(campaignCrm(report, "p1", "c2")).toEqual({ qLeads: 0, clients: 0, sales: 0, hasSuccessColumn: true });
  });

  it("are summed for the total row", () => {
    expect(sumCrm([sold, { qLeads: 7, clients: 1, sales: 1500, hasSuccessColumn: true }])).toEqual({
      qLeads: 28, clients: 7, sales: 10800, hasSuccessColumn: true,
    });
    expect(sumCrm([undefined])).toBeUndefined();
  });
});
