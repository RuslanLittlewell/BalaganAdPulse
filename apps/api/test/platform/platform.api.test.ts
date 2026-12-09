import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { trialEndsAtFrom } from "@adpulse/access-policy";
import { createApp } from "../../src/composition/app.js";
import { createContainer } from "../../src/composition/create-container.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { resetIdentityRateLimits } from "../../src/modules/identity/presentation/http/identity-http.js";
import { resetDb } from "../helpers/db.js";
import { currentOrg, signInAs, signInAsPlatformAdmin } from "../helpers/auth.js";
import { registerAccount } from "../helpers/registration.js";

const container = createContainer();
const app = createApp({ container });
const ORGANIZATIONS = "/api/platform/organizations";

beforeEach(async () => { await resetDb(); resetIdentityRateLimits(); container.presence.clear(); });
afterAll(async () => { await prisma.$disconnect(); });

const addOrganization = async (
  auth: { Authorization: string },
  body: Record<string, unknown> = {},
) => request(app).post(ORGANIZATIONS).set(auth).send({
  name: "Acme", tariff: "BUSINESS", adminEmail: "owner@acme.com", ...body,
});

describe("who reaches the platform", () => {
  it("refuses a caller without a session -> 401", async () => {
    expect((await request(app).get(ORGANIZATIONS)).status).toBe(401);
  });

  it("refuses an organization admin -> 403", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    expect((await request(app).get(ORGANIZATIONS).set(auth)).status).toBe(403);
    expect((await addOrganization(auth)).status).toBe(403);
    expect(await prisma.organization.count()).toBe(1);
  });

  it("refuses an account with no membership that is not the platform administrator -> 403", async () => {
    const { auth } = await signInAs("Stranger", { membership: false });
    expect((await request(app).get(ORGANIZATIONS).set(auth)).status).toBe(403);
  });

  it("serves the platform administrator", async () => {
    const { auth } = await signInAsPlatformAdmin();
    expect((await request(app).get(ORGANIZATIONS).set(auth)).status).toBe(200);
  });

  it("answers an unknown platform path with 404 for the administrator", async () => {
    const { auth } = await signInAsPlatformAdmin();
    expect((await request(app).get("/api/platform/nothing").set(auth)).status).toBe(404);
  });

  it("refuses the platform administrator every organization endpoint -> 403", async () => {
    const { auth } = await signInAsPlatformAdmin();
    for (const path of ["/api/projects", "/api/clients", "/api/tasks", "/api/crm/boards", "/api/members"]) {
      expect((await request(app).get(path).set(auth)).status, path).toBe(403);
    }
  });
});

describe("the platform administrator's session", () => {
  it("marks them as the platform administrator and names no organization", async () => {
    const { auth, user } = await signInAsPlatformAdmin("Owner");
    const res = await request(app).get("/api/auth/me").set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: user.id, name: "Owner", email: user.email, login: null, image: null, language: null },
      platformAdmin: true,
      organization: null,
      role: null,
      membershipId: null,
      partner: null,
      clientIds: [],
      modules: [],
      tariff: null,
    });
  });

  it("describes a member as no platform administrator, with their organization's modules", async () => {
    const { auth } = await signInAs("Member", { role: "MANAGER" });
    const res = await request(app).get("/api/auth/me").set(auth);

    expect(res.body.platformAdmin).toBe(false);
    expect(res.body.organization.status).toBe("ACTIVE");
    expect(res.body.modules).toEqual(["DASHBOARD", "PROJECTS", "CRM", "TASKS", "REPORTS"]);
  });
});

