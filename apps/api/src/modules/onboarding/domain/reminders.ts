import type { OnboardingStep, OnboardingStepKey } from "./steps.js";

export const REMINDER_STEPS: readonly OnboardingStepKey[] = ["client", "project", "adAccount", "team", "kpi"];
export const REMINDER_INTERVAL_MS = 2 * 24 * 60 * 60 * 1000;
export const REMINDER_LIMIT = 3;

export interface ReminderRecord {
  readonly lastSentAt: Date;
  readonly sentCount: number;
}

export function dueReminderSteps(
  steps: readonly OnboardingStep[],
  records: ReadonlyMap<string, ReminderRecord>,
  linkedAt: Date,
  now: Date,
): OnboardingStepKey[] {
  const latest = Math.max(linkedAt.getTime(), ...[...records.values()].map((record) => record.lastSentAt.getTime()));
  return steps
    .filter((step) => REMINDER_STEPS.includes(step.key) && !step.done && !step.skipped)
    .filter((step) => {
      const record = records.get(step.key);
      if (!record) return now.getTime() >= latest + REMINDER_INTERVAL_MS;
      return record.sentCount < REMINDER_LIMIT && now.getTime() >= record.lastSentAt.getTime() + REMINDER_INTERVAL_MS;
    })
    .map((step) => step.key);
}
