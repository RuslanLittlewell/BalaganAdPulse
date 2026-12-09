import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Tariff } from "@adpulse/access-policy";
import { createApp } from "../../src/composition/app.js";
import { createContainer } from "../../src/composition/create-container.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { SystemClock } from "../../src/shared/infrastructure/clock.js";
import { createOnboardingRouter, createOnboardingUseCases } from "../../src/modules/onboarding/index.js";
import { PrismaOnboardingMarks, PrismaOnboardingReader } from "../../src/modules/onboarding/infrastructure/prisma-onboarding.js";
import { resetDb, seedProject } from "../helpers/db.js";
import { currentOrg, grantAccess, signInAs, signInAsPlatformAdmin } from "../helpers/auth.js";

const app = createApp();
let telegramLinked = false;
const withBot = createApp({
  container: {
    ...createContainer(),
    onboardingRouter: createOnboardingRouter(createOnboardingUseCases({
      reader: new PrismaOnboardingReader(prisma, new SystemClock()),
      marks: new PrismaOnboardingMarks(prisma),
      telegram: { status: async () => ({ available: true, linked: telegramLinked }) },
      clock: new SystemClock(),
    })),
  },
});

beforeEach(async () => { await resetDb(); telegramLinked = false; });
afterAll(async () => { await prisma.$disconnect(); });

const onboarding = (auth: { Authorization: string }, target = app) =>
  request(target).get("/api/onboarding").set(auth);

const stepsOf = async (auth: { Authorization: string }, target = app) =>
  Object.fromEntries((await onboarding(auth, target)).body.steps.map(({ key, done }: { key: string; done: boolean }) => [key, done]));

async function onTariff(tariff: Tariff) {
  await prisma.organization.update({ where: { id: (await currentOrg()).id }, data: { tariff } });
}

describe("an admin's first steps", () => {
  it("lists five undone steps for a fresh organization without a bot, and no first project", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });

    const res = await onboarding(auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      welcomed: false,
      hidden: false,
      steps: [
        { key: "client", done: false, skipped: false },
        { key: "project", done: false, skipped: false },
        { key: "adAccount", done: false, skipped: false },
        { key: "team", done: false, skipped: false },
        { key: "kpi", done: false, skipped: false },
      ],
      firstProjectId: null,
    });
  });

  it("ticks each step from the organization's data and names the first project", async () => {
    const { auth, user } = await signInAs("Admin", { role: "ADMIN" });
    const { projectId } = await seedProject(user.id, "Acme");
    await seedProject(user.id, "Globex");
    await prisma.projectIntegration.create({
      data: { projectId, accountId: "111", currency: "BYN", timezone: "UTC", encryptedToken: "enc", revision: "v1", nextDailyAt: new Date() },
    });
    await signInAs("Colleague", { role: "MANAGER" });
    await prisma.organization.update({
      where: { id: (await currentOrg()).id }, data: { kpiMetric: "CONVERSIONS", kpiTarget: 100 },
    });

    const res = await onboarding(auth);

    expect(res.body.steps.every((step: { done: boolean }) => step.done)).toBe(true);
    expect(res.body.firstProjectId).toBe(projectId);
  });

  it("counts a pending employee invitation, and not a revoked one or one for a client", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    const orgId = (await currentOrg()).id;
    await prisma.invite.createMany({
      data: [
        { orgId, code: "REVOKED1", role: "MANAGER", revokedAt: new Date() },
        { orgId, code: "CLIENTX1", registrationType: "CLIENT", role: null },
      ],
    });
    expect((await stepsOf(auth)).team).toBe(false);

    await prisma.invite.create({ data: { orgId, code: "PENDING1", role: "MANAGER" } });

    expect((await stepsOf(auth)).team).toBe(true);
  });

  it("does not count a client's account as an employee", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    await signInAs("Client", { role: "CLIENT" });

    expect((await stepsOf(auth)).team).toBe(false);
  });

  it("keeps inviting an employee when the tariff allows one user", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    await onTariff("SOLO");

    expect(Object.keys(await stepsOf(auth))).toEqual(["client", "project", "adAccount", "team", "kpi"]);
  });

  it("puts the bot first when it is offered and ticks it once linked", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });

    expect(Object.keys(await stepsOf(auth, withBot))[0]).toBe("telegram");
    expect((await stepsOf(auth, withBot)).telegram).toBe(false);
    telegramLinked = true;
    expect((await stepsOf(auth, withBot)).telegram).toBe(true);
  });
});

