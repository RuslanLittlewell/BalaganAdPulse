export type HealthState = "GREEN" | "YELLOW" | "RED";
export type HealthReason = "TOKEN" | "ACCESS" | "ERROR" | "STALE" | "LEADS_STALE" | "NO_LEADS";
export interface SourceHealth {
  readonly state: HealthState;
  readonly reason: HealthReason | null;
}

export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;
export const SPEND_WINDOW_DAYS = 3;

export interface SourceSignals {
  readonly status: string;
  readonly lastError: string | null;
  readonly lastSuccessAt: Date | null;
  readonly leads?: { readonly status: string; readonly lastSuccessAt: Date | null; readonly lastError: string | null } | null;
  readonly spendDays?: number;
  readonly leadCount?: number;
  readonly now: Date;
}

const green: SourceHealth = { state: "GREEN", reason: null };
const red = (reason: HealthReason): SourceHealth => ({ state: "RED", reason });
const yellow = (reason: HealthReason): SourceHealth => ({ state: "YELLOW", reason });
const stale = (at: Date | null, now: Date) => at !== null && now.getTime() - at.getTime() > STALE_AFTER_MS;

function failureOf(error: string | null): HealthReason {
  if (error === "TOKEN") return "TOKEN";
  if (error === "ACCESS") return "ACCESS";
  return "ERROR";
}

export function sourceHealth(signals: SourceSignals): SourceHealth {
  const { status, lastError, lastSuccessAt, leads, now } = signals;
  if (status === "AUTH_REQUIRED") return red("TOKEN");
  if (status === "ERROR") return red(failureOf(lastError));
  if (leads?.status === "ACCESS_REQUIRED") return red("ACCESS");
  if (leads?.status === "ERROR") return red(failureOf(leads.lastError));
  if (stale(lastSuccessAt, now)) return yellow("STALE");
  if (stale(leads?.lastSuccessAt ?? null, now)) return yellow("LEADS_STALE");
  if ((signals.spendDays ?? 0) >= SPEND_WINDOW_DAYS && (signals.leadCount ?? 0) === 0) return yellow("NO_LEADS");
  return green;
}
