import { expect, it, vi } from "vitest";
import { GraphProvider } from "../../src/modules/integrations/infrastructure/graph-provider.js";
import { AesCredentialCipher } from "../../src/modules/integrations/infrastructure/credential-cipher.js";
import { nextMorning } from "../../src/modules/integrations/application/schedule.js";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const hierarchy = (url: URL) => {
  if (url.pathname.endsWith("/campaigns")) return json({ data: [{ id: "1", name: "Campaign", effective_status: "ACTIVE" }] });
  if (url.pathname.endsWith("/adsets")) return json({ data: [{ id: "2", name: "Set", effective_status: "ACTIVE", campaign_id: "1" }] });
  if (url.pathname.endsWith("/ads")) return json({ data: [{ id: "3", name: "Ad", effective_status: "ACTIVE", adset_id: "2" }] });
  return json({ data: [] });
};
it("uses the guide endpoint with exactly one act prefix and fixed-origin cursor pagination", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(json({ data: [{ id: "1", name: "One", effective_status: "ACTIVE" }], paging: { next: "https://evil.invalid/?access_token=secret", cursors: { after: "next" } } })).mockResolvedValueOnce(json({ data: [] }));
  const provider = new GraphProvider("v22.0", fetcher);
  await provider.campaigns("123", "secret");
  const first = new URL(fetcher.mock.calls[0][0]);
  const second = new URL(fetcher.mock.calls[1][0]);
  expect(first.pathname).toBe("/v22.0/act_123/campaigns");
  expect(first.searchParams.has("access_token")).toBe(false);
  expect(second.origin).toBe("https://graph.facebook.com");
  expect(second.searchParams.get("after")).toBe("next");
  expect(fetcher.mock.calls[0][1]).toMatchObject({ headers: { Authorization: "Bearer secret" }, redirect: "error" });
});
it("requests daily Insights at each level and maps aggregate actions without double counting", async () => {
  const fetcher = vi.fn(async (url: URL) => {
    if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "America/Los_Angeles" });
    if (url.pathname.endsWith("/insights")) return json({ data: [{ campaign_id: "1", adset_id: "2", ad_id: "3", date_start: "2026-09-06", spend: "1.2345", impressions: "10", reach: "8", clicks: "2", actions: [{ action_type: "lead", value: "2" }, { action_type: "onsite_conversion.lead_grouped", value: "2" }], action_values: [{ action_type: "purchase", value: "12.3456" }] }] });
    return hierarchy(url);
  });
  const provider = new GraphProvider("v22.0", fetcher);
  const data = await provider.snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.from).toBe("2026-08-08");
  expect(data.to).toBe("2026-09-06");
  expect(data.campaignMetrics[0]).toMatchObject({ spend: "1.2345", conversions: 2, revenue: "12.3456" });
  const urls = fetcher.mock.calls.map(([url]) => url).filter((url) => url.pathname.endsWith("/insights"));
  const figures = urls.filter((url) => (url.searchParams.get("fields") ?? "").includes("spend"));
  expect(figures.map((url) => url.searchParams.get("level"))).toEqual(["campaign", "adset", "ad"]);
  expect(urls.every((url) => url.searchParams.get("time_increment") === "1")).toBe(true);
});
const insightsReturning = (row: Record<string, unknown>) => vi.fn(async (url: URL) => {
  if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "America/Los_Angeles" });
  if (url.pathname.endsWith("/insights")) return json({ data: [{ campaign_id: "1", adset_id: "2", ad_id: "3", date_start: "2026-09-06", spend: "220.58", ...row }] });
  return hierarchy(url);
});
const snapshotOf = (fetcher: ReturnType<typeof insightsReturning>) =>
  new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
