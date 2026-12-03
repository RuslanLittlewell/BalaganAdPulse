import { describe, expect, it, vi } from "vitest";
import type { ActorContext } from "../../src/shared/application/index.js";
import { createAdSignInUseCases, YANDEX_DIRECT } from "../../src/modules/integrations/application/ad-sign-in-use-cases.js";
import type { SignInRecord } from "../../src/modules/integrations/application/sign-ins.js";
import { ProviderError, type Integration } from "../../src/modules/integrations/domain/integration.js";
import { unlimitedTariffs } from "../helpers/tariffs.js";

const NOW = new Date("2026-11-24T06:00:00Z");
const admin: ActorContext = { userId: "u1", membershipId: "m1", orgId: "o1", role: "ADMIN" };
const client: ActorContext = { ...admin, userId: "u3", membershipId: "m3", role: "CLIENT" };
const project = { id: "p1", clientId: "c1", budgetCurrency: null as string | null };

const integration = (over: Partial<Integration> = {}): Integration => ({
  id: "i1", projectId: "p1", provider: "YANDEX", loginCustomerId: "balagan-agency", accountId: "shop-one", currency: "RUB", timezone: "Europe/Moscow",
  leadsEnabled: false, encryptedToken: "enc(old)", revision: "v1", status: "AUTH_REQUIRED", lastSuccessAt: null, lastError: "TOKEN",
  nextDailyAt: NOW, queuedAt: null, retryCount: 0, leaseOwner: null, leaseUntil: null, leadsStatus: "WAITING",
  leadsCoveredUntil: null, leadsLastSuccessAt: null, leadsLastError: null, nextLeadsAt: NOW, leadsQueuedAt: null,
  nextSweepAt: null, leadsLeaseOwner: null, leadsLeaseUntil: null,
  ...over,
});

function fixture(options: { connected?: Integration[]; account?: () => Promise<{ accountId: string; currency: string; timezone: string }> } = {}) {
  const connected = [...(options.connected ?? [])];
  const signIns = new Map<string, SignInRecord & { expiresAt: Date }>();
  let sequence = 0;
  const repository = {
    list: vi.fn(async () => connected),
    read: vi.fn(async (_projectId: string, id: string) => connected.find((row) => row.id === id) ?? null),
    add: vi.fn(async (_c: unknown, data: Record<string, unknown>) => {
      const row = integration({ ...data, id: "new", status: "QUEUED", lastError: null } as Partial<Integration>);
      connected.push(row);
      return row;
    }),
    replace: vi.fn(async (_c: unknown, id: string, data: Record<string, unknown>) => {
      const row = integration({ ...data, id, status: "QUEUED", lastError: null } as Partial<Integration>);
      connected.splice(connected.findIndex((candidate) => candidate.id === id), 1, row);
      return row;
    }),
    holdsFigures: vi.fn(async () => false),
    adoptCurrency: vi.fn(async () => {}),
  };
  const yandex = {
    authorizeUrl: vi.fn((state: string) => `https://oauth.yandex.test/authorize?state=${state}`),
    redeem: vi.fn(async (code: string) => `credential(${code})`),
    accounts: vi.fn(async () => [
      { accountId: "shop-one", name: "Shop One", currency: "RUB", timezone: "Europe/Moscow", loginCustomerId: "balagan-agency" },
      { accountId: "shop-two", name: "Shop Two", currency: "RUB", timezone: "Europe/Moscow", loginCustomerId: "balagan-agency" },
    ]),
    account: vi.fn(options.account ?? (async (accountId: string) => ({ accountId, currency: "RUB", timezone: "Europe/Moscow" }))),
  };
  const audit = { append: vi.fn(async () => {}) };
  const service = createAdSignInUseCases(YANDEX_DIRECT, {
    repository: repository as never,
    cipher: { encrypt: (token: string) => `enc(${token})`, decrypt: (value: string) => value.replace(/^enc\((.*)\)$/, "$1") },
    projects: { findReachable: vi.fn(async (actor: ActorContext, id: string) => (id === "p1" && actor.orgId === "o1" ? project : null)) },
    clock: { now: () => NOW },
    unitOfWork: { run: async (work: (context: unknown) => unknown) => work({}) } as never,
    audit: audit as never,
    tariffs: unlimitedTariffs,
    access: yandex,
    signIns: {
      open: async (data, _now, expiresAt) => {
        const record = { id: `sign-in-${++sequence}`, encryptedCredential: null, ...data, expiresAt };
        signIns.set(record.id, record);
        return record;
      },
      read: async (id, now) => {
        const found = signIns.get(id);
        return found && found.expiresAt > now ? found : null;
      },
      grant: async (id, credential) => {
        const found = signIns.get(id);
        if (!found || found.encryptedCredential !== null) return false;
        signIns.set(id, { ...found, encryptedCredential: credential });
        return true;
      },
      close: async (id) => { signIns.delete(id); },
    },
  });
  const signedIn = async (integrationId: string | null = null) => {
    const { url } = await service.start(admin, "p1", integrationId);
    const state = new URL(url).searchParams.get("state")!;
    await service.complete({ state, code: "the-code" });
    return state;
  };
  return { service, repository, yandex, audit, signIns, signedIn };
}

