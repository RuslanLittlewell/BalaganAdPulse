import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { config } from "../../src/shared/infrastructure/config.js";
import { kpiMonthIn } from "../../src/modules/kpi/domain/kpi.js";
import { kpiList, resetDb, seedProject } from "../helpers/db.js";
import { signInAs } from "../helpers/auth.js";

const app = createApp();
let admin: { Authorization: string };
let projectId: string;

const projectKpis = (month?: string) => `/api/projects/${projectId}/kpis${month ? `?month=${month}` : ""}`;

function monthBefore(month: string): string {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const previous = new Date(Date.UTC(year, number - 2, 1));
  return previous.toISOString().slice(0, 7);
}

async function holdLeads(month: string, target: string) {
  await prisma.projectKpi.create({
    data: { ...(await kpiList(projectId, month)), position: 0, metric: "CONVERSIONS", target, updatedAt: new Date() },
  });
}

const targetsOf = (body: { target: string }[]) => body.map((kpi) => kpi.target);

beforeEach(async () => {
  await resetDb();
  const member = await signInAs();
  admin = member.auth;
  ({ projectId } = await seedProject(member.user.id));
});

afterAll(() => prisma.$disconnect());

describe("a project's KPIs per month", () => {
  const current = kpiMonthIn(new Date(), config.taskTimeZone);
  const previous = monthBefore(current);

  it("saves the current month and leaves the previous month's list as it was", async () => {
    await holdLeads(previous, "150");

    const saved = await request(app).put(projectKpis()).set(admin).send([{ metric: "CONVERSIONS", target: "165" }]);

    expect(saved.status).toBe(200);
    expect(targetsOf((await request(app).get(projectKpis()).set(admin)).body)).toEqual(["165.0000"]);
    expect(targetsOf((await request(app).get(projectKpis(current)).set(admin)).body)).toEqual(["165.0000"]);
    expect(targetsOf((await request(app).get(projectKpis(previous)).set(admin)).body)).toEqual(["150.0000"]);
  });

  it("keeps an emptied current month empty instead of falling back to the previous one", async () => {
    await holdLeads(previous, "150");

    await request(app).put(projectKpis()).set(admin).send([]);

    expect((await request(app).get(projectKpis()).set(admin)).body).toEqual([]);
    expect(targetsOf((await request(app).get(projectKpis(previous)).set(admin)).body)).toEqual(["150.0000"]);
  });

  it("takes the list of the latest earlier month for a month without one", async () => {
    await holdLeads("2026-09", "120");
    await holdLeads("2026-10", "150");

    expect(targetsOf((await request(app).get(projectKpis("2026-09")).set(admin)).body)).toEqual(["120.0000"]);
    expect(targetsOf((await request(app).get(projectKpis("2026-11")).set(admin)).body)).toEqual(["150.0000"]);
  });

  it("holds no KPIs before the first saved list", async () => {
    await holdLeads("2026-10", "150");

    expect((await request(app).get(projectKpis("2026-09")).set(admin)).body).toEqual([]);
  });

  it.each(["2026-13", "2026-1", "november"])("refuses the month %s -> 400", async (month) => {
    expect((await request(app).get(projectKpis(month)).set(admin)).status).toBe(400);
  });
});

describe("the projects summary", () => {
  const summaryOf = async (from: string, to: string) => {
    const res = await request(app).get(`/api/summary/projects?from=${from}&to=${to}`).set(admin);
    return res.body.find((entry: { projectId: string }) => entry.projectId === projectId) as { kpis: { target: string }[] };
  };

  it("measures a period against the KPIs of the month it ends in", async () => {
    await holdLeads("2026-10", "150");
    await holdLeads("2026-11", "165");

    expect(targetsOf((await summaryOf("2026-10-01", "2026-10-31")).kpis)).toEqual(["150.0000"]);
    expect(targetsOf((await summaryOf("2026-10-25", "2026-11-03")).kpis)).toEqual(["165.0000"]);
  });

  it("returns no KPIs for a period that ends before the first list", async () => {
    await holdLeads("2026-11", "165");

    expect((await summaryOf("2026-10-01", "2026-10-31")).kpis).toEqual([]);
  });
});