describe("other roles' steps", () => {
  it("gives a manager the profile, done once a phone is saved", async () => {
    const { auth, user } = await signInAs("Manager", { role: "MANAGER" });
    expect(await stepsOf(auth)).toEqual({ profile: false });

    await prisma.user.update({ where: { id: user.id }, data: { phone: "+375 29 000-00-00" } });

    expect(await stepsOf(auth)).toEqual({ profile: true });
    expect(Object.entries(await stepsOf(auth, withBot))).toEqual([["telegram", false], ["profile", true]]);
  });

  it("reads a Telegram name as a filled-in profile", async () => {
    const { auth, user } = await signInAs("Manager", { role: "MANAGER" });
    await prisma.user.update({ where: { id: user.id }, data: { telegram: "@anna" } });

    expect((await stepsOf(auth)).profile).toBe(true);
  });

  it("gives a client principal the employee step, done once a colleague of their client exists", async () => {
    const admin = await signInAs("Admin", { role: "ADMIN" });
    const { clientId } = await seedProject(admin.user.id, "Acme");
    const principal = await signInAs("Principal", { role: "CLIENT_ADMIN" });
    await grantAccess(principal.membership!.id, clientId);
    expect(await stepsOf(principal.auth)).toEqual({ team: false });
    expect(Object.keys(await stepsOf(principal.auth, withBot))).toEqual(["telegram", "team"]);

    const colleague = await signInAs("Colleague", { role: "CLIENT" });
    await grantAccess(colleague.membership!.id, clientId);

    expect(await stepsOf(principal.auth)).toEqual({ team: true });
  });

  it("reads a pending invitation of the principal's client as the employee step done", async () => {
    const admin = await signInAs("Admin", { role: "ADMIN" });
    const { clientId } = await seedProject(admin.user.id, "Acme");
    const principal = await signInAs("Principal", { role: "CLIENT_ADMIN" });
    await grantAccess(principal.membership!.id, clientId);

    await prisma.invite.create({ data: { orgId: (await currentOrg()).id, code: "client-staff-1", registrationType: "CLIENT_STAFF", clientId } });

    expect(await stepsOf(principal.auth)).toEqual({ team: true });
  });

  it("does not count a colleague of another client for the principal", async () => {
    const admin = await signInAs("Admin", { role: "ADMIN" });
    const mine = await seedProject(admin.user.id, "Acme");
    const other = await seedProject(admin.user.id, "Other");
    const principal = await signInAs("Principal", { role: "CLIENT_ADMIN" });
    await grantAccess(principal.membership!.id, mine.clientId);
    const stranger = await signInAs("Stranger", { role: "CLIENT" });
    await grantAccess(stranger.membership!.id, other.clientId);

    expect(await stepsOf(principal.auth)).toEqual({ team: false });
  });

  it.each(["GUEST", "CLIENT"] as const)("gives a %s no steps but still a welcome", async (role) => {
    const { auth } = await signInAs(role, { role });

    const res = await onboarding(auth, withBot);

    expect(res.body).toMatchObject({ welcomed: false, steps: [] });
  });
});

describe("the welcome and hiding", () => {
  it("records the welcome once and keeps the first time", async () => {
    const { auth, membership } = await signInAs("Admin", { role: "ADMIN" });

    expect((await request(app).post("/api/onboarding/welcome").set(auth)).status).toBe(204);
    const first = (await prisma.membership.findUniqueOrThrow({ where: { id: membership!.id } })).welcomedAt;
    expect((await request(app).post("/api/onboarding/welcome").set(auth)).status).toBe(204);

    expect((await onboarding(auth)).body.welcomed).toBe(true);
    expect((await prisma.membership.findUniqueOrThrow({ where: { id: membership!.id } })).welcomedAt).toEqual(first);
  });

  it("hides the list for that membership only", async () => {
    const admin = await signInAs("Admin", { role: "ADMIN" });
    const other = await signInAs("Second admin", { role: "ADMIN" });

    expect((await request(app).post("/api/onboarding/hide").set(admin.auth)).status).toBe(204);

    expect((await onboarding(admin.auth)).body.hidden).toBe(true);
    expect((await onboarding(other.auth)).body.hidden).toBe(false);
  });

  it("works while the trial has ended", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    await prisma.organization.update({
      where: { id: (await currentOrg()).id },
      data: { tariff: "TRIAL", trialEndsAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });

    expect((await request(app).post("/api/onboarding/welcome").set(auth)).status).toBe(204);
    expect((await request(app).post("/api/onboarding/hide").set(auth)).status).toBe(204);
    expect((await onboarding(auth)).status).toBe(200);
  });
});

