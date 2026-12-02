import { afterAll, beforeEach, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { resetDb, seedProject } from "../helpers/db.js";
import { grantAccess, signInAs } from "../helpers/auth.js";

const app = createApp();
let auth: { Authorization: string };
let projectId: string;
let clientId: string;
const path = () => `/api/projects/${projectId}/integrations`;

beforeEach(async () => {
  await resetDb();
  const admin = await signInAs();
  auth = admin.auth;
  ({ projectId, clientId } = await seedProject(admin.user.id));
  await prisma.projectIntegration.create({
    data: {
      projectId, accountId: "123", currency: "BYN", timezone: "UTC", encryptedToken: "encrypted", revision: "v1",
      status: "SUCCESS", lastSuccessAt: new Date("2026-09-13T06:00:00Z"), nextDailyAt: new Date("2026-09-14T06:00:00Z"),
      leadsStatus: "ACCESS_REQUIRED", leadsLastError: "ACCESS", leadsLastSuccessAt: new Date("2026-09-13T09:00:00Z"),
      leadsCoveredUntil: new Date("2026-09-13T09:00:00Z"), leadsLeaseOwner: "worker", leadsLeaseUntil: new Date("2026-09-13T09:03:00Z"),
    },
  });
});

afterAll(() => prisma.$disconnect());

it("exposes lead import status, last lead poll and a safe error beside the advertising status", async () => {
  const read = await request(app).get(path()).set(auth);

  expect(read.status).toBe(200);
  expect(read.body[0]).toMatchObject({
    status: "SUCCESS",
    leads: { status: "ACCESS_REQUIRED", lastSuccessAt: "2026-09-13T09:00:00.000Z", lastError: "ACCESS" },
  });
  expect(JSON.stringify(read.body)).not.toMatch(/worker|leadsCoveredUntil|leadsLease|encrypted/);
});

it("shows no lead status to members who cannot update the project", async () => {
  const guest = await signInAs("Guest", { role: "GUEST" });
  await grantAccess(guest.membership!.id, clientId);
  const customer = await signInAs("Customer", { role: "CLIENT" });
  await grantAccess(customer.membership!.id, clientId);

  for (const member of [guest, customer]) {
    const read = await request(app).get(path()).set(member.auth);
    expect(read.status).toBe(403);
    expect(JSON.stringify(read.body)).not.toMatch(/ACCESS_REQUIRED|leads/);
  }
});

it("reports a source that lost lead access as red", async () => {
  await prisma.projectIntegration.updateMany({ where: { projectId }, data: { leadsEnabled: true } });
  const read = await request(app).get(path()).set(auth);
  expect(read.body[0].health).toEqual({ state: "RED", reason: "ACCESS" });
});

it("reports a healthy source as green and one with three days of spend and no leads as yellow", async () => {
  const now = new Date();
  await prisma.projectIntegration.updateMany({ where: { projectId }, data: { leadsStatus: "OK", leadsLastError: null, lastSuccessAt: now, leadsLastSuccessAt: now } });
  expect((await request(app).get(path()).set(auth)).body[0].health).toEqual({ state: "GREEN", reason: null });

  const campaign = await prisma.campaign.create({ data: { projectId, name: "Spend", channel: "META", externalId: "spend-1", sourceAccountId: "123", position: 0 } });
  for (const days of [1, 2, 3]) {
    const date = new Date(now.getTime() - days * 86_400_000);
    await prisma.campaignDailyMetric.create({ data: { campaignId: campaign.id, date: new Date(date.toISOString().slice(0, 10)), spend: "10", impressions: 1, clicks: 1 } });
  }
  expect((await request(app).get(path()).set(auth)).body[0].health).toEqual({ state: "YELLOW", reason: "NO_LEADS" });

  await prisma.lead.create({ data: { orgId: (await prisma.project.findUniqueOrThrow({ where: { id: projectId }, include: { client: true } })).client.orgId, projectId, name: "Lead", campaignId: campaign.id, createdAt: new Date(now.getTime() - 86_400_000) } });
  expect((await request(app).get(path()).set(auth)).body[0].health).toEqual({ state: "GREEN", reason: null });
});
