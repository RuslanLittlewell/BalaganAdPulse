import { z } from "zod";
import { ProviderError } from "../domain/integration.js";
import type { YandexCredential } from "./yandex-credential.js";
import { jsonOf, send } from "./yandex-http.js";

const AUTHORIZE_URL = "https://oauth.yandex.ru/authorize";
const TOKEN_URL = "https://oauth.yandex.ru/token";
export const DIRECT_SCOPE = "direct:api";

export interface YandexOAuthSettings {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

const tokens = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const failure = z.object({ error: z.string().optional() });

export class YandexOAuth {
  constructor(
    private readonly settings: YandexOAuthSettings,
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs = 30_000,
  ) {}

  authorizeUrl(state: string): string {
    const url = new URL(AUTHORIZE_URL);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.settings.clientId,
      redirect_uri: this.settings.redirectUri,
      scope: DIRECT_SCOPE,
      force_confirm: "yes",
      state,
    }).toString();
    return url.toString();
  }

  redeem(code: string, now: Date, signal?: AbortSignal): Promise<YandexCredential> {
    return this.token({ grant_type: "authorization_code", code }, now, signal);
  }

  renew(refreshToken: string, now: Date, signal?: AbortSignal): Promise<YandexCredential> {
    return this.token({ grant_type: "refresh_token", refresh_token: refreshToken }, now, signal);
  }

  private async token(form: Record<string, string>, now: Date, signal?: AbortSignal): Promise<YandexCredential> {
    const basic = Buffer.from(`${this.settings.clientId}:${this.settings.clientSecret}`).toString("base64");
    const response = await send(this.fetcher, TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${basic}` },
      body: new URLSearchParams(form).toString(),
    }, this.timeoutMs, signal);
    const body = jsonOf(response.text);
    if (response.ok) {
      const parsed = tokens.safeParse(body);
      if (!parsed.success) throw new ProviderError("INVALID_DATA", 0, "unexpected token response", "Yandex");
      return {
        accessToken: parsed.data.access_token,
        refreshToken: parsed.data.refresh_token,
        expiresAt: new Date(now.getTime() + parsed.data.expires_in * 1000).toISOString(),
        obtainedAt: now.toISOString(),
      };
    }
    const reason = failure.safeParse(body).data?.error ?? "none";
    const detail = `http ${response.status}, error ${reason}`;
    if (reason === "invalid_grant" || reason === "bad_verification_code") throw new ProviderError("TOKEN", 0, detail, "Yandex");
    if (reason === "invalid_client" || reason === "unauthorized_client") throw new ProviderError("CONFIGURATION", 0, detail, "Yandex");
    if (response.status === 429 || response.status >= 500) throw new ProviderError("PROVIDER", response.retryAfterMs, detail, "Yandex");
    throw new ProviderError("INVALID_DATA", 0, detail, "Yandex");
  }
}