describe("who reaches onboarding", () => {
  it("refuses a caller without a session -> 401", async () => {
    expect((await request(app).get("/api/onboarding")).status).toBe(401);
    expect((await request(app).post("/api/onboarding/welcome")).status).toBe(401);
  });

  it("refuses the platform administrator -> 403", async () => {
    const { auth } = await signInAsPlatformAdmin();
    expect((await onboarding(auth)).status).toBe(403);
    expect((await request(app).post("/api/onboarding/hide").set(auth)).status).toBe(403);
  });

  it("refuses a member of a suspended organization -> 403", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    await prisma.organization.update({ where: { id: (await currentOrg()).id }, data: { status: "SUSPENDED" } });

    expect((await onboarding(auth)).status).toBe(403);
  });
});

describe("skipping a step", () => {
  const skip = (auth: { Authorization: string }, step: string, target = app) =>
    request(target).post(`/api/onboarding/steps/${step}/skip`).set(auth);
  const skippedOf = async (auth: { Authorization: string }, target = app) =>
    (await onboarding(auth, target)).body.steps.filter((step: { skipped: boolean }) => step.skipped).map((step: { key: string }) => step.key);

  it("records a skip, keeps the step not done, and is idempotent", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });

    expect((await skip(auth, "kpi")).status).toBe(204);
    expect((await skip(auth, "kpi")).status).toBe(204);

    expect(await skippedOf(auth)).toEqual(["kpi"]);
    expect((await stepsOf(auth)).kpi).toBe(false);
    expect(await prisma.onboardingSkip.count()).toBe(1);
  });

  it("skips the bot step when the bot is offered", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });

    expect((await skip(auth, "telegram", withBot)).status).toBe(204);

    expect(await skippedOf(auth, withBot)).toEqual(["telegram"]);
  });

  it("answers 404 for a step outside the caller's list and stores nothing", async () => {
    const { auth } = await signInAs("Manager", { role: "MANAGER" });

    expect((await skip(auth, "kpi")).status).toBe(404);
    expect((await skip(auth, "telegram")).status).toBe(404);
    expect((await skip(auth, "nonsense")).status).toBe(404);
    expect(await prisma.onboardingSkip.count()).toBe(0);
  });

  it("reports a step as done, not skipped, once the data shows it done", async () => {
    const { auth, user } = await signInAs("Admin", { role: "ADMIN" });
    await skip(auth, "project");
    await seedProject(user.id, "Acme");

    expect(await skippedOf(auth)).toEqual([]);
    expect((await stepsOf(auth)).project).toBe(true);
  });

  it("keeps a skip to the membership that made it", async () => {
    const first = await signInAs("Admin", { role: "ADMIN" });
    const second = await signInAs("Second admin", { role: "ADMIN" });

    await skip(first.auth, "kpi");

    expect(await skippedOf(first.auth)).toEqual(["kpi"]);
    expect(await skippedOf(second.auth)).toEqual([]);
  });

  it("works while the trial has ended", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });
    await prisma.organization.update({
      where: { id: (await currentOrg()).id },
      data: { tariff: "TRIAL", trialEndsAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });

    expect((await skip(auth, "kpi")).status).toBe(204);
  });

  it("is refused for a signed-out caller and for the platform administrator", async () => {
    expect((await request(app).post("/api/onboarding/steps/kpi/skip")).status).toBe(401);
    const platform = await signInAsPlatformAdmin();
    expect((await skip(platform.auth, "kpi")).status).toBe(403);
  });
});

describe("opening a step", () => {
  const open = (auth: { Authorization: string }, step: string) =>
    request(app).post(`/api/onboarding/steps/${step}/open`).set(auth);

  it("records the first open and keeps it", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });

    expect((await open(auth, "client")).status).toBe(204);
    const first = await prisma.onboardingStepOpen.findFirstOrThrow();
    expect((await open(auth, "client")).status).toBe(204);

    const rows = await prisma.onboardingStepOpen.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.openedAt).toEqual(first.openedAt);
  });

  it("answers 404 for a step outside the caller's list and stores nothing", async () => {
    const { auth } = await signInAs("Manager", { role: "MANAGER" });

    expect((await open(auth, "kpi")).status).toBe(404);
    expect((await open(auth, "nonsense")).status).toBe(404);
    expect(await prisma.onboardingStepOpen.count()).toBe(0);
  });
});
