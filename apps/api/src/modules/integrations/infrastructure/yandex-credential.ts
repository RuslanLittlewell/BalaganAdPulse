import { z } from "zod";
import { ProviderError } from "../domain/integration.js";

const RENEW_AFTER_MS = 90 * 24 * 60 * 60_000;

const stored = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresAt: z.iso.datetime(),
  obtainedAt: z.iso.datetime(),
});

export type YandexCredential = z.infer<typeof stored>;

export function writeCredential(credential: YandexCredential): string {
  return JSON.stringify(credential);
}

export function readCredential(value: string): YandexCredential {
  const parsed = stored.safeParse((() => {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  })());
  if (!parsed.success) throw new ProviderError("TOKEN", 0, "unreadable credential", "Yandex");
  return parsed.data;
}

export function dueForRenewal(credential: YandexCredential, now: Date): boolean {
  return now.getTime() - Date.parse(credential.obtainedAt) > RENEW_AFTER_MS || Date.parse(credential.expiresAt) <= now.getTime();
}