describe("a Yandex sign-in", () => {
  it("offers the agency's clients the project does not hold yet", async () => {
    const d = fixture({ connected: [integration({ id: "i2", accountId: "shop-two", status: "SUCCESS" })] });
    const state = await d.signedIn();

    const { accounts } = await d.service.accounts(admin, "p1", state);

    expect(accounts).toEqual([{ accountId: "shop-one", name: "Shop One", currency: "RUB", timezone: "Europe/Moscow", loginCustomerId: "balagan-agency" }]);
    expect(d.yandex.accounts).toHaveBeenCalledWith("credential(the-code)");
  });

  it("connects the chosen client as a Yandex connection reached through the agency and queues its import", async () => {
    const d = fixture();
    const state = await d.signedIn();

    const { renewed, integration: saved } = await d.service.connect(admin, "p1", { authorization: state, accountId: "shop-one", loginCustomerId: "balagan-agency" });

    expect(renewed).toBe(false);
    expect(saved).toMatchObject({ provider: "YANDEX", accountId: "shop-one", status: "QUEUED" });
    expect(JSON.stringify(saved)).not.toContain("credential");
    expect(d.yandex.account).toHaveBeenCalledWith("shop-one", "balagan-agency", "credential(the-code)");
    expect(d.repository.add).toHaveBeenCalledWith({}, expect.objectContaining({
      provider: "YANDEX", accountId: "shop-one", loginCustomerId: "balagan-agency", encryptedToken: "enc(credential(the-code))", queuedAt: NOW,
    }), NOW);
    expect(d.audit.append).toHaveBeenCalledWith({}, expect.objectContaining({ summary: "Connected Yandex Direct account" }), admin);
  });

  it("renews the connection it was started for instead of adding another", async () => {
    const d = fixture({ connected: [integration()] });
    const state = await d.signedIn("i1");

    const { renewed } = await d.service.connect(admin, "p1", { authorization: state });

    expect(renewed).toBe(true);
    expect(d.repository.add).not.toHaveBeenCalled();
    expect(d.repository.replace).toHaveBeenCalledWith({}, "i1", expect.objectContaining({ encryptedToken: "enc(credential(the-code))" }), NOW);
    expect(d.audit.append).toHaveBeenCalledWith({}, expect.objectContaining({ summary: "Renewed Yandex Direct sign-in" }), admin);
  });

  it("cannot renew a connection of another provider", async () => {
    const d = fixture({ connected: [integration({ provider: "GOOGLE" })] });
    await expect(d.service.start(admin, "p1", "i1")).rejects.toMatchObject({ category: "not-found" });
  });

  it("refuses an account kept in conventional units and saves nothing", async () => {
    const d = fixture({ account: async () => { throw new ProviderError("UNITS", 0, "", "Yandex"); } });
    const state = await d.signedIn();

    await expect(d.service.connect(admin, "p1", { authorization: state, accountId: "shop-one", loginCustomerId: "balagan-agency" }))
      .rejects.toMatchObject({ category: "validation", details: [{ code: "UNITS" }] });
    expect(d.repository.add).not.toHaveBeenCalled();
  });

  it("refuses the same account under a login Yandex treats as the same", async () => {
    const d = fixture({ connected: [integration({ id: "i2", accountId: "ivan-petrov", status: "SUCCESS" })] });
    const state = await d.signedIn();

    await expect(d.service.connect(admin, "p1", { authorization: state, accountId: "ivan-petrov", loginCustomerId: null }))
      .rejects.toMatchObject({ category: "conflict" });
  });

  it("is not for customers, even on a project they reach", async () => {
    const d = fixture();
    await expect(d.service.start(client, "p1", null)).rejects.toMatchObject({ category: "forbidden" });
  });
});