it("requests Results apart from the other figures at each level and counts them beside the lead action", async () => {
  const fetcher = insightsReturning({
    actions: [{ action_type: "lead", value: "2" }],
    results: [{ indicator: "actions:onsite_conversion.messaging_conversation_started_7d", values: [{ value: "56", attribution_windows: ["default"] }] }],
  });
  const data = await snapshotOf(fetcher);
  for (const metrics of [data.campaignMetrics, data.adSetMetrics, data.adMetrics]) {
    expect(metrics[0]).toMatchObject({ conversions: 2, results: 56 });
  }
  const fields = fetcher.mock.calls.map(([url]) => url).filter((url) => url.pathname.endsWith("/insights"))
    .map((url) => url.searchParams.get("fields") ?? "");
  expect(fields.filter((list) => list.split(",").includes("results")))
    .toEqual(["campaign_id,date_start,results", "adset_id,date_start,results", "ad_id,date_start,results"]);
});
it("reads the optimization goal of each ad set", async () => {
  const fetcher = vi.fn(async (url: URL) => {
    if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "UTC" });
    if (url.pathname.endsWith("/adsets")) return json({ data: [{ id: "2", name: "Set", effective_status: "ACTIVE", campaign_id: "1", optimization_goal: "PROFILE_VISIT" }] });
    if (url.pathname.endsWith("/campaigns")) return json({ data: [{ id: "1", name: "C", effective_status: "ACTIVE", objective: "OUTCOME_ENGAGEMENT" }] });
    if (url.pathname.endsWith("/ads")) return json({ data: [{ id: "3", name: "Ad", effective_status: "ACTIVE", adset_id: "2" }] });
    return json({ data: [] });
  });
  const provider = new GraphProvider("v22.0", fetcher);
  const data = await provider.snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.adSets[0]).toMatchObject({ id: "2", optimizationGoal: "PROFILE_VISIT" });
  const asked = fetcher.mock.calls.map(([url]) => url).find((url) => url.pathname.endsWith("/adsets"))!;
  expect(asked.searchParams.get("fields")).toBe("id,name,effective_status,campaign_id,optimization_goal");
});
it("counts no results when Meta reports none", async () => {
  const data = await snapshotOf(insightsReturning({}));
  expect(data.campaignMetrics[0]).toMatchObject({ results: 0 });
});
it("takes the default attribution of every indicator and rounds a fractional result", async () => {
  const data = await snapshotOf(insightsReturning({
    results: [
      { indicator: "actions:lead", values: [{ value: "9", attribution_windows: ["1d_click"] }, { value: "3.6", attribution_windows: ["default"] }] },
      { indicator: "actions:onsite_conversion.messaging_conversation_started_7d", values: [{ value: "2", attribution_windows: ["default"] }] },
    ],
  }));
  expect(data.campaignMetrics[0]).toMatchObject({ results: 6 });
});
it("joins results to the figures of the same entity and day", async () => {
  const fetcher = vi.fn(async (url: URL) => {
    if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "America/Los_Angeles" });
    if (!url.pathname.endsWith("/insights")) return hierarchy(url);
    const day = (date: string) => ({ campaign_id: "1", adset_id: "2", ad_id: "3", date_start: date });
    if ((url.searchParams.get("fields") ?? "").includes("spend")) {
      return json({ data: [{ ...day("2026-09-05"), spend: "10" }, { ...day("2026-09-06"), spend: "20" }] });
    }
    return json({ data: [{ ...day("2026-09-06"), results: [{ values: [{ value: "4", attribution_windows: ["default"] }] }] }] });
  });
  const data = await snapshotOf(fetcher);
  expect(data.campaignMetrics.map((row) => [row.date, row.results])).toEqual([["2026-09-05", 0], ["2026-09-06", 4]]);
});
it("refuses a result that is not a number", async () => {
  await expect(snapshotOf(insightsReturning({ results: [{ values: [{ value: "many", attribution_windows: ["default"] }] }] })))
    .rejects.toMatchObject({ code: "INVALID_DATA" });
});
it("redacts provider errors, times out requests, and rejects currency mismatch and invalid statuses", async () => {
  const rejected = new GraphProvider("v22.0", vi.fn().mockResolvedValue(json({ error: { code: 190, message: "secret" } }, 400)));
  await expect(rejected.account("123", "secret")).rejects.toMatchObject({ code: "TOKEN", message: "Meta integration: TOKEN" });
  const timed = new GraphProvider("v22.0", vi.fn(async (_url, init) => { throw init.signal.reason ?? new Error("secret"); }));
  await expect(timed.account("123", "secret")).rejects.toMatchObject({ code: "PROVIDER" });
  const mismatch = new GraphProvider("v22.0", vi.fn().mockResolvedValue(json({ account_id: "123", currency: "USD", timezone_name: "UTC" })));
  await expect(mismatch.snapshot("123", "secret", "BYN", new Date())).rejects.toMatchObject({ code: "CURRENCY" });
  const invalid = new GraphProvider("v22.0", vi.fn().mockResolvedValue(json({ data: [{ id: "1", name: "One", effective_status: "UNKNOWN" }] })));
  await expect(invalid.campaigns("123", "secret")).rejects.toMatchObject({ code: "INVALID_DATA" });
});
it("binds encrypted credentials to a project and detects tampering", () => {
  const cipher = new AesCredentialCipher(Buffer.alloc(32, 3).toString("base64"));
  const encrypted = cipher.encrypt("secret", "one");
  expect(cipher.decrypt(encrypted, "one")).toBe("secret");
  expect(() => cipher.decrypt(encrypted, "two")).toThrow();
  expect(() => cipher.decrypt(encrypted + "corrupt", "one")).toThrow();
});
it("schedules Warsaw mornings across both DST changes", () => {
  expect(nextMorning(new Date("2026-03-28T07:00:00Z")).toISOString()).toBe("2026-03-29T06:00:00.000Z");
  expect(nextMorning(new Date("2026-10-24T06:00:00Z")).toISOString()).toBe("2026-10-25T07:00:00.000Z");
});
it("aborts a stalled provider request at its deadline", async () => {
  const fetcher = vi.fn((_url: string | URL | Request, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    init!.signal!.addEventListener("abort", () => reject(new Error("secret")));
  }));
  await expect(new GraphProvider("v22.0", fetcher, 5).account("123", "secret")).rejects.toMatchObject({ code: "PROVIDER" });
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
});
it("rejects oversized pages, repeated cursors and incomplete later pages", async () => {
  const large = new GraphProvider("v22.0", vi.fn().mockResolvedValue(new Response("x".repeat(5_000_001))));
  await expect(large.account("123", "secret")).rejects.toMatchObject({ code: "INVALID_DATA" });
  const repeated = new GraphProvider("v22.0", vi.fn().mockImplementation(async () => json({ data: [], paging: { next: "https://graph.facebook.com/next", cursors: { after: "same" } } })));
  await expect(repeated.campaigns("123", "secret")).rejects.toMatchObject({ code: "INVALID_DATA" });
  const partial = new GraphProvider("v22.0", vi.fn().mockResolvedValueOnce(json({ data: [{ id: "1", name: "One", effective_status: "ACTIVE" }], paging: { next: "next", cursors: { after: "next" } } })).mockResolvedValueOnce(json({ error: { is_transient: true } }, 503)));
  await expect(partial.campaigns("123", "secret")).rejects.toMatchObject({ code: "PROVIDER" });
});
it("does not repeat campaign_id in campaign Insights fields accepted by Meta", async () => {
  const fetcher = vi.fn(async (url: URL) => {
    if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "UTC" });
    const fields = (url.searchParams.get("fields") ?? "").split(",");
    if (new Set(fields).size !== fields.length) return json({ error: { code: 2500, message: "Field campaign_id specified more than once" } }, 400);
    return json({ data: [] });
  });
  await expect(new GraphProvider("v22.0", fetcher).snapshot("123", "synthetic-token", "USD", new Date("2026-09-08T12:00:00Z"))).resolves.toMatchObject({ campaignMetrics: [], adSetMetrics: [], adMetrics: [] });
  const insights = fetcher.mock.calls.map(([url]) => url).filter((url) => url.pathname.endsWith("/insights"));
  expect(insights).toHaveLength(6);
});
const delivered = (level: string | null, ids: { adSetId: string; adId: string }) => {
  const row = (adSetId: string, adId: string) => ({ campaign_id: "1", adset_id: adSetId, ad_id: adId, date_start: "2026-09-06", spend: "0.01", impressions: "5" });
  if (level === "campaign") return [row("2", "3")];
  if (level === "adset") return ids.adSetId === "2" ? [row("2", "3")] : [row("2", "3"), row(ids.adSetId, ids.adId)];
  return [row("2", "3"), row(ids.adSetId, ids.adId)];
};
const accountWithArchived = (ids: { adSetId: string; adId: string }, objects: Record<string, () => Response>) => vi.fn(async (url: URL) => {
  if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "UTC" });
  if (url.pathname.endsWith("/insights")) return json({ data: delivered(url.searchParams.get("level"), ids) });
  if (url.pathname.includes("/act_123/")) return hierarchy(url);
  const object = objects[url.pathname.split("/").at(-1)!];
  return object ? object() : json({ error: { code: 100, error_subcode: 33, type: "GraphMethodException" } }, 400);
});
const lookedUp = (fetcher: ReturnType<typeof accountWithArchived>) =>
  fetcher.mock.calls.map(([url]) => url).filter((url) => !url.pathname.includes("act_123")).map((url) => [url.pathname, url.searchParams.get("fields")]);
