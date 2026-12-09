import { describe, expect, it } from "vitest";
import {
  REMINDER_INTERVAL_MS,
  dueReminderSteps,
  type OnboardingStep,
  type ReminderRecord,
} from "../../src/modules/onboarding/index.js";

const LINKED = new Date("2026-12-01T10:00:00.000Z");
const after = (from: Date, ms: number) => new Date(from.getTime() + ms);
const open = (key: OnboardingStep["key"], change: Partial<OnboardingStep> = {}): OnboardingStep => ({
  key, done: false, skipped: false, ...change,
});
const records = (entries: Record<string, ReminderRecord>) => new Map(Object.entries(entries));

describe("which steps are due for a reminder", () => {
  it("waits two days after the chat was linked", () => {
    const steps = [open("client")];

    expect(dueReminderSteps(steps, records({}), LINKED, after(LINKED, REMINDER_INTERVAL_MS - 1))).toEqual([]);
    expect(dueReminderSteps(steps, records({}), LINKED, after(LINKED, REMINDER_INTERVAL_MS))).toEqual(["client"]);
  });

  it("collects every open step that is due", () => {
    const steps = [open("client"), open("project"), open("kpi")];

    expect(dueReminderSteps(steps, records({}), LINKED, after(LINKED, REMINDER_INTERVAL_MS)))
      .toEqual(["client", "project", "kpi"]);
  });

  it("leaves out done and skipped steps and the steps that are never reminded", () => {
    const steps = [open("client", { done: true }), open("project", { skipped: true }), open("telegram"), open("profile"), open("team")];

    expect(dueReminderSteps(steps, records({}), LINKED, after(LINKED, REMINDER_INTERVAL_MS))).toEqual(["team"]);
  });

  it("repeats a step two days after its last reminder, at most three times", () => {
    const sent = after(LINKED, REMINDER_INTERVAL_MS);
    const steps = [open("client")];

    expect(dueReminderSteps(steps, records({ client: { lastSentAt: sent, sentCount: 1 } }), LINKED, after(sent, REMINDER_INTERVAL_MS - 1))).toEqual([]);
    expect(dueReminderSteps(steps, records({ client: { lastSentAt: sent, sentCount: 1 } }), LINKED, after(sent, REMINDER_INTERVAL_MS))).toEqual(["client"]);
    expect(dueReminderSteps(steps, records({ client: { lastSentAt: sent, sentCount: 3 } }), LINKED, after(sent, 10 * REMINDER_INTERVAL_MS))).toEqual([]);
  });

  it("waits two days after any reminder before the first one for another step", () => {
    const sent = after(LINKED, 5 * REMINDER_INTERVAL_MS);
    const steps = [open("client"), open("project")];

    expect(dueReminderSteps(steps, records({ client: { lastSentAt: sent, sentCount: 1 } }), LINKED, after(sent, 1000))).toEqual([]);
    expect(dueReminderSteps(steps, records({ client: { lastSentAt: sent, sentCount: 1 } }), LINKED, after(sent, REMINDER_INTERVAL_MS)))
      .toEqual(["client", "project"]);
  });
});
