import { describe, expect, it } from "vitest";
import type { PlatformOnboardingStep } from "@/entities/platform-organization/api/api.js";
import { onboardingProgress, stepTone } from "@/entities/platform-organization/model/onboarding-progress.js";

const step = (change: Partial<PlatformOnboardingStep>): PlatformOnboardingStep => ({
  key: "client", done: false, skipped: false, opened: false, remindedAt: null, reminders: 0, ...change,
});

describe("onboardingProgress", () => {
  it("counts the done steps out of all", () => {
    expect(onboardingProgress([
      step({ key: "client", done: true }),
      step({ key: "project", done: true }),
      step({ key: "adAccount" }),
    ])).toEqual({ done: 2, total: 3, complete: false });
  });

  it("marks an organization with every step done as complete", () => {
    expect(onboardingProgress([step({ key: "client", done: true })])).toEqual({ done: 1, total: 1, complete: true });
  });

  it("is not complete without steps", () => {
    expect(onboardingProgress([])).toEqual({ done: 0, total: 0, complete: false });
  });
});

describe("stepTone", () => {
  it("is red until the Telegram bot is connected, then green", () => {
    expect(stepTone(step({ key: "telegram" }))).toBe("red");
    expect(stepTone(step({ key: "telegram", skipped: true }))).toBe("red");
    expect(stepTone(step({ key: "telegram", done: true }))).toBe("green");
  });

  it("is green for a step done through the list and orange for one done without it", () => {
    expect(stepTone(step({ done: true, opened: true }))).toBe("green");
    expect(stepTone(step({ done: true }))).toBe("orange");
  });

  it("is gray for a skipped step and neutral for an open one", () => {
    expect(stepTone(step({ skipped: true }))).toBe("gray");
    expect(stepTone(step({}))).toBe("open");
  });
});
