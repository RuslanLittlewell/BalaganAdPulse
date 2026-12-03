import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/composition/app.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { PrismaSignIns } from "../../src/modules/integrations/infrastructure/prisma-sign-ins.js";
import { resetDb, seedProject } from "../helpers/db.js";
import { signInAs } from "../helpers/auth.js";

const app = createApp();
const MISSING = "00000000-0000-4000-8000-000000000000";
let auth: { Authorization: string };
let projectId: string;
let userId: string;
const base = () => `/api/projects/${projectId}/integrations`;
const soon = () => new Date(Date.now() + 60_000);

beforeEach(async () => {
  await resetDb();
  const member = await signInAs();
  ({ auth } = member);
  userId = member.user.id;
  ({ projectId } = await seedProject(userId));
});
afterAll(() => prisma.$disconnect());

describe("Yandex connections over HTTP", () => {
  it("report that Yandex is not configured when the server has no Yandex client", async () => {
    const res = await request(app).post(`${base()}/yandex/authorize`).set(auth).send({});
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ code: "CONFIGURATION" }]);
  });

  it("need a session to start, to list accounts and to connect", async () => {
    expect((await request(app).post(`${base()}/yandex/authorize`).send({})).status).toBe(401);
    expect((await request(app).get(`${base()}/yandex/accounts?authorization=${MISSING}`)).status).toBe(401);
    expect((await request(app).post(`${base()}/yandex`).send({ authorization: MISSING })).status).toBe(401);
  });

  it("refuse a login Yandex would not issue", async () => {
    const res = await request(app).post(`${base()}/yandex`).set(auth).send({ authorization: MISSING, accountId: "not a login" });
    expect(res.status).toBe(400);
  });

  it("are listed with their provider and never with the credential", async () => {
    await prisma.projectIntegration.create({
      data: { projectId, provider: "YANDEX", accountId: "shop-one", loginCustomerId: "balagan-agency", currency: "RUB", timezone: "Europe/Moscow", encryptedToken: "sealed-credential", revision: "v1", nextDailyAt: new Date() },
    });

    const res = await request(app).get(base()).set(auth);

    expect(res.body).toEqual([expect.objectContaining({ provider: "YANDEX", accountId: "shop-one" })]);
    expect(JSON.stringify(res.body)).not.toContain("sealed-credential");
  });
});

describe("the Yandex callback", () => {
  it("needs no session and sends a stranger to the project list as failed", async () => {
    const res = await request(app).get("/api/integrations/yandex/callback?state=forged&code=secret-code");
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/\/projects\?yandex=failed$/);
    expect(res.headers.location).not.toContain("secret-code");
  });

  it("sends a refusal at Yandex back to the project that asked, and spends the sign-in", async () => {
    const opened = await new PrismaSignIns(prisma, "YANDEX").open({ projectId, userId, integrationId: null, purpose: "ADS" }, new Date(), soon());

    const res = await request(app).get(`/api/integrations/yandex/callback?state=${opened.id}&error=access_denied`);

    expect(res.headers.location).toMatch(new RegExp(`/projects/${projectId}\\?yandex=failed$`));
    expect(await prisma.oAuthSignIn.findUnique({ where: { id: opened.id } })).toBeNull();
  });

  it("cannot finish a Google sign-in, and Google's callback cannot finish a Yandex one", async () => {
    const google = await new PrismaSignIns(prisma, "GOOGLE").open({ projectId, userId, integrationId: null, purpose: "ADS" }, new Date(), soon());
    const yandex = await new PrismaSignIns(prisma, "YANDEX").open({ projectId, userId, integrationId: null, purpose: "ADS" }, new Date(), soon());

    const throughYandex = await request(app).get(`/api/integrations/yandex/callback?state=${google.id}&error=access_denied`);
    const throughGoogle = await request(app).get(`/api/integrations/google/callback?state=${yandex.id}&error=access_denied`);

    expect(throughYandex.headers.location).toMatch(/\/projects\?yandex=failed$/);
    expect(throughGoogle.headers.location).toMatch(/\/projects\?google=failed$/);
    expect(await prisma.oAuthSignIn.count({ where: { id: { in: [google.id, yandex.id] } } })).toBe(2);
  });
});

describe("pending sign-ins", () => {
  it("are kept per provider", async () => {
    const yandexSignIns = new PrismaSignIns(prisma, "YANDEX");
    const googleSignIns = new PrismaSignIns(prisma, "GOOGLE");
    const now = new Date();
    const opened = await yandexSignIns.open({ projectId, userId, integrationId: null, purpose: "ADS" }, now, soon());

    expect(await googleSignIns.read(opened.id, now)).toBeNull();
    expect(await googleSignIns.grant(opened.id, "enc", now, soon())).toBe(false);
    await googleSignIns.close(opened.id);
    expect(await yandexSignIns.read(opened.id, now)).toMatchObject({ id: opened.id, encryptedCredential: null });
    expect((await prisma.oAuthSignIn.findUniqueOrThrow({ where: { id: opened.id } })).provider).toBe("YANDEX");
  });
});
