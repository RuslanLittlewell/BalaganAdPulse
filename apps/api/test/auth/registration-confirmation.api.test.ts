import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { LogMailTransport, type MailMessage } from "../../src/shared/infrastructure/mail.js";
import { resetIdentityRateLimits } from "../../src/modules/identity/presentation/http/identity-http.js";
import { resetDb } from "../helpers/db.js";
import { createInvite } from "../helpers/auth.js";
import { confirmationTokenOf } from "../helpers/registration.js";

const app = createApp();
const account = {
  name: "Buyer", email: "buyer@acme.com", password: "hunter2hunter2", telegram: "@buyer", inviteCode: "invite-first",
};
let sent: MailMessage[] = [];

beforeEach(async () => {
  await resetDb();
  resetIdentityRateLimits();
  await createInvite("invite-first");
  await createInvite("invite-second");
  sent = [];
  vi.spyOn(LogMailTransport.prototype, "send").mockImplementation(async (message) => { sent.push(message); });
});
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => { await prisma.$disconnect(); });

const ask = (body: Record<string, unknown> = {}) => request(app).post("/api/auth/register").send({ ...account, ...body });
const confirm = (token: string) => request(app).post(`/api/auth/register/confirm/${token}`);
const linkFor = async (body: Record<string, unknown> = {}) => {
  const before = sent.length;
  expect((await ask(body)).status).toBe(202);
  await vi.waitFor(() => expect(sent.length).toBe(before + 1));
  return confirmationTokenOf(sent[before]);
};

describe("POST /api/auth/register", () => {
  it("accepts a valid registration, mails a link and creates nothing yet", async () => {
    const res = await ask();

    expect(res.status).toBe(202);
    expect(res.body).toEqual({});
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].to).toBe(account.email);
    expect(sent[0].text).toMatch(/^http:\/\/localhost:5173\/registration\/confirm\/[0-9a-f]{64}$/m);
    expect(sent[0].text).toContain("24 часа");
    expect(await prisma.user.count({ where: { email: account.email } })).toBe(0);
    expect((await prisma.invite.findFirstOrThrow({ where: { code: "invite-first" } })).usedAt).toBeNull();
  });

  it("keeps hashes only, never the token or the password", async () => {
    const token = await linkFor();
    const stored = JSON.stringify(await prisma.pendingRegistration.findMany());
    expect(stored).not.toContain(token);
    expect(stored).not.toContain(account.password);
  });

  it("refuses what it refused before, and mails nothing", async () => {
    expect((await ask({ email: "a@acme.com", inviteCode: "nope" })).status).toBe(403);
    expect((await ask({ email: "b@acme.com", password: "short" })).status).toBe(400);
    expect((await ask({ email: "c@acme.com", telegram: "" })).status).toBe(400);
    await prisma.user.create({ data: { name: "Taken", email: account.email, passwordHash: "x" } });
    expect((await ask()).status).toBe(409);
    expect(sent).toEqual([]);
    expect(await prisma.pendingRegistration.count()).toBe(0);
  });

  it("replaces the older link when the same email asks again", async () => {
    const first = await linkFor();
    const second = await linkFor();

    expect((await confirm(first)).status).toBe(404);
    expect((await confirm(second)).status).toBe(201);
    expect(await prisma.pendingRegistration.count()).toBe(0);
  });

  it("accepts at most three requests for one email in an hour", async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt += 1) statuses.push((await ask()).status);
    expect(statuses).toEqual([202, 202, 202, 429]);
  });
});

