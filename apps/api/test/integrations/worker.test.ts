import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createImportWorker } from "../../src/modules/integrations/application/import-worker.js";
import { ProviderError, type Integration } from "../../src/modules/integrations/domain/integration.js";
import type { Snapshot } from "../../src/modules/integrations/domain/snapshot.js";
const now = new Date("2026-09-08T06:00:00Z");
const job: Integration = { id: "connection-1", provider: "META", loginCustomerId: null, projectId: "p", accountId: "123", encryptedToken: "encrypted", currency: "USD", timezone: "UTC", revision: "v1", status: "RUNNING", leaseOwner: "owner", leaseUntil: new Date(now.getTime() + 180_000), queuedAt: null, nextDailyAt: now, retryCount: 0, lastSuccessAt: null, lastError: null };
const data: Snapshot = { from: "2026-08-09", to: "2026-09-07", campaigns: [], adSets: [], ads: [], campaignMetrics: [], adSetMetrics: [], adMetrics: [] };
const dependencies = () => {
  const source = { snapshot: vi.fn().mockResolvedValue(data) };
  return {
  jobs: { claim: vi.fn().mockResolvedValueOnce(job).mockResolvedValue(null), renew: vi.fn().mockResolvedValue(true), complete: vi.fn().mockResolvedValue(true), fail: vi.fn().mockResolvedValue(undefined) },
  cipher: { encrypt: vi.fn(), decrypt: vi.fn().mockReturnValue("synthetic-secret") },
  provider: source, providers: { META: source }, clock: { now: () => now },
  leads: { link: vi.fn().mockResolvedValue(undefined) },
  imports: { finished: vi.fn() },
  };
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
it("processes startup work without waiting for the first minute", async () => {
  const d = dependencies();
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(d.provider.snapshot).toHaveBeenCalledWith(job, "synthetic-secret", now, expect.any(AbortSignal));
  expect(d.jobs.complete).toHaveBeenCalledWith(job, data, now);
  await worker.stop();
});
it("reports a finished import of the project, and nothing when the snapshot was not committed", async () => {
  const done = dependencies();
  const finishing = createImportWorker(done);
  finishing.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(done.imports.finished).toHaveBeenCalledWith("p");
  await finishing.stop();

  const lost = dependencies();
  lost.jobs.complete.mockResolvedValue(false);
  const losing = createImportWorker(lost);
  losing.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(lost.imports.finished).not.toHaveBeenCalled();
  await losing.stop();
});
it("renews long requests and drains an aborted request before stopping", async () => {
  const d = dependencies();
  let signal: AbortSignal | undefined;
  d.provider.snapshot.mockImplementation((_account, _token, _now, input: AbortSignal) => new Promise((_resolve, reject) => { signal = input; input.addEventListener("abort", () => reject(new Error("aborted"))); }));
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(d.jobs.renew).toHaveBeenCalled();
  await worker.stop();
  expect(signal?.aborted).toBe(true);
  expect(d.jobs.complete).not.toHaveBeenCalled();
  const calls = d.jobs.claim.mock.calls.length;
  await vi.advanceTimersByTimeAsync(120_000);
  expect(d.jobs.claim).toHaveBeenCalledTimes(calls);
});
it("records safe provider errors without committing a partial snapshot", async () => {
  const d = dependencies();
  d.provider.snapshot.mockRejectedValue(new ProviderError("TOKEN"));
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(d.jobs.fail).toHaveBeenCalledWith(job, expect.objectContaining({ code: "TOKEN" }), now);
  expect(d.jobs.complete).not.toHaveBeenCalled();
  await worker.stop();
});

it("reports the reason an unexpected failure was recorded as a provider error", async () => {
  const d = dependencies();
  const reported = vi.spyOn(console, "error").mockImplementation(() => {});
  d.jobs.complete.mockRejectedValue(new Error("adCreative is undefined"));
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);

  expect(d.jobs.fail).toHaveBeenCalledWith(job, expect.objectContaining({ code: "PROVIDER" }), now);
  expect(reported).toHaveBeenCalledWith(
    "META import of connection connection-1 failed unexpectedly:",
    "adCreative is undefined",
  );
  await worker.stop();
  reported.mockRestore();
});

it("reports what the provider answered when it records a provider failure", async () => {
  const d = dependencies();
  const reported = vi.spyOn(console, "error").mockImplementation(() => {});
  d.provider.snapshot.mockRejectedValue(new ProviderError("PROVIDER", 0, "http 400, code 17, type OAuthException"));
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);

  expect(reported).toHaveBeenCalledWith(
    "META import of connection connection-1 failed:",
    "PROVIDER",
    "http 400, code 17, type OAuthException",
  );
  await worker.stop();
  reported.mockRestore();
});

it("links imported leads to the advertising a successful import brought in", async () => {
  const d = dependencies();
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(d.leads.link).toHaveBeenCalledExactlyOnceWith("p");
  await worker.stop();
});

it("links no leads when the import did not commit", async () => {
  const d = dependencies();
  d.jobs.complete.mockResolvedValue(false);
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);
  await worker.stop();

  const failing = dependencies();
  failing.provider.snapshot.mockRejectedValue(new ProviderError("PROVIDER"));
  const second = createImportWorker(failing);
  second.start();
  await vi.advanceTimersByTimeAsync(0);
  await second.stop();

  expect(d.leads.link).not.toHaveBeenCalled();
  expect(failing.leads.link).not.toHaveBeenCalled();
});

it("keeps a committed import successful when linking leads fails", async () => {
  const d = dependencies();
  vi.spyOn(console, "error").mockImplementation(() => {});
  d.leads.link.mockRejectedValue(new Error("database unavailable"));
  const worker = createImportWorker(d);
  worker.start();
  await vi.advanceTimersByTimeAsync(0);
  expect(d.jobs.fail).not.toHaveBeenCalled();
  await worker.stop();
});
