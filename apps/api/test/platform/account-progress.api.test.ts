import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { createContainer } from "../../src/composition/create-container.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { resetDb, seedProject } from "../helpers/db.js";
import { currentOrg, signInAs, signInAsPlatformAdmin } from "../helpers/auth.js";

const container = createContainer();
const app = createApp({ container });
const ORGANIZATIONS = "/api/platform/organizations";

beforeEach(async () => {
  await resetDb();
  container.presence.clear();
});
afterAll(async () => { await prisma.$disconnect(); });

async function listed() {
  const { auth } = await signInAsPlatformAdmin();
  const res = await request(app).get(ORGANIZATIONS).set(auth).expect(200);
  return res.body as {
    id: string;
    onboarding: { steps: { key: string; done: boolean; skipped: boolean }[] };
    lastActiveAt: string | null;
  }[];
}

const ofCurrent = async () => {
  const id = (await currentOrg()).id;
  return (await listed()).find((organization) => organization.id === id)!;
};

const doneKeys = (organization: { onboarding: { steps: { key: string; done: boolean }[] } }) =>
  organization.onboarding.steps.filter((step) => step.done).map((step) => step.key);

describe("the onboarding tracker in the organization list", () => {
  it("shows a fresh organization with nothing done", async () => {
    await signInAs("Admin", { role: "ADMIN" });

    const organization = await ofCurrent();

    expect(organization.onboarding.steps.map((step) => step.key))
      .toEqual(["client", "project", "adAccount", "team", "kpi"]);
    expect(doneKeys(organization)).toEqual([]);
    expect(organization.lastActiveAt).toBeNull();
  });

  it("ticks the steps from the organization's data", async () => {
    const { user } = await signInAs("Admin", { role: "ADMIN" });
    const { projectId } = await seedProject(user.id, "Acme");
    await prisma.projectIntegration.create({
      data: { projectId, accountId: "111", currency: "BYN", timezone: "UTC", encryptedToken: "enc", revision: "v1", nextDailyAt: new Date() },
    });
    await signInAs("Colleague", { role: "MANAGER" });
    await prisma.organization.update({
      where: { id: (await currentOrg()).id }, data: { kpiMetric: "CONVERSIONS", kpiTarget: 100 },
    });

    expect(doneKeys(await ofCurrent())).toEqual(["client", "project", "adAccount", "team", "kpi"]);
  });

  it("counts a pending employee invitation as the team step", async () => {
    await signInAs("Admin", { role: "ADMIN" });
    await prisma.invite.create({
      data: { orgId: (await currentOrg()).id, code: "TEAM-1", registrationType: "EMPLOYEE", role: "MANAGER", expiresAt: null },
    });

    expect(doneKeys(await ofCurrent())).toEqual(["team"]);
  });

  it("keeps the team step on a single-user tariff", async () => {
    await signInAs("Admin", { role: "ADMIN" });
    await prisma.organization.update({ where: { id: (await currentOrg()).id }, data: { tariff: "SOLO" } });

    const keys = (await ofCurrent()).onboarding.steps.map((step) => step.key);

    expect(keys).toContain("team");
    expect(keys).toHaveLength(5);
  });

  describe("skipped steps", () => {
    const skippedKeys = async () => (await ofCurrent()).onboarding.steps.filter((step) => step.skipped).map((step) => step.key);

    it("marks a step an administrator skipped and still counts it as not done", async () => {
      const { membership } = await signInAs("Admin", { role: "ADMIN" });
      await prisma.onboardingSkip.create({ data: { membershipId: membership!.id, step: "kpi" } });

      expect(await skippedKeys()).toEqual(["kpi"]);
      expect(doneKeys(await ofCurrent())).not.toContain("kpi");
    });

    it("marks a step when any one of two administrators skipped it", async () => {
      const first = await signInAs("Admin", { role: "ADMIN" });
      await signInAs("Second admin", { role: "ADMIN" });
      await prisma.onboardingSkip.create({ data: { membershipId: first.membership!.id, step: "project" } });

      expect(await skippedKeys()).toEqual(["project"]);
    });

    it("ignores a skip by a manager", async () => {
      await signInAs("Admin", { role: "ADMIN" });
      const manager = await signInAs("Manager", { role: "MANAGER" });
      await prisma.onboardingSkip.create({ data: { membershipId: manager.membership!.id, step: "kpi" } });

      expect(await skippedKeys()).toEqual([]);
    });

    it("clears the mark once the step is done", async () => {
      const { membership, user } = await signInAs("Admin", { role: "ADMIN" });
      await prisma.onboardingSkip.create({ data: { membershipId: membership!.id, step: "project" } });
      await seedProject(user.id, "Acme");

      expect(await skippedKeys()).toEqual([]);
      expect(doneKeys(await ofCurrent())).toContain("project");
    });
  });

  it("leaves the Telegram step out while the bot is not configured", async () => {
    const { membership } = await signInAs("Admin", { role: "ADMIN" });
    await prisma.telegramLink.create({ data: { membershipId: membership!.id, chatId: 1 } });

    const keys = (await ofCurrent()).onboarding.steps.map((step) => step.key);

    expect(keys).not.toContain("telegram");
  });
});

