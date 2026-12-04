import { describe, expect, it, vi } from "vitest";
import { deliveredByAds } from "../../src/modules/integrations/domain/delivery.js";
import { GraphProvider } from "../../src/modules/integrations/infrastructure/graph-provider.js";
import type { ImportedEntity, ImportedStatus } from "../../src/modules/integrations/domain/snapshot.js";

const entity = (id: string, status: ImportedStatus, parentId?: string): ImportedEntity => ({ id, name: id, status, parentId });
const statuses = (rows: readonly ImportedEntity[]) => Object.fromEntries(rows.map((row) => [row.id, row.status]));

describe("deliveredByAds", () => {
  it("pauses an active ad set and campaign whose every ad is paused, and keeps the ad as it is", () => {
    const result = deliveredByAds({
      campaigns: [entity("c", "ACTIVE")],
      adSets: [entity("s", "ACTIVE", "c")],
      ads: [entity("a", "PAUSED", "s")],
    });

    expect(statuses(result.campaigns)).toEqual({ c: "PAUSED" });
    expect(statuses(result.adSets)).toEqual({ s: "PAUSED" });
    expect(statuses(result.ads)).toEqual({ a: "PAUSED" });
  });

  it("keeps an ad set and its campaign running while one ad runs", () => {
    const result = deliveredByAds({
      campaigns: [entity("c", "ACTIVE")],
      adSets: [entity("s", "ACTIVE", "c")],
      ads: [entity("a", "PAUSED", "s"), entity("b", "LEARNING", "s")],
    });

    expect(statuses(result.campaigns)).toEqual({ c: "ACTIVE" });
    expect(statuses(result.adSets)).toEqual({ s: "ACTIVE" });
  });

  it("pauses an active campaign with no ads at all", () => {
    const result = deliveredByAds({ campaigns: [entity("c", "ACTIVE")], adSets: [entity("s", "ACTIVE", "c")], ads: [] });

    expect(statuses(result.campaigns)).toEqual({ c: "PAUSED" });
  });

  it("pauses only the campaign whose ad sets stopped, beside one still running", () => {
    const result = deliveredByAds({
      campaigns: [entity("c", "ACTIVE"), entity("d", "LEARNING")],
      adSets: [entity("s", "ACTIVE", "c"), entity("t", "ACTIVE", "d")],
      ads: [entity("a", "ACTIVE", "s"), entity("b", "PAUSED", "t")],
    });

    expect(statuses(result.campaigns)).toEqual({ c: "ACTIVE", d: "PAUSED" });
  });

  it("leaves a rejected or ended level as Meta reports it", () => {
    const result = deliveredByAds({
      campaigns: [entity("c", "ENDED")],
      adSets: [entity("s", "REJECTED", "c")],
      ads: [entity("a", "PAUSED", "s")],
    });

    expect(statuses(result.campaigns)).toEqual({ c: "ENDED" });
    expect(statuses(result.adSets)).toEqual({ s: "REJECTED" });
  });
});

describe("the Meta snapshot", () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

  it("imports an active campaign whose only ad is paused as paused", async () => {
    const fetcher = vi.fn(async (url: URL) => {
      if (url.pathname.endsWith("/act_123")) return json({ account_id: "123", currency: "USD", timezone_name: "Europe/Warsaw" });
      if (url.pathname.endsWith("/campaigns")) return json({ data: [{ id: "1", name: "Campaign", effective_status: "ACTIVE" }] });
      if (url.pathname.endsWith("/adsets")) return json({ data: [{ id: "2", name: "Set", effective_status: "ACTIVE", campaign_id: "1" }] });
      if (url.pathname.endsWith("/ads")) return json({ data: [{ id: "3", name: "Ad", effective_status: "PAUSED", adset_id: "2" }] });
      return json({ data: [] });
    });

    const data = await new GraphProvider("v22.0", fetcher).snapshot("123", "secret", "USD", new Date("2026-09-08T01:00:00Z"));

    expect(data.campaigns.map((row) => row.status)).toEqual(["PAUSED"]);
    expect(data.adSets.map((row) => row.status)).toEqual(["PAUSED"]);
    expect(data.ads.map((row) => row.status)).toEqual(["PAUSED"]);
  });
});
