import { describe, expect, it, vi } from "vitest";
import { ProviderError } from "../../src/modules/integrations/domain/integration.js";
import { YandexOAuth } from "../../src/modules/integrations/infrastructure/yandex-oauth.js";
import { dueForRenewal, readCredential, writeCredential } from "../../src/modules/integrations/infrastructure/yandex-credential.js";

const settings = { clientId: "client-id", clientSecret: "client-secret", redirectUri: "https://app.test/api/integrations/yandex/callback" };
const NOW = new Date("2026-11-24T10:00:00Z");
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const refusal = async (work: Promise<unknown>) => {
  try {
    await work;
  } catch (error) {
    return error as ProviderError;
  }
  throw new Error("expected a refusal");
};

describe("the Yandex sign-in address", () => {
  it("asks for Direct access only, makes the member pick the Yandex ID, and carries the state", () => {
    const url = new URL(new YandexOAuth(settings).authorizeUrl("state-1"));

    expect(url.origin + url.pathname).toBe("https://oauth.yandex.ru/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: "code",
      client_id: "client-id",
      redirect_uri: settings.redirectUri,
      scope: "direct:api",
      force_confirm: "yes",
      state: "state-1",
    });
  });
});

describe("redeeming a code", () => {
  it("sends the client credentials in a Basic header and keeps both tokens with their expiry", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ token_type: "bearer", access_token: "access", refresh_token: "refresh", expires_in: 31_536_000 }));

    const credential = await new YandexOAuth(settings, fetcher).redeem("the-code", NOW);

    expect(credential).toEqual({
      accessToken: "access",
      refreshToken: "refresh",
      expiresAt: "2027-11-24T10:00:00.000Z",
      obtainedAt: "2026-11-24T10:00:00.000Z",
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://oauth.yandex.ru/token");
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from("client-id:client-secret").toString("base64")}`);
    expect(Object.fromEntries(new URLSearchParams(init.body))).toEqual({ grant_type: "authorization_code", code: "the-code" });
  });

  it("renews with the refresh token", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ access_token: "access-2", refresh_token: "refresh-2", expires_in: 100 }));

    const credential = await new YandexOAuth(settings, fetcher).renew("refresh", NOW);

    expect(credential.refreshToken).toBe("refresh-2");
    expect(Object.fromEntries(new URLSearchParams(fetcher.mock.calls[0][1].body))).toEqual({ grant_type: "refresh_token", refresh_token: "refresh" });
  });

  it.each([
    ["bad_verification_code", 400, "TOKEN"],
    ["invalid_grant", 400, "TOKEN"],
    ["invalid_client", 401, "CONFIGURATION"],
    ["unknown", 503, "PROVIDER"],
    ["unsupported_grant_type", 400, "INVALID_DATA"],
  ])("explains %s (http %i) as %s without the secret", async (error, status, code) => {
    const fetcher = vi.fn().mockResolvedValue(json({ error, error_description: "nope" }, status));

    const refused = await refusal(new YandexOAuth(settings, fetcher).redeem("the-code", NOW));

    expect(refused).toBeInstanceOf(ProviderError);
    expect(refused.code).toBe(code);
    expect(refused.provider).toBe("Yandex");
    expect(refused.detail).not.toContain("client-secret");
  });

  it("refuses an answer without a refresh token", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ access_token: "access", expires_in: 100 }));
    expect((await refusal(new YandexOAuth(settings, fetcher).redeem("the-code", NOW))).code).toBe("INVALID_DATA");
  });
});

describe("the stored credential", () => {
  const credential = { accessToken: "a", refreshToken: "r", expiresAt: "2027-11-24T10:00:00.000Z", obtainedAt: "2026-11-24T10:00:00.000Z" };

  it("reads back what was written", () => {
    expect(readCredential(writeCredential(credential))).toEqual(credential);
  });

  it("is unreadable as a token problem, so the member is asked to sign in again", () => {
    expect(() => readCredential("not json")).toThrow(expect.objectContaining({ code: "TOKEN" }));
  });

  it("is due for renewal after ninety days or once expired", () => {
    expect(dueForRenewal(credential, new Date("2027-02-21T10:00:00Z"))).toBe(false);
    expect(dueForRenewal(credential, new Date("2027-02-23T10:00:00Z"))).toBe(true);
    expect(dueForRenewal({ ...credential, expiresAt: "2026-11-25T10:00:00.000Z" }, new Date("2026-11-26T10:00:00Z"))).toBe(true);
  });
});