describe("the last activity in the organization list", () => {
  it("takes the latest stored moment of any active member", async () => {
    const { user } = await signInAs("Admin", { role: "ADMIN" });
    const { user: other } = await signInAs("Colleague", { role: "MANAGER" });
    const { user: gone } = await signInAs("Gone", { role: "MANAGER", status: "SUSPENDED" });
    await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date("2026-12-01T10:00:00Z") } });
    await prisma.user.update({ where: { id: other.id }, data: { lastActiveAt: new Date("2026-12-05T09:30:00Z") } });
    await prisma.user.update({ where: { id: gone.id }, data: { lastActiveAt: new Date("2026-12-06T09:30:00Z") } });

    expect((await ofCurrent()).lastActiveAt).toBe("2026-12-05T09:30:00.000Z");
  });

  it("shows the time of the latest request for a member who is online", async () => {
    const { user, auth } = await signInAs("Admin", { role: "ADMIN" });
    await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date("2026-01-01T00:00:00Z") } });
    const before = Date.now();

    await request(app).get("/api/clients").set(auth).expect(200);
    await vi.waitFor(() => expect(container.presence.list()).toHaveLength(1));

    const shown = Date.parse((await ofCurrent()).lastActiveAt!);
    expect(shown).toBeGreaterThanOrEqual(before);
  });

  it("stores the moment when a member comes online and keeps Membership.updatedAt as it was", async () => {
    const { user, auth, membership } = await signInAs("Admin", { role: "ADMIN" });

    await request(app).get("/api/auth/me").set(auth).expect(200);

    await vi.waitFor(async () => {
      expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).lastActiveAt).not.toBeNull();
    });
    const after = await prisma.membership.findUniqueOrThrow({ where: { id: membership!.id } });
    expect(after.updatedAt).toEqual(membership!.updatedAt);
  });

  it("stores nothing for an anonymous request", async () => {
    const { user } = await signInAs("Admin", { role: "ADMIN" });

    await request(app).get("/api/auth/me").expect(401);

    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).lastActiveAt).toBeNull();
  });
});

describe("who sees the activity and the progress", () => {
  it("keeps them out of the member's own session and the member list", async () => {
    const { user, auth } = await signInAs("Admin", { role: "ADMIN" });
    await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });

    const me = await request(app).get("/api/auth/me").set(auth).expect(200);
    const members = await request(app).get("/api/members").set(auth).expect(200);

    for (const body of [me.body, members.body]) {
      const text = JSON.stringify(body);
      expect(text).not.toContain("lastActiveAt");
      expect(text).not.toContain("onboarding");
    }
  });

  it("refuses the list to a caller who is not the platform administrator", async () => {
    const { auth } = await signInAs("Admin", { role: "ADMIN" });

    const res = await request(app).get(ORGANIZATIONS).set(auth);

    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toContain("lastActiveAt");
  });
});