it("reads an ad that delivered and was archived by its ID and imports it as ended with its figures", async () => {
  const fetcher = accountWithArchived({ adSetId: "2", adId: "4" }, {
    "4": () => json({ id: "4", name: "Archived ad", effective_status: "ARCHIVED", adset_id: "2" }),
  });
  const data = await new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.ads).toContainEqual(expect.objectContaining({ id: "4", name: "Archived ad", status: "ENDED", parentId: "2" }));
  expect(data.adMetrics.map((row) => row.externalId)).toEqual(["3", "4"]);
  expect(lookedUp(fetcher)).toEqual([["/v22.0/4", "id,name,effective_status,adset_id"]]);
});
it("reads the archived ad set of an archived ad and imports both under the listed campaign", async () => {
  const fetcher = accountWithArchived({ adSetId: "5", adId: "4" }, {
    "4": () => json({ id: "4", name: "Archived ad", effective_status: "ARCHIVED", adset_id: "5" }),
    "5": () => json({ id: "5", name: "Archived set", effective_status: "ARCHIVED", campaign_id: "1", optimization_goal: "LEAD_GENERATION" }),
  });
  const data = await new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.adSets).toContainEqual(expect.objectContaining({ id: "5", status: "ENDED", parentId: "1", optimizationGoal: "LEAD_GENERATION" }));
  expect(data.ads).toContainEqual(expect.objectContaining({ id: "4", status: "ENDED", parentId: "5" }));
  expect(data.adSetMetrics.map((row) => row.externalId)).toEqual(["2", "5"]);
  expect(lookedUp(fetcher).map(([path]) => path)).toEqual(["/v22.0/4", "/v22.0/5"]);
});
it("leaves out an ad Meta will not return, with its figures, and imports the rest of the account", async () => {
  const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
  const fetcher = accountWithArchived({ adSetId: "2", adId: "4" }, {});
  const data = await new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.ads.map((row) => row.id)).toEqual(["3"]);
  expect(data.adMetrics.map((row) => row.externalId)).toEqual(["3"]);
  expect(data.campaignMetrics).toHaveLength(1);
  expect(warned).toHaveBeenCalledWith(expect.stringContaining("account 123"), "4", "and under them:", "none");
  warned.mockRestore();
});
it("leaves out the ads of an ad set Meta will not return", async () => {
  const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
  const fetcher = accountWithArchived({ adSetId: "5", adId: "4" }, {
    "4": () => json({ id: "4", name: "Archived ad", effective_status: "ARCHIVED", adset_id: "5" }),
  });
  const data = await new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.adSets.map((row) => row.id)).toEqual(["2"]);
  expect(data.ads.map((row) => row.id)).toEqual(["3"]);
  expect(data.adSetMetrics.map((row) => row.externalId)).toEqual(["2"]);
  expect(data.adMetrics.map((row) => row.externalId)).toEqual(["3"]);
  expect(warned).toHaveBeenCalledWith(expect.stringContaining("account 123"), "5", "and under them:", "4");
  warned.mockRestore();
});
it("fails the snapshot when Meta rejects the token while reading a missing object", async () => {
  const fetcher = accountWithArchived({ adSetId: "2", adId: "4" }, {
    "4": () => json({ error: { code: 190, type: "OAuthException" } }, 400),
  });
  await expect(new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z")))
    .rejects.toMatchObject({ code: "TOKEN" });
});
it("reads nothing by ID when the lists name every object the figures name", async () => {
  const fetcher = accountWithArchived({ adSetId: "2", adId: "3" }, {});
  fetcher.mockImplementation(async (url: URL) => {
    if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "UTC" });
    if (url.pathname.endsWith("/insights")) return json({ data: [{ campaign_id: "1", adset_id: "2", ad_id: "3", date_start: "2026-09-06", spend: "1" }] });
    return hierarchy(url);
  });
  const data = await new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));
  expect(data.adMetrics).toHaveLength(1);
  expect(lookedUp(fetcher)).toEqual([]);
});
