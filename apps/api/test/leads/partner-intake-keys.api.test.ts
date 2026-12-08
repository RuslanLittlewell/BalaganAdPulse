import { resetIdentityRateLimits } from "../../src/modules/identity/presentation/http/identity-http.js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { resetDb, seedCampaign, seedProject } from "../helpers/db.js";
import { grantAccess, signInAs, type SignedIn } from "../helpers/auth.js";
import { registerAccount } from "../helpers/registration.js";

const app = createApp();

let admin: SignedIn;
let boss: SignedIn;
let projectId: string;
let clientId: string;
let northId: string;
let southId: string;
let north: string;
let south: string;

beforeEach(async () => {
  resetIdentityRateLimits();
  await resetDb();
  admin = await signInAs();
  ({ clientId, projectId } = await seedProject(admin.user.id, "Gealan"));
  northId = (await seedCampaign(projectId, "Север окна", "META")).id;
  southId = (await seedCampaign(projectId, "Юг двери", "META")).id;
  boss = await signInAs("Gealan Principal", { role: "CLIENT_ADMIN" });
  await grantAccess(boss.membership!.id, clientId);
  north = await join("north@dealer.by", [northId]);
  south = await join("south@dealer.by", [southId]);
});

afterAll(() => prisma.$disconnect());

async function join(email: string, campaignIds: string[]) {
  const invited = await request(app).post("/api/invites").set(boss.auth).send({ registrationType: "PARTNER", campaignIds }).expect(201);
  const code = (invited.body.registrationUrl as string).split("/").pop()!;
  await registerAccount(app, { name: email.split("@")[0], email, password: "hunter2hunter2", inviteCode: code }).expect(201);
  return (await prisma.membership.findFirstOrThrow({ where: { user: { email } } })).id;
}

const keyPath = (membershipId: string, rest = "") => `/api/projects/${projectId}/partners/${membershipId}/website-key${rest}`;
const issue = async (membershipId: string, as: SignedIn = boss) => (await request(app).put(keyPath(membershipId)).set(as.auth)).body.key as string;
const deliver = (key: string, body: unknown) =>
  request(app).post(`/api/intake/marquiz/${key}`).set("Content-Type", "application/json").send(JSON.stringify(body));
const submission = (campaign?: string, id = "m-1") => ({
  contacts: { name: "Karl", phone: "+15125550181" },
  quiz: { id },
  created: "2026-12-08T10:00:00.000Z",
  extra: campaign ? { utm: { campaign } } : {},
});

describe("partner website keys", () => {
  it("are created by the client's principal and returned unchanged on a second request", async () => {
    const created = await request(app).put(keyPath(north)).set(boss.auth);
    const again = await request(app).put(keyPath(north)).set(boss.auth);

    expect(created.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body.key).toBe(created.body.key);
    expect(created.body.key).toMatch(/^bk_/);
  });

  it("are listed with the project's partners, with null for a partner without a key", async () => {
    await issue(north);

    const res = await request(app).get(`/api/projects/${projectId}/partner-keys`).set(boss.auth).expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body.find((row: { membershipId: string }) => row.membershipId === north).key).toMatchObject({ allowedSites: [] });
    expect(res.body.find((row: { membershipId: string }) => row.membershipId === south).key).toBeNull();
  });

  it("are hidden from a manager, who gets no list and no way to create one", async () => {
    const manager = await signInAs("Manager", { role: "MANAGER" });
    await grantAccess(manager.membership!.id, clientId);

    const list = await request(app).get(`/api/projects/${projectId}/partner-keys`).set(manager.auth);
    const create = await request(app).put(keyPath(north)).set(manager.auth);

    expect(list.status).toBe(404);
    expect(create.status).toBe(404);
    expect(await prisma.partnerIntakeKey.count()).toBe(0);
  });

  it("answer as not found for the principal of another client", async () => {
    const other = await seedProject(admin.user.id, "Other");
    const stranger = await signInAs("Stranger", { role: "CLIENT_ADMIN" });
    await grantAccess(stranger.membership!.id, other.clientId);

    expect((await request(app).put(keyPath(north)).set(stranger.auth)).status).toBe(404);
    expect((await request(app).get(`/api/projects/${projectId}/partner-keys`).set(stranger.auth)).status).toBe(404);
  });

  it("are not available to a partner", async () => {
    const partner = await signInAs("Partner", { role: "PARTNER" });

    expect((await request(app).get(`/api/projects/${projectId}/partner-keys`).set(partner.auth)).status).toBe(403);
    expect((await request(app).put(keyPath(north)).set(partner.auth)).status).toBe(403);
    expect(await prisma.partnerIntakeKey.count()).toBe(0);
  });

  it("record each change in the audit log", async () => {
    await issue(north);
    await request(app).post(keyPath(north, "/rotate")).set(boss.auth).expect(200);
    await request(app).put(keyPath(north, "/sites")).set(boss.auth).send({ sites: ["Example.com"] }).expect(200);
    await request(app).delete(keyPath(north)).set(boss.auth).expect(204);

    const events = await prisma.auditEvent.findMany({ where: { projectId }, select: { changes: true }, orderBy: { createdAt: "asc" } });
    const changes = events.map((event) => (event.changes as { partnerWebsiteKey?: string }).partnerWebsiteKey).filter(Boolean);
    expect(changes).toEqual(["created", "replaced", "sites", "removed"]);
  });

  it("stop the old key at once when rotated", async () => {
    const old = await issue(north);
    const fresh = (await request(app).post(keyPath(north, "/rotate")).set(boss.auth)).body.key as string;

    expect((await deliver(old, submission())).status).toBe(403);
    expect((await deliver(fresh, submission())).status).toBe(200);
  });
});

