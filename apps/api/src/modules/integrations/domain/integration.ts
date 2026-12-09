import { sourceHealth } from "#shared/domain/index.js";

export interface Account {
  accountId: string;
  currency: string;
  timezone: string;
}

export interface AccountChoice extends Account {
  name: string;
  loginCustomerId: string | null;
}

export interface Integration extends Account {
  id: string;
  projectId: string;
  provider: string;
  name: string | null;
  loginCustomerId: string | null;
  leadsEnabled: boolean;
  encryptedToken: string;
  revision: string;
  status: string;
  lastSuccessAt: Date | null;
  lastError: string | null;
  nextDailyAt: Date;
  queuedAt: Date | null;
  retryCount: number;
  leaseOwner: string | null;
  leaseUntil: Date | null;
  leadsStatus: string;
  leadsCoveredUntil: Date | null;
  leadsLastSuccessAt: Date | null;
  leadsLastError: string | null;
  nextLeadsAt: Date;
  leadsQueuedAt: Date | null;
  nextSweepAt: Date | null;
  leadsLeaseOwner: string | null;
  leadsLeaseUntil: Date | null;
}

export interface LeadPollJob extends Integration {
  orgId: string;
  clientId: string;
  pollDue: boolean;
  sweepDue: boolean;
}

export function publicIntegration(row: Integration | null, activity?: { spendDays: number; leadCount: number }, now: Date = new Date()) {
  if (!row) return null;
  const { id, provider, name, accountId, currency, timezone, status, lastSuccessAt, lastError, nextDailyAt, leadsEnabled } = row;
  const leads = { status: row.leadsStatus, lastSuccessAt: row.leadsLastSuccessAt, lastError: row.leadsLastError };
  const health = sourceHealth({ status, lastError, lastSuccessAt, leads: leadsEnabled ? leads : null, now, ...activity });
  return { id, provider, name, accountId, currency, timezone, status, lastSuccessAt, lastError, nextDailyAt, leadsEnabled, leads, health };
}

export const PROVIDERS = ["META", "GOOGLE", "YANDEX"] as const;
export type Provider = (typeof PROVIDERS)[number];

export class ProviderError extends Error {
  constructor(
    readonly code: "TOKEN" | "ACCESS" | "CURRENCY" | "UNITS" | "PROVIDER" | "INVALID_DATA" | "CONFIGURATION" | "CONFLICT",
    readonly retryAfterMs = 0,
    readonly detail = "",
    readonly provider = "Meta",
  ) {
    super(`${provider} integration: ${code}`);
  }
}