describe("a registration link", () => {
  it("passes the check while it works", async () => {
    const token = await linkFor();
    expect((await request(app).get(`/api/auth/register/confirm/${token}`)).status).toBe(204);
  });

  it("creates the account, spends the invitation and signs in", async () => {
    const res = await confirm(await linkFor());

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    const user = await prisma.user.findFirstOrThrow({ where: { email: account.email } });
    expect(user).toMatchObject({ name: "Buyer", telegram: "buyer" });
    expect((await prisma.invite.findFirstOrThrow({ where: { code: "invite-first" } })).usedAt).not.toBeNull();
    expect(await prisma.membership.count({ where: { userId: user.id } })).toBe(1);
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${res.body.accessToken}`);
    expect(me.status).toBe(200);
    expect((res.headers["set-cookie"] as unknown as string[]).length).toBeGreaterThan(0);
  });

  it("works only once", async () => {
    const token = await linkFor();
    expect((await confirm(token)).status).toBe(201);
    expect((await confirm(token)).status).toBe(404);
    expect((await request(app).get(`/api/auth/register/confirm/${token}`)).status).toBe(404);
  });

  it("stops working after a day", async () => {
    const token = await linkFor();
    await prisma.pendingRegistration.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await confirm(token)).status).toBe(404);
    expect(await prisma.user.count({ where: { email: account.email } })).toBe(0);
  });

  it("is refused when the invitation was used meanwhile", async () => {
    const token = await linkFor();
    await prisma.invite.updateMany({ where: { code: "invite-first" }, data: { usedAt: new Date() } });
    expect((await confirm(token)).status).toBe(404);
    expect(await prisma.user.count({ where: { email: account.email } })).toBe(0);
  });

  it("is refused when the email was registered meanwhile", async () => {
    const token = await linkFor();
    await prisma.user.create({ data: { name: "Taken", email: account.email, passwordHash: "x" } });
    expect((await confirm(token)).status).toBe(404);
    expect((await prisma.invite.findFirstOrThrow({ where: { code: "invite-first" } })).usedAt).toBeNull();
  });

  it("creates exactly one account when two requests race", async () => {
    const token = await linkFor();
    const answers = await Promise.all([confirm(token), confirm(token)]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 404]);
    expect(await prisma.user.count({ where: { email: account.email } })).toBe(1);
  });

  it("does not take the invitation before it is confirmed", async () => {
    const first = await linkFor();
    const other = await linkFor({ email: "other@acme.com" });
    expect((await confirm(first)).status).toBe(201);
    expect((await confirm(other)).status).toBe(404);
  });
});

describe("registering as a client", () => {
  it("creates the client and the first project at confirmation", async () => {
    const admin = await prisma.invite.findFirstOrThrow({ where: { code: "invite-first" } });
    await prisma.invite.update({ where: { id: admin.id }, data: { registrationType: "CLIENT", role: null } });
    const body = {
      client: { name: "Клиника", telegram: "@clinic" },
      project: { name: "Стоматология" },
    };
    expect(await prisma.client.count({ where: { name: "Клиника" } })).toBe(0);

    const token = await linkFor(body);
    expect(await prisma.client.count({ where: { name: "Клиника" } })).toBe(0);
    expect((await confirm(token)).status).toBe(201);

    const client = await prisma.client.findFirstOrThrow({ where: { name: "Клиника" } });
    expect(client.telegram).toBe("clinic");
    expect(await prisma.project.count({ where: { clientId: client.id, name: "Стоматология" } })).toBe(1);
  });

  it("refuses a client contact without a telegram handle", async () => {
    const res = await ask({ client: { name: "Клиника" }, project: { name: "Стоматология" } });
    expect(res.status).toBe(400);
  });
});

describe("without mail in production", () => {
  it("answers 503 and stores nothing", async () => {
    const { config } = await import("../../src/shared/infrastructure/config.js");
    expect(config.appUrl).not.toBeNull();
    const original = config.appUrl;
    (config as { appUrl: string | null }).appUrl = null;
    try {
      const unavailable = createApp();
      const res = await request(unavailable).post("/api/auth/register").send(account);
      expect(res.status).toBe(503);
      expect(await prisma.pendingRegistration.count()).toBe(0);
    } finally {
      (config as { appUrl: string | null }).appUrl = original;
    }
  });
});
