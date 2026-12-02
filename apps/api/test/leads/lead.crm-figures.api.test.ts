import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { resetDb, seedCampaign, seedProject } from "../helpers/db.js";
import { currentOrg, signInAs } from "../helpers/auth.js";

const app = createApp();
const SEPTEMBER = "from=2026-09-01&to=2026-09-30";

let auth: { Authorization: string };
let orgId: string;
let projectId: string;
let won: string;
let kept: string;
let spring: string;

beforeEach(async () => {
  await resetDb();
  const admin = await signInAs();
  auth = admin.auth;
  orgId = (await currentOrg()).id;
  ({ projectId } = await seedProject(admin.user.id, "Ромашка"));
  spring = (await seedCampaign(projectId, "Весна", "META")).id;
  won = (await prisma.leadColumn.create({ data: { orgId, projectId, name: "Closed Won", afterStage: "PROPOSAL", position: 0 } })).id;
  kept = (await prisma.leadColumn.create({ data: { orgId, projectId, name: "Отказ", afterStage: "PROPOSAL", position: 1 } })).id;
});
afterAll(() => prisma.$disconnect());

let seeded = 0;
const lead = (input: { stage?: "NEW" | "QUALIFIED" | "TARGET" | "PROPOSAL"; columnId?: string; amount?: string; campaignId?: string | null }) =>
  prisma.lead.create({ data: {
    orgId, projectId, name: `L${++seeded}`, stage: input.columnId ? null : input.stage ?? "NEW", columnId: input.columnId,
    amount: input.amount, campaignId: input.campaignId === undefined ? spring : input.campaignId, createdAt: new Date("2026-09-10T12:00:00Z"),
  } });
const figures = () => request(app).get(`/api/crm/project-crm-figures?${SEPTEMBER}`).set(auth);
const board = () => `/api/crm/boards/${projectId}`;

describe("the column Q leads start from", () => {
  it("is Квалифицированный until the member picks another", async () => {
    const boards = await request(app).get("/api/crm/boards").set(auth);
    expect(boards.body[0].qColumn).toBe("QUALIFIED");
    await Promise.all([lead({ stage: "NEW" }), lead({ stage: "QUALIFIED" }), lead({ stage: "TARGET" }), lead({ stage: "PROPOSAL" })]);

    expect((await figures()).body[0]).toMatchObject({ projectId, qLeads: 3, hasSuccessColumn: false });
    await prisma.leadColumn.update({ where: { id: won }, data: { success: true } });
    expect((await figures()).body[0]).toMatchObject({ projectId, qLeads: 3, hasSuccessColumn: true });
  });

  it("can start at a later fixed stage or at a column of the board", async () => {
    await prisma.leadColumn.update({ where: { id: won }, data: { success: true } });
    await Promise.all([lead({ stage: "QUALIFIED" }), lead({ stage: "TARGET" }), lead({ stage: "PROPOSAL" }), lead({ columnId: won }), lead({ columnId: kept })]);

    expect((await request(app).patch(board()).set(auth).send({ qColumn: "TARGET" })).status).toBe(200);
    expect((await figures()).body[0].qLeads).toBe(4);

    expect((await request(app).patch(board()).set(auth).send({ qColumn: won })).body.qColumn).toBe(won);
    expect((await figures()).body[0].qLeads).toBe(2);
  });

  it("refuses the first stage and a column of no board", async () => {
    expect((await request(app).patch(board()).set(auth).send({ qColumn: "NEW" })).status).toBe(400);
    expect((await request(app).patch(board()).set(auth).send({ qColumn: "7d9a7f0a-0000-4000-8000-000000000000" })).status).toBe(400);
    expect((await request(app).patch(board()).set(auth).send({})).status).toBe(400);
  });
});

describe("clients and sales", () => {
  it("count the leads of the successful column and sum their deal amounts, per project and campaign", async () => {
    await request(app).patch(`${board()}/columns/${won}`).set(auth).send({ success: true }).expect(200);
    await Promise.all([
      lead({ columnId: won, amount: "1000" }), lead({ columnId: won, amount: "250.5" }), lead({ columnId: won, amount: "99", campaignId: null }),
      lead({ columnId: kept, amount: "500" }), lead({ stage: "TARGET", amount: "700" }),
    ]);

    const [row] = (await figures()).body;
    expect(row).toMatchObject({ projectId, qLeads: 5, clients: 3, sales: "1349.5000", hasSuccessColumn: true });
    expect(row.campaigns).toEqual([{ campaignId: spring, qLeads: 4, clients: 2, sales: "1250.5000" }]);
  });

  it("lists a project with a successful column and no client at zero", async () => {
    await prisma.leadColumn.update({ where: { id: won }, data: { success: true } });
    expect((await figures()).body).toEqual([{ projectId, qLeads: 0, clients: 0, sales: "0.0000", hasSuccessColumn: true, campaigns: [] }]);
  });

  it("leave a project without a successful column out of the sales", async () => {
    await lead({ columnId: won, amount: "100" });
    await lead({ stage: "QUALIFIED" });
    const [row] = (await figures()).body;
    expect(row).toMatchObject({ qLeads: 2, clients: 0, sales: "0.0000", hasSuccessColumn: false });
  });

  it("keep one successful column per board", async () => {
    await request(app).patch(`${board()}/columns/${won}`).set(auth).send({ success: true }).expect(200);
    const columns = (await request(app).patch(`${board()}/columns/${kept}`).set(auth).send({ success: true })).body;
    expect(columns.filter((column: { success?: boolean }) => column.success).map((column: { id: string }) => column.id)).toEqual([kept]);
  });

  it("ignore leads that arrived outside the range and refuse a reversed range", async () => {
    await prisma.leadColumn.update({ where: { id: won }, data: { success: true } });
    await prisma.lead.create({ data: { orgId, projectId, name: "Old", columnId: won, stage: null, amount: "10", createdAt: new Date("2026-08-31T12:00:00Z") } });
    expect((await figures()).body[0]).toMatchObject({ clients: 0 });
    expect((await request(app).get("/api/crm/project-crm-figures?from=2026-09-30&to=2026-09-01").set(auth)).status).toBe(400);
  });
});