describe("the people of an organization", () => {
  it("lists admins first, then by name, with the bot flag", async () => {
    const { auth } = await signInAsPlatformAdmin();
    await signInAs("Борис", { role: "MANAGER" });
    const admin = await signInAs("Яна", { role: "ADMIN" });
    await prisma.telegramLink.create({ data: { membershipId: admin.membership!.id, chatId: 4_100_000_001, username: null } });
    await signInAs("Анна", { role: "MANAGER" });
    const org = await currentOrg();

    const res = await request(app).get(`${ORGANIZATIONS}/${org.id}/members`).set(auth);

    expect(res.status).toBe(200);
    expect(res.body.map((member: { name: string }) => member.name)).toEqual(["Яна", "Анна", "Борис"]);
    expect(res.body[0]).toMatchObject({ role: "ADMIN", status: "ACTIVE", telegramLinked: true });
    expect(res.body[1]).toMatchObject({ role: "MANAGER", telegramLinked: false });
  });

  it("answers not found for an unknown organization", async () => {
    const { auth } = await signInAsPlatformAdmin();

    const res = await request(app).get(`${ORGANIZATIONS}/00000000-0000-4000-8000-000000000000/members`).set(auth);

    expect(res.status).toBe(404);
  });

  it("is refused to an organization's own admin", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    const org = await currentOrg();

    expect((await request(app).get(`${ORGANIZATIONS}/${org.id}/members`).set(auth)).status).toBe(403);
  });
});

describe("listing organizations", () => {
  it("lists the existing organization with every module and its active members", async () => {
    const { auth } = await signInAsPlatformAdmin();
    await signInAs("One");
    await signInAs("Two", { role: "MANAGER" });
    await signInAs("Dormant", { status: "SUSPENDED" });
    const org = await currentOrg();

    const res = await request(app).get(ORGANIZATIONS).set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([{
      id: org.id,
      name: org.name,
      slug: org.slug,
      status: "ACTIVE",
      tariff: "ENTERPRISE",
      trialEndsAt: null,
      modules: ["DASHBOARD", "PROJECTS", "CRM", "TASKS", "REPORTS"],
      activeMembers: 2,
      createdAt: expect.any(String),
      onboarding: {
        steps: [
          { key: "client", done: false, skipped: false, opened: false, remindedAt: null, reminders: 0 },
          { key: "project", done: false, skipped: false, opened: false, remindedAt: null, reminders: 0 },
          { key: "adAccount", done: false, skipped: false, opened: false, remindedAt: null, reminders: 0 },
          { key: "team", done: true, skipped: false, opened: false, remindedAt: null, reminders: 0 },
          { key: "kpi", done: false, skipped: false, opened: false, remindedAt: null, reminders: 0 },
        ],
      },
      lastActiveAt: null,
      firstAdmin: null,
    }]);
  });

  it("reports whether a step was opened and when its member was last reminded", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const { membership } = await signInAs("Admin", { role: "ADMIN" });
    const at = new Date("2026-12-05T10:00:00.000Z");
    await prisma.onboardingStepOpen.create({ data: { membershipId: membership!.id, step: "client" } });
    await prisma.onboardingReminder.create({ data: { membershipId: membership!.id, step: "project", lastSentAt: at, sentCount: 2 } });

    const org = await currentOrg();

    const res = await request(app).get(ORGANIZATIONS).set(auth);

    const steps = res.body.find((row: { id: string }) => row.id === org.id).onboarding.steps;
    expect(steps.find((step: { key: string }) => step.key === "client")).toMatchObject({ opened: true, remindedAt: null, reminders: 0 });
    expect(steps.find((step: { key: string }) => step.key === "project")).toMatchObject({ opened: false, remindedAt: at.toISOString(), reminders: 2 });
  });

  it("lists a freshly added organization last, with no members and a pending first admin", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const created = await addOrganization(auth);

    const res = await request(app).get(ORGANIZATIONS).set(auth);

    expect(res.body).toHaveLength(2);
    expect(res.body[1]).toMatchObject({
      name: "Acme",
      activeMembers: 0,
      firstAdmin: {
        email: "owner@acme.com",
        state: "PENDING",
        registrationUrl: created.body.registrationUrl,
      },
    });
  });

  it("shows a suspended organization as suspended", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const org = await currentOrg();
    await prisma.organization.update({ where: { id: org.id }, data: { status: "SUSPENDED" } });

    const res = await request(app).get(ORGANIZATIONS).set(auth);
    expect(res.body[0].status).toBe("SUSPENDED");
  });
});

