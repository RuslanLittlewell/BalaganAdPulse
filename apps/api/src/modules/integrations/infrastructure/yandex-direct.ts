import { z } from "zod";
import { ProviderError, type Account, type AccountChoice } from "../domain/integration.js";
import { jsonOf, send, type YandexResponse } from "./yandex-http.js";

const LIVE_URL = "https://api.direct.yandex.com/json/v5/";
const SANDBOX_URL = "https://api-sandbox.direct.yandex.com/json/v5/";
export const DIRECT_TIME_ZONE = "Europe/Moscow";
const CONVENTIONAL_UNITS = "YND_FIXED";
const AGENCY_PAGE = 1000;

const TOKEN_CODES = new Set([53]);
const ACCESS_CODES = new Set([54, 58, 513]);
const BUSY_CODES = new Set([52, 56, 152, 506, 1000, 1001, 1002, 9000]);

const failure = z.object({
  error: z.object({
    error_code: z.coerce.number(),
    error_string: z.string().optional(),
    error_detail: z.string().optional(),
  }),
});

const client = z.object({
  Login: z.string().min(1),
  ClientInfo: z.string().nullish(),
  Currency: z.string().min(1),
  Type: z.string().nullish(),
});
const clients = z.object({ result: z.object({ Clients: z.array(client) }) });
const agencyClients = z.object({
  result: z.object({ Clients: z.array(client).default([]), LimitedBy: z.number().int().positive().optional() }),
});

export function normalLogin(login: string): string {
  return login.trim().toLowerCase().replaceAll(".", "-");
}

export function directFailure(response: Pick<YandexResponse, "status" | "text" | "retryAfterMs">): ProviderError | null {
  const parsed = failure.safeParse(jsonOf(response.text));
  if (parsed.success) {
    const { error_code: code, error_string: text = "", error_detail: detail = "" } = parsed.data.error;
    const described = `error ${code}: ${text} ${detail}`.trim();
    if (TOKEN_CODES.has(code)) return new ProviderError("TOKEN", 0, described, "Yandex");
    if (ACCESS_CODES.has(code)) return new ProviderError("ACCESS", 0, described, "Yandex");
    if (BUSY_CODES.has(code)) return new ProviderError("PROVIDER", response.retryAfterMs, described, "Yandex");
    return new ProviderError("INVALID_DATA", 0, described, "Yandex");
  }
  if (response.status === 401) return new ProviderError("TOKEN", 0, `http ${response.status}`, "Yandex");
  if (response.status === 403) return new ProviderError("ACCESS", 0, `http ${response.status}`, "Yandex");
  if (response.status === 429 || response.status >= 500) return new ProviderError("PROVIDER", response.retryAfterMs, `http ${response.status}`, "Yandex");
  if (!response.status.toString().startsWith("2")) return new ProviderError("INVALID_DATA", 0, `http ${response.status}`, "Yandex");
  return null;
}

export class YandexDirect {
  private readonly base: string;

  constructor(
    sandbox: boolean,
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs = 60_000,
  ) {
    this.base = sandbox ? SANDBOX_URL : LIVE_URL;
  }

  async call(service: string, params: unknown, accessToken: string, clientLogin: string | null, signal?: AbortSignal): Promise<unknown> {
    const response = await send(this.fetcher, new URL(service, this.base), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Accept-Language": "en",
        "Content-Type": "application/json; charset=utf-8",
        ...(clientLogin ? { "Client-Login": clientLogin } : {}),
      },
      body: JSON.stringify({ method: "get", params }),
    }, this.timeoutMs, signal);
    const refused = directFailure(response);
    if (refused) throw refused;
    return jsonOf(response.text);
  }

  async accounts(accessToken: string, signal?: AbortSignal): Promise<AccountChoice[]> {
    const own = await this.self(accessToken, null, signal);
    if (own.Type !== "AGENCY") return [choice(own, null)];
    const agency = normalLogin(own.Login);
    const found: AccountChoice[] = [];
    for (let offset = 0; ;) {
      const page = agencyClients.safeParse(await this.call("agencyclients", {
        SelectionCriteria: { Archived: "NO" },
        FieldNames: ["Login", "ClientInfo", "Currency"],
        Page: { Limit: AGENCY_PAGE, Offset: offset },
      }, accessToken, null, signal));
      if (!page.success) throw new ProviderError("INVALID_DATA", 0, "unexpected agency clients", "Yandex");
      found.push(...page.data.result.Clients.map((row) => choice(row, agency)));
      if (page.data.result.LimitedBy === undefined) return found;
      offset = page.data.result.LimitedBy;
    }
  }

  async account(accountId: string, agencyLogin: string | null, accessToken: string, signal?: AbortSignal): Promise<Account> {
    const found = await this.self(accessToken, agencyLogin ? accountId : null, signal);
    if (normalLogin(found.Login) !== normalLogin(accountId)) {
      throw new ProviderError("ACCESS", 0, "the sign-in does not reach this account", "Yandex");
    }
    if (found.Currency === CONVENTIONAL_UNITS) throw new ProviderError("UNITS", 0, "conventional units", "Yandex");
    return { accountId: normalLogin(found.Login), currency: found.Currency, timezone: DIRECT_TIME_ZONE };
  }

  private async self(accessToken: string, clientLogin: string | null, signal?: AbortSignal) {
    const parsed = clients.safeParse(await this.call("clients", { FieldNames: ["Login", "ClientInfo", "Currency", "Type"] }, accessToken, clientLogin, signal));
    const first = parsed.success ? parsed.data.result.Clients[0] : undefined;
    if (!first) throw new ProviderError("INVALID_DATA", 0, "unexpected clients", "Yandex");
    return first;
  }
}

function choice(row: z.infer<typeof client>, agencyLogin: string | null): AccountChoice {
  const accountId = normalLogin(row.Login);
  return {
    accountId,
    name: row.ClientInfo?.trim() || row.Login,
    currency: row.Currency,
    timezone: DIRECT_TIME_ZONE,
    loginCustomerId: agencyLogin,
  };
}
