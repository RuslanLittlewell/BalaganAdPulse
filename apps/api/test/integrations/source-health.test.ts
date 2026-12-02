import { describe, expect, it } from "vitest";
import { sourceHealth } from "../../src/shared/domain/source-health.js";

const now = new Date("2026-12-02T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const base = { status: "SUCCESS", lastError: null, lastSuccessAt: hoursAgo(1), now };

describe("source health", () => {
  it("is green for fresh data and leads", () => {
    expect(sourceHealth({ ...base, lastSuccessAt: hoursAgo(5), leads: { status: "OK", lastSuccessAt: hoursAgo(0.3), lastError: null } }))
      .toEqual({ state: "GREEN", reason: null });
  });

  it("is green while the first update runs", () => {
    expect(sourceHealth({ status: "RUNNING", lastError: null, lastSuccessAt: null, now })).toEqual({ state: "GREEN", reason: null });
  });

  it("is yellow once data is more than 6 hours old", () => {
    expect(sourceHealth({ ...base, lastSuccessAt: hoursAgo(6.5) })).toEqual({ state: "YELLOW", reason: "STALE" });
    expect(sourceHealth({ ...base, lastSuccessAt: hoursAgo(5.9) }).state).toBe("GREEN");
  });

  it("is yellow when leads are more than 6 hours old", () => {
    expect(sourceHealth({ ...base, leads: { status: "OK", lastSuccessAt: hoursAgo(7), lastError: null } }))
      .toEqual({ state: "YELLOW", reason: "LEADS_STALE" });
  });

  it("is yellow when the account spent on all three days and no lead arrived", () => {
    expect(sourceHealth({ ...base, spendDays: 3, leadCount: 0 })).toEqual({ state: "YELLOW", reason: "NO_LEADS" });
    expect(sourceHealth({ ...base, spendDays: 3, leadCount: 1 }).state).toBe("GREEN");
    expect(sourceHealth({ ...base, spendDays: 2, leadCount: 0 }).state).toBe("GREEN");
  });

  it.each([
    [{ status: "AUTH_REQUIRED" }, "TOKEN"],
    [{ status: "ERROR", lastError: "TOKEN" }, "TOKEN"],
    [{ status: "ERROR", lastError: "ACCESS" }, "ACCESS"],
    [{ status: "ERROR", lastError: "PROVIDER" }, "ERROR"],
    [{ leads: { status: "ACCESS_REQUIRED", lastSuccessAt: null, lastError: "ACCESS" } }, "ACCESS"],
    [{ leads: { status: "ERROR", lastSuccessAt: null, lastError: null } }, "ERROR"],
  ])("is red for %j", (change, reason) => {
    expect(sourceHealth({ ...base, ...change })).toEqual({ state: "RED", reason });
  });

  it("puts a failure before staleness", () => {
    expect(sourceHealth({ ...base, status: "ERROR", lastError: "ACCESS", lastSuccessAt: hoursAgo(30) }).state).toBe("RED");
  });
});