describe("a lead sent with a partner key", () => {
  it("names the partner's only campaign when the submission carries no tags", async () => {
    const res = await deliver(await issue(north), submission());

    expect(res.status).toBe(200);
    expect((await prisma.lead.findFirstOrThrow()).campaignId).toBe(northId);
  });

  it("names the partner's campaign that utm_campaign matches", async () => {
    const extra = (await seedCampaign(projectId, "Север двери", "META")).id;
    await prisma.partnerCampaign.create({ data: { membershipId: north, campaignId: extra } });

    await deliver(await issue(north), submission("север двери"));

    expect((await prisma.lead.findFirstOrThrow()).campaignId).toBe(extra);
  });

  it("falls back to the partner's first campaign by name when the tag names another partner's campaign", async () => {
    await deliver(await issue(north), submission("Юг двери"));

    const lead = await prisma.lead.findFirstOrThrow({ include: { webSource: true } });
    expect(lead.campaignId).toBe(northId);
    expect(lead.webSource?.utmCampaign).toBe("Юг двери");
  });

  it("takes the first campaign by name when the partner holds several and nothing matches", async () => {
    const first = (await seedCampaign(projectId, "Авангард", "META")).id;
    await prisma.partnerCampaign.create({ data: { membershipId: north, campaignId: first } });

    await deliver(await issue(north), submission("spring"));

    expect((await prisma.lead.findFirstOrThrow()).campaignId).toBe(first);
  });

  it("is hidden from a partner of another campaign", async () => {
    await deliver(await issue(north), submission());
    const lead = await prisma.lead.findFirstOrThrow();

    const southSeen = await prisma.lead.count({ where: { id: lead.id, campaignId: { in: [southId] } } });
    expect(southSeen).toBe(0);
  });

  it("is refused once the partner holds no campaign, and accepted again after one is given", async () => {
    const key = await issue(north);
    await prisma.partnerCampaign.deleteMany({ where: { membershipId: north } });

    expect((await deliver(key, submission())).status).toBe(403);
    expect(await prisma.lead.count()).toBe(0);

    await prisma.partnerCampaign.create({ data: { membershipId: north, campaignId: northId } });
    expect((await deliver(key, submission())).status).toBe(200);
  });

  it("is refused once the partner is removed", async () => {
    const key = await issue(north);
    await prisma.membership.delete({ where: { id: north } });

    expect((await deliver(key, submission())).status).toBe(403);
    expect(await prisma.partnerIntakeKey.count()).toBe(0);
  });

  it("leaves the project key as it was", async () => {
    const projectKey = (await request(app).put(`/api/projects/${projectId}/website-key`).set(admin.auth)).body.key as string;
    await issue(north);
    await request(app).post(keyPath(north, "/rotate")).set(boss.auth).expect(200);

    const res = await deliver(projectKey, submission());

    expect(res.status).toBe(200);
    expect((await prisma.lead.findFirstOrThrow()).campaignId).toBeNull();
  });
});