describe("adding an organization", () => {
  it("stores it with the chosen tariff, whose modules it gets, and an admin invitation for the email", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const res = await addOrganization(auth);

    expect(res.status).toBe(201);
    expect(res.body.organization).toMatchObject({
      name: "Acme",
      slug: "acme",
      status: "ACTIVE",
      tariff: "BUSINESS",
      trialEndsAt: null,
      modules: ["DASHBOARD", "PROJECTS", "CRM"],
      activeMembers: 0,
    });
    expect(res.body.registrationUrl).toMatch(/^\/registration\/[23456789A-HJ-NP-Z]{8}$/);

    const stored = await prisma.organization.findUniqueOrThrow({
      where: { id: res.body.organization.id },
      include: { invites: true },
    });
    expect(stored.tariff).toBe("BUSINESS");
    expect(stored.invites).toHaveLength(1);
    expect(stored.invites[0]).toMatchObject({
      registrationType: "EMPLOYEE",
      role: "ADMIN",
      email: "owner@acme.com",
      createdById: null,
      expiresAt: null,
    });
    expect(res.body.registrationUrl).toBe(`/registration/${stored.invites[0]!.code}`);
  });

  it("enrols the invited person as an admin of the new organization and of no other", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const created = await addOrganization(auth);
    const code = created.body.registrationUrl.split("/").pop();

    expect((await request(app).get(`/api/registration/${code}`)).body)
      .toEqual({ registrationType: "EMPLOYEE", email: "owner@acme.com" });
    const registered = await registerAccount(app, {
      name: "Owner", email: "owner@acme.com", password: "hunter2hunter2", inviteCode: code,
    });

    expect(registered.status).toBe(201);
    const memberships = await prisma.membership.findMany({ where: { user: { email: "owner@acme.com" } } });
    expect(memberships).toHaveLength(1);
    expect(memberships[0]).toMatchObject({
      orgId: created.body.organization.id, role: "ADMIN", status: "ACTIVE",
    });

    const listed = await request(app).get(ORGANIZATIONS).set(auth);
    expect(listed.body[1]).toMatchObject({
      activeMembers: 1,
      firstAdmin: { email: "owner@acme.com", state: "ACCEPTED", registrationUrl: null },
    });
  });

  it("refuses the invitation to any other email", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const created = await addOrganization(auth);
    const code = created.body.registrationUrl.split("/").pop();

    const res = await registerAccount(app, {
      name: "Intruder", email: "intruder@acme.com", password: "hunter2hunter2", inviteCode: code,
    });
    expect(res.status).toBe(403);
  });

  it("enables only dashboard and projects on Solo", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const res = await addOrganization(auth, { tariff: "SOLO" });
    expect(res.body.organization.modules).toEqual(["DASHBOARD", "PROJECTS"]);
  });

  it("starts on a one-month trial with every module when no tariff is named", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const before = new Date();
    const res = await addOrganization(auth, { tariff: undefined });

    expect(res.body.organization).toMatchObject({
      tariff: "TRIAL",
      modules: ["DASHBOARD", "PROJECTS", "CRM", "TASKS", "REPORTS"],
    });
    const endsAt = new Date(res.body.organization.trialEndsAt).getTime();
    const monthAhead = trialEndsAtFrom(before).getTime();
    expect(endsAt).toBeGreaterThanOrEqual(monthAhead);
    expect(endsAt).toBeLessThan(monthAhead + 60_000);
  });

  it("gives a second organization of the same name a distinct slug", async () => {
    const { auth } = await signInAsPlatformAdmin();
    await addOrganization(auth);
    const second = await addOrganization(auth, { adminEmail: "other@acme.com" });
    const third = await addOrganization(auth, { adminEmail: "third@acme.com" });

    expect(second.status).toBe(201);
    expect(second.body.organization.slug).toBe("acme-2");
    expect(third.body.organization.slug).toBe("acme-3");
  });

  it("derives a latin slug from a Cyrillic name", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const res = await addOrganization(auth, { name: "Балаган Медиа" });
    expect(res.body.organization).toMatchObject({ name: "Балаган Медиа", slug: "balagan-media" });
  });

  it.each([
    ["an unknown tariff", { tariff: "PLATINUM" }],
    ["a module list", { modules: ["CRM"] }],
    ["an invalid email", { adminEmail: "not-an-email" }],
    ["an empty name", { name: "   " }],
    ["a missing email", { adminEmail: undefined }],
  ])("refuses %s -> 400 and stores nothing", async (_label, body) => {
    const { auth } = await signInAsPlatformAdmin();
    const res = await addOrganization(auth, body);

    expect(res.status).toBe(400);
    expect(await prisma.organization.count()).toBe(1);
    expect(await prisma.invite.count()).toBe(0);
  });

  it("refuses an email that already has an account -> 409", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const member = await signInAs("Member");

    const res = await addOrganization(auth, { adminEmail: member.user.email });

    expect(res.status).toBe(409);
    expect(await prisma.organization.count()).toBe(1);
  });
});

