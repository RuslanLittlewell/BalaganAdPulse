import { ProviderError } from "../domain/integration.js";
import { retryDelay } from "./google-http.js";

const MAX_BODY_BYTES = 50_000_000;

export interface YandexResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly text: string;
  readonly retryAfterMs: number;
  readonly retryInMs: number;
}

export function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function send(
  fetcher: typeof fetch,
  url: URL | string,
  init: RequestInit,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<YandexResponse> {
  try {
    const timeout = AbortSignal.timeout(timeoutMs);
    const response = await fetcher(url, { ...init, redirect: "error", signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new ProviderError("INVALID_DATA", 0, "response too large", "Yandex");
      }
      chunks.push(value);
    }
    const retryIn = Number(response.headers.get("retryIn"));
    return {
      status: response.status,
      ok: response.ok,
      text: Buffer.concat(chunks).toString("utf8"),
      retryAfterMs: retryDelay(response.headers.get("retry-after")),
      retryInMs: Number.isFinite(retryIn) && retryIn > 0 ? retryIn * 1000 : 0,
    };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError("PROVIDER", 0, error instanceof Error ? error.message : "unknown", "Yandex");
  }
}
