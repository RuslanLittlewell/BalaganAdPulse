import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { resetDb, seedProject } from "../helpers/db.js";
import { currentOrg, signInAs } from "../helpers/auth.js";
import { registerAccount } from "../helpers/registration.js";

const app = createApp();
let admin: { Authorization: string };
let projectId: string;

beforeEach(async () => {
  await resetDb();
  ({ auth: admin } = await signInAs("Admin", { role: "ADMIN" }));
  ({ projectId } = await seedProject("unused", "Invite project"));
});

afterAll(async () => { await prisma.$disconnect(); });

describe("typed invitation HTTP contracts", () => {
  it("creates client and employee invitations with backend registration URLs", async () => {
    const client = await request(app).post("/api/invites").set(admin).send({
      registrationType: "CLIENT",
    });
    expect(client.status).toBe(201);
    expect(client.body).toMatchObject({ registrationType: "CLIENT", role: null, projectIds: [] });
    expect(client.body.code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
    expect(client.body.registrationUrl).toBe(`/registration/${client.body.code}`);

    const employee = await request(app).post("/api/invites").set(admin).send({
      registrationType: "EMPLOYEE",
      role: "MANAGER",
      projectIds: [projectId],
    });
    expect(employee.status).toBe(201);
    expect(employee.body).toMatchObject({
      registrationType: "EMPLOYEE", role: "MANAGER", projectIds: [projectId],
    });
  });

  it("validates fields according to registration type", async () => {
    expect((await request(app).post("/api/invites").set(admin).send({
      registrationType: "CLIENT", role: "GUEST",
    })).status).toBe(400);
    expect((await request(app).post("/api/invites").set(admin).send({
      registrationType: "EMPLOYEE", role: "GUEST", projectIds: [],
    })).status).toBe(400);
  });

  it("enrols a manager invited without projects, holding no grants", async () => {
    const created = await request(app).post("/api/invites").set(admin)
      .send({ registrationType: "EMPLOYEE", role: "MANAGER" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ role: "MANAGER", projectIds: [] });

    const registered = await registerAccount(app, {
      name: "Олег", email: "oleg@agency.by", password: "hunter2hunter2",
      inviteCode: created.body.code,
    });

    expect(registered.status).toBe(201);
    const user = await prisma.user.findFirstOrThrow({ where: { email: "oleg@agency.by" } });
    const membership = await prisma.membership.findFirstOrThrow({ where: { userId: user.id } });
    expect(membership).toMatchObject({ role: "MANAGER", orgId: (await currentOrg()).id });
    expect(await prisma.clientAccess.count({ where: { membershipId: membership.id } })).toBe(0);
  });

  it("lists only pending invitations and filters by registration type", async () => {
    const org = await currentOrg();
    await prisma.invite.createMany({ data: [
      { orgId: org.id, code: "CLENTABC", registrationType: "CLIENT", role: null },
      { orgId: org.id, code: "REVOKEDA", registrationType: "CLIENT", role: null, revokedAt: new Date() },
      { orgId: org.id, code: "USEDABCD", registrationType: "CLIENT", role: null, usedAt: new Date() },
      { orgId: org.id, code: "EXPRDABC", registrationType: "CLIENT", role: null, expiresAt: new Date(Date.now() - 1) },
    ] });

    const response = await request(app).get("/api/invites?registrationType=CLIENT").set(admin);
    expect(response.status).toBe(200);
    expect(response.body.map((invite: { code: string }) => invite.code)).toEqual(["CLENTABC"]);
    expect(await prisma.invite.count({ where: { orgId: org.id } })).toBe(4);
  });
});

describe("GET /api/registration/:code", () => {
  it("is public and returns the registration type and no address for an unbound code", async () => {
    const org = await currentOrg();
    await prisma.invite.create({
      data: { orgId: org.id, code: "PUBLCAAB", registrationType: "CLIENT", role: null },
    });
    const response = await request(app).get("/api/registration/PUBLCAAB");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ registrationType: "CLIENT", email: null });
  });

  it("names the address a bound code is for, and nothing else about it", async () => {
    const org = await currentOrg();
    await prisma.invite.create({
      data: {
        orgId: org.id, code: "BNDXAAB2", registrationType: "EMPLOYEE", role: "ADMIN",
        email: "owner@acme.com",
      },
    });
    const response = await request(app).get("/api/registration/BNDXAAB2");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ registrationType: "EMPLOYEE", email: "owner@acme.com" });
  });

  it.each([
    ["unknown", "ZZYYXXWW", {}],
    ["revoked", "REVKEDAB", { revokedAt: new Date() }],
    ["used", "USEDABCD", { usedAt: new Date() }],
    ["expired", "EXPRDABC", { expiresAt: new Date(Date.now() - 1) }],
  ])("returns one response for %s codes", async (_label, code, lifecycle) => {
    if (_label !== "unknown") {
      await prisma.invite.create({
        data: {
          orgId: (await currentOrg()).id,
          code,
          registrationType: "CLIENT",
          role: null,
          ...lifecycle,
        },
      });
    }
    const response = await request(app).get(`/api/registration/${code}`);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: "Invalid invite code" } });
  });

  it.each([
    ["the wrong length", "SHORT"],
    ["a character outside the alphabet", "REVOKEDA"],
    ["lowercase", "abcdefgh"],
  ])("returns the same response for a code with %s", async (_label, code) => {
    const response = await request(app).get(`/api/registration/${code}`);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: "Invalid invite code" } });
  });

  it("rate limits repeated public lookups", async () => {
    let status = 0;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      status = (await request(app).get("/api/registration/PRBEABCD")).status;
      if (status === 429) break;
    }
    expect(status).toBe(429);
  });
});