describe("editing an organization", () => {
  const patch = (auth: { Authorization: string }, id: string, body: Record<string, unknown>) =>
    request(app).patch(`${ORGANIZATIONS}/${id}`).set(auth).send(body);

  it("renames it and keeps its slug", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const { body } = await addOrganization(auth);

    const res = await patch(auth, body.organization.id, { name: "Acme Ltd" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: "Acme Ltd", slug: "acme" });
  });

  it("changes the tariff and with it the modules", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const { body } = await addOrganization(auth);

    const upgraded = await patch(auth, body.organization.id, { tariff: "AGENCY" });
    expect(upgraded.body).toMatchObject({
      tariff: "AGENCY", trialEndsAt: null, modules: ["DASHBOARD", "PROJECTS", "CRM", "TASKS", "REPORTS"],
    });

    const downgraded = await patch(auth, body.organization.id, { tariff: "SOLO" });
    expect(downgraded.body.modules).toEqual(["DASHBOARD", "PROJECTS"]);
  });

  it("starts a fresh trial when an organization moves to the trial tariff", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const { body } = await addOrganization(auth);

    const res = await patch(auth, body.organization.id, { tariff: "TRIAL" });

    expect(res.body.tariff).toBe("TRIAL");
    expect(new Date(res.body.trialEndsAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("suspends and reactivates it", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const org = await currentOrg();

    expect((await patch(auth, org.id, { status: "SUSPENDED" })).body.status).toBe("SUSPENDED");
    expect((await patch(auth, org.id, { status: "ACTIVE" })).body.status).toBe("ACTIVE");
  });

  it("leaves what the request does not name unchanged", async () => {
    const { auth } = await signInAsPlatformAdmin();
    const { body } = await addOrganization(auth);

    const res = await patch(auth, body.organization.id, { status: "SUSPENDED" });
    expect(res.body).toMatchObject({
      name: "Acme", tariff: "BUSINESS", status: "SUSPENDED",
    });
  });

  it.each([
    ["an unknown tariff", { tariff: "PLATINUM" }],
    ["a module list", { modules: ["CRM"] }],
    ["an unknown status", { status: "CLOSED" }],
    ["an empty name", { name: "" }],
    ["the slug", { slug: "elsewhere" }],
  ])("refuses %s -> 400 and changes nothing", async (_label, change) => {
    const { auth } = await signInAsPlatformAdmin();
    const org = await currentOrg();

    expect((await patch(auth, org.id, change)).status).toBe(400);
    expect(await prisma.organization.findUniqueOrThrow({ where: { id: org.id } })).toMatchObject({
      name: org.name, slug: org.slug, status: "ACTIVE", tariff: "ENTERPRISE",
    });
  });

  it("answers an unknown organization with 404", async () => {
    const { auth } = await signInAsPlatformAdmin();
    expect((await patch(auth, "00000000-0000-0000-0000-000000000000", { name: "X" })).status).toBe(404);
    expect((await patch(auth, "not-a-uuid", { name: "X" })).status).toBe(404);
  });

  it("refuses an organization admin -> 403", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    const org = await currentOrg();

    expect((await patch(auth, org.id, { status: "SUSPENDED" })).status).toBe(403);
    expect((await prisma.organization.findUniqueOrThrow({ where: { id: org.id } })).status).toBe("ACTIVE");
  });
});
