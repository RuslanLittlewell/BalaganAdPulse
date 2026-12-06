import { describe, expect, it } from "vitest";
import { onboardingProgress } from "@/entities/platform-organization/model/onboarding-progress.js";

describe("onboardingProgress", () => {
  it("counts the done steps out of all", () => {
    expect(onboardingProgress([
      { key: "client", done: true },
      { key: "project", done: true },
      { key: "adAccount", done: false },
    ])).toEqual({ done: 2, total: 3, complete: false });
  });

  it("marks an organization with every step done as complete", () => {
    expect(onboardingProgress([{ key: "client", done: true }])).toEqual({ done: 1, total: 1, complete: true });
  });

  it("is not complete without steps", () => {
    expect(onboardingProgress([])).toEqual({ done: 0, total: 0, complete: false });
  });
});