describe("inviting somebody to an existing client, over HTTP", () => {
  it("creates one against the client it names", async () => {
    const client = await prisma.client.create({
      data: { name: "Клиника", orgId: (await currentOrg()).id },
    });

    const created = await request(app).post("/api/invites").set(admin)
      .send({ registrationType: "CLIENT_STAFF", clientId: client.id });

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      registrationType: "CLIENT_STAFF", clientId: client.id, role: null, projectIds: [],
    });
  });

  it("400s one that names no client", async () => {
    expect((await request(app).post("/api/invites").set(admin)
      .send({ registrationType: "CLIENT_STAFF" })).status).toBe(400);
  });

  it("400s a role or projects on it", async () => {
    const client = await prisma.client.create({
      data: { name: "Клиника", orgId: (await currentOrg()).id },
    });

    expect((await request(app).post("/api/invites").set(admin).send({
      registrationType: "CLIENT_STAFF", clientId: client.id, role: "MANAGER",
    })).status).toBe(400);
  });

  it("400s a client named on the other two kinds", async () => {
    const client = await prisma.client.create({
      data: { name: "Клиника", orgId: (await currentOrg()).id },
    });

    expect((await request(app).post("/api/invites").set(admin).send({
      registrationType: "CLIENT", clientId: client.id,
    })).status).toBe(400);
  });

  it("joins the client when it is redeemed", async () => {
    const client = await prisma.client.create({
      data: { name: "Клиника", orgId: (await currentOrg()).id },
    });
    const project = await prisma.project.create({
      data: { clientId: client.id, name: "Стоматология", position: 0 },
    });
    const created = await request(app).post("/api/invites").set(admin)
      .send({ registrationType: "CLIENT_STAFF", clientId: client.id });

    const registered = await registerAccount(app, {
      name: "Мария", email: "maria@clinic.by", password: "hunter2hunter2",
      inviteCode: created.body.code,
    });

    expect(registered.status).toBe(201);
    const user = await prisma.user.findFirstOrThrow({ where: { email: "maria@clinic.by" } });
    const membership = await prisma.membership.findFirstOrThrow({ where: { userId: user.id } });
    expect(membership.role).toBe("CLIENT");
    expect(await prisma.clientAccess.findMany({ where: { membershipId: membership.id }, select: { clientId: true, projectId: true } }))
      .toEqual([{ clientId: client.id, projectId: null }]);

    const later = await prisma.project.create({ data: { clientId: client.id, name: "Ортодонтия", position: 1 } });
    const auth = { Authorization: `Bearer ${registered.body.accessToken}` };
    const names = (await request(app).get("/api/projects").set(auth)).body.map((row: { name: string }) => row.name);
    expect(names.sort()).toEqual([project.name, later.name].sort());
  });
});
