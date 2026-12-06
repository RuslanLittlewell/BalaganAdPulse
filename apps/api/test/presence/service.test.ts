import { describe, expect, it, vi } from "vitest";
import {
  createPresenceRegistry,
  createPresenceService,
  type PresencePerson,
} from "../../src/modules/presence/index.js";
import type { ActorContext } from "../../src/shared/application/index.js";

const WINDOW_MS = 5 * 60_000;
const START = Date.parse("2026-10-20T07:00:00Z");

const actor: ActorContext = { userId: "u1", membershipId: "m1", orgId: "org1", role: "MANAGER" };

function setup(record?: (userId: string, at: Date) => Promise<void>) {
  let now = START;
  const registry = createPresenceRegistry({ now: () => now, windowMs: WINDOW_MS });
  const joined: [PresencePerson, Date][] = [];
  const left: [PresencePerson, Date][] = [];
  const stored: [string, Date][] = [];
  const service = createPresenceService({
    registry,
    activity: { record: record ?? (async (userId, at) => { stored.push([userId, at]); }) },
    profiles: { describe: async () => ({ image: null, clientIds: [] }) },
    announce: {
      joined: (person, at) => { joined.push([person, at]); },
      left: (person, at) => { left.push([person, at]); },
    },
    clock: { now: () => new Date(now) },
  });
  return { service, registry, joined, left, stored, pass: (ms: number) => { now += ms; } };
}

describe("dating arrivals and departures", () => {
  it("dates an arrival at the request that brought the member back", async () => {
    const { service, joined } = setup();

    service.touch(actor, "Мария");

    await vi.waitFor(() => expect(joined).toHaveLength(1));
    expect(joined[0]![0]).toMatchObject({ userId: "u1", membershipId: "m1", name: "Мария" });
    expect(joined[0]![1]).toEqual(new Date(START));
  });

  it("dates a lapse at the last request, not at the sweep that noticed it", async () => {
    const { service, left, joined, pass } = setup();
    service.touch(actor, "Мария");
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    pass(2 * 60_000);
    service.touch(actor, "Мария");

    pass(WINDOW_MS + 30_000);
    service.sweep();

    expect(left.map(([person, at]) => [person.userId, at])).toEqual([["u1", new Date(START + 2 * 60_000)]]);
  });

  it("dates a sign-out at that moment", async () => {
    const { service, left, joined, pass } = setup();
    service.touch(actor, "Мария");
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    pass(60_000);

    service.leave("u1");
    service.leave("u1");

    expect(left.map(([, at]) => at)).toEqual([new Date(START + 60_000)]);
  });
});

describe("storing the last activity", () => {
  it("stores an arrival at the request that brought the person online", async () => {
    const { service, stored } = setup();

    service.touch(actor, "Мария");

    await vi.waitFor(() => expect(stored).toEqual([["u1", new Date(START)]]));
  });

  it("writes nothing for the requests of a person who is already online", async () => {
    const { service, stored, joined, pass } = setup();
    service.touch(actor, "Мария");
    await vi.waitFor(() => expect(joined).toHaveLength(1));

    for (let request = 0; request < 20; request += 1) {
      pass(5_000);
      service.touch(actor, "Мария");
    }

    expect(stored).toHaveLength(1);
  });

  it("stores the last request when the window expires", async () => {
    const { service, stored, joined, pass } = setup();
    service.touch(actor, "Мария");
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    pass(2 * 60_000);
    service.touch(actor, "Мария");

    pass(WINDOW_MS + 30_000);
    service.sweep();

    expect(stored.at(-1)).toEqual(["u1", new Date(START + 2 * 60_000)]);
  });

  it("stores the last request when the person signs out", async () => {
    const { service, stored, joined, pass } = setup();
    service.touch(actor, "Мария");
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    pass(90_000);
    service.touch(actor, "Мария");
    pass(60_000);

    service.leave("u1");

    expect(stored.at(-1)).toEqual(["u1", new Date(START + 90_000)]);
  });

  it("stores the last request of everyone still online when the server stops", async () => {
    const { service, stored, joined, pass } = setup();
    service.touch(actor, "Мария");
    service.touch({ ...actor, userId: "u2", membershipId: "m2" }, "Олег");
    await vi.waitFor(() => expect(joined).toHaveLength(2));
    pass(45_000);
    service.touch(actor, "Мария");
    pass(10_000);
    stored.length = 0;

    await service.flush();

    expect(stored.sort()).toEqual([["u1", new Date(START + 45_000)], ["u2", new Date(START)]]);
  });

  it("carries on when storing fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { service, joined, left, pass } = setup(async () => { throw new Error("database is down"); });

    service.touch(actor, "Мария");
    await vi.waitFor(() => expect(joined).toHaveLength(1));
    pass(WINDOW_MS + 30_000);
    service.sweep();
    await expect(service.flush()).resolves.toBeUndefined();

    expect(left).toHaveLength(1);
    await vi.waitFor(() => expect(error).toHaveBeenCalled());
    error.mockRestore();
  });
});
