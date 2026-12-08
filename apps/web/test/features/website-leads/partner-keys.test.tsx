import { act, renderHook } from "@testing-library/react";
import { hookWrapper } from "@test/shared/index.js";
import { http } from "@/shared/lib/index.js";
import { usePartnerKeyChange, type PartnerWebsiteKey, type WebsiteKey } from "@/features/website-leads/api/api.js";

afterEach(() => { vi.restoreAllMocks(); });

const key = (value: string): WebsiteKey => ({ key: value, allowedSites: [], createdAt: "2026-12-08T10:00:00.000Z", rotatedAt: null });
const partners = (): PartnerWebsiteKey[] => [
  { membershipId: "m1", name: "Север", key: null },
  { membershipId: "m2", name: "Юг", key: key("bk_south") },
];
const cached = (client: { getQueryData: (key: readonly unknown[]) => unknown }) =>
  client.getQueryData(["partner-keys", "p1"]) as PartnerWebsiteKey[];

it("stores a created key on its own partner only", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(["partner-keys", "p1"], partners());
  const put = vi.spyOn(http, "put").mockResolvedValue(key("bk_north"));
  const view = renderHook(() => usePartnerKeyChange("p1", "m1"), { wrapper });

  await act(async () => { await view.result.current.create.mutateAsync(); });

  expect(put).toHaveBeenCalledWith("/projects/p1/partners/m1/website-key", {});
  expect(cached(wrapper.client).map((partner) => partner.key?.key ?? null)).toEqual(["bk_north", "bk_south"]);
  view.unmount();
  wrapper.client.clear();
});

it("replaces the key through the rotate path", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(["partner-keys", "p1"], partners());
  const post = vi.spyOn(http, "post").mockResolvedValue(key("bk_new"));
  const view = renderHook(() => usePartnerKeyChange("p1", "m2"), { wrapper });

  await act(async () => { await view.result.current.rotate.mutateAsync(); });

  expect(post).toHaveBeenCalledWith("/projects/p1/partners/m2/website-key/rotate", {});
  expect(cached(wrapper.client)[1].key?.key).toBe("bk_new");
  view.unmount();
  wrapper.client.clear();
});

it("sends the sites and clears the key on removal", async () => {
  const wrapper = hookWrapper();
  wrapper.client.setQueryData(["partner-keys", "p1"], partners());
  const put = vi.spyOn(http, "put").mockResolvedValue({ ...key("bk_south"), allowedSites: ["example.com"] });
  const del = vi.spyOn(http, "del").mockResolvedValue(undefined as never);
  const view = renderHook(() => usePartnerKeyChange("p1", "m2"), { wrapper });

  await act(async () => { await view.result.current.allow.mutateAsync(["example.com"]); });
  expect(put).toHaveBeenCalledWith("/projects/p1/partners/m2/website-key/sites", { sites: ["example.com"] });
  expect(cached(wrapper.client)[1].key?.allowedSites).toEqual(["example.com"]);

  await act(async () => { await view.result.current.remove.mutateAsync(); });
  expect(del).toHaveBeenCalledWith("/projects/p1/partners/m2/website-key");
  expect(cached(wrapper.client)[1].key).toBeNull();
  expect(cached(wrapper.client)[0].key).toBeNull();
  view.unmount();
  wrapper.client.clear();
});
