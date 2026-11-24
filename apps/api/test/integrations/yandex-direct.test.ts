import { describe, expect, it, vi } from "vitest";
import { ProviderError } from "../../src/modules/integrations/domain/integration.js";
import { normalLogin, YandexDirect } from "../../src/modules/integrations/infrastructure/yandex-direct.js";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const advertiser = { result: { Clients: [{ Login: "Ivan.Petrov", ClientInfo: "Ivan Petrov", Currency: "RUB", Type: "CLIENT" }] } };
const agency = { result: { Clients: [{ Login: "balagan-agency", ClientInfo: "Balagan", Currency: "RUB", Type: "AGENCY" }] } };

const requestOf = (fetcher: ReturnType<typeof vi.fn>, call: number) => {
  const [url, init] = fetcher.mock.calls[call];
  return { url: String(url), headers: init.headers as Record<string, string>, body: JSON.parse(init.body) };
};

const refusal = async (work: Promise<unknown>) => {
  try {
    await work;
  } catch (error) {
    return error as ProviderError;
  }
  throw new Error("expected a refusal");
};

describe("logins", () => {
  it("are compared the way Yandex treats them, lowercased with dots as hyphens", () => {
    expect(normalLogin(" Ivan.Petrov ")).toBe("ivan-petrov");
    expect(normalLogin("ivan-petrov")).toBe("ivan-petrov");
  });
});

describe("the accounts a sign-in reaches", () => {
  it("are the advertiser's own account for an advertiser's Yandex ID", async () => {
    const fetcher = vi.fn().mockResolvedValue(json(advertiser));

    const choices = await new YandexDirect(false, fetcher).accounts("token");

    expect(choices).toEqual([{ accountId: "ivan-petrov", name: "Ivan Petrov", currency: "RUB", timezone: "Europe/Moscow", loginCustomerId: null }]);
    const sent = requestOf(fetcher, 0);
    expect(sent.url).toBe("https://api.direct.yandex.com/json/v5/clients");
    expect(sent.headers.Authorization).toBe("Bearer token");
    expect(sent.headers["Client-Login"]).toBeUndefined();
    expect(sent.body).toEqual({ method: "get", params: { FieldNames: ["Login", "ClientInfo", "Currency", "Type"] } });
  });

  it("are the agency's clients that are not archived, read page by page, for an agency's Yandex ID", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json(agency))
      .mockResolvedValueOnce(json({ result: { Clients: [{ Login: "shop.one", ClientInfo: "Shop One", Currency: "RUB" }, { Login: "shop-two", ClientInfo: "", Currency: "KZT" }], LimitedBy: 2 } }))
      .mockResolvedValueOnce(json({ result: { Clients: [{ Login: "shop-three", ClientInfo: "Shop Three", Currency: "RUB" }] } }));

    const choices = await new YandexDirect(false, fetcher).accounts("token");

    expect(choices).toEqual([
      { accountId: "shop-one", name: "Shop One", currency: "RUB", timezone: "Europe/Moscow", loginCustomerId: "balagan-agency" },
      { accountId: "shop-two", name: "shop-two", currency: "KZT", timezone: "Europe/Moscow", loginCustomerId: "balagan-agency" },
      { accountId: "shop-three", name: "Shop Three", currency: "RUB", timezone: "Europe/Moscow", loginCustomerId: "balagan-agency" },
    ]);
    const first = requestOf(fetcher, 1);
    expect(first.url).toBe("https://api.direct.yandex.com/json/v5/agencyclients");
    expect(first.body.params.SelectionCriteria).toEqual({ Archived: "NO" });
    expect(first.body.params.Page).toEqual({ Limit: 1000, Offset: 0 });
    expect(requestOf(fetcher, 2).body.params.Page).toEqual({ Limit: 1000, Offset: 2 });
  });

  it("are read from the sandbox while only test access is granted", async () => {
    const fetcher = vi.fn().mockResolvedValue(json(advertiser));
    await new YandexDirect(true, fetcher).accounts("token");
    expect(requestOf(fetcher, 0).url).toBe("https://api-sandbox.direct.yandex.com/json/v5/clients");
  });
});

describe("the account chosen for a connection", () => {
  it("is read on the client's behalf when reached through an agency", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ result: { Clients: [{ Login: "shop.one", Currency: "RUB", Type: "SUBCLIENT" }] } }));

    const account = await new YandexDirect(false, fetcher).account("shop-one", "balagan-agency", "token");

    expect(account).toEqual({ accountId: "shop-one", currency: "RUB", timezone: "Europe/Moscow" });
    expect(requestOf(fetcher, 0).headers["Client-Login"]).toBe("shop-one");
  });

  it("is refused when the sign-in belongs to another Yandex ID", async () => {
    const fetcher = vi.fn().mockResolvedValue(json(advertiser));
    expect((await refusal(new YandexDirect(false, fetcher).account("someone-else", null, "token"))).code).toBe("ACCESS");
  });

  it("is refused when it is kept in conventional units", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ result: { Clients: [{ Login: "ivan-petrov", Currency: "YND_FIXED", Type: "CLIENT" }] } }));
    expect((await refusal(new YandexDirect(false, fetcher).account("ivan-petrov", null, "token"))).code).toBe("UNITS");
  });
});

describe("Direct's refusals", () => {
  it.each([
    [53, "TOKEN"],
    [54, "ACCESS"],
    [58, "ACCESS"],
    [513, "ACCESS"],
    [152, "PROVIDER"],
    [1000, "PROVIDER"],
    [8000, "INVALID_DATA"],
  ])("explain error %i as %s", async (errorCode, code) => {
    const fetcher = vi.fn().mockResolvedValue(json({ error: { request_id: "1", error_code: errorCode, error_string: "Refused", error_detail: "detail" } }, 400));

    const refused = await refusal(new YandexDirect(false, fetcher).accounts("secret-token"));

    expect(refused.code).toBe(code);
    expect(refused.provider).toBe("Yandex");
    expect(refused.detail).not.toContain("secret-token");
  });

  it("explain a server failure as retryable", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("oops", { status: 502 }));
    expect((await refusal(new YandexDirect(false, fetcher).accounts("token"))).code).toBe("PROVIDER");
  });

  it("explain an answer of the wrong shape as invalid data", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ result: { Clients: [] } }));
    expect((await refusal(new YandexDirect(false, fetcher).accounts("token"))).code).toBe("INVALID_DATA");
  });
});
