import { describe, expect, it } from "vitest";
import { onboardingSteps, stepsFor, type StepFacts } from "../../src/modules/onboarding/index.js";

const nothing: StepFacts = {
  clients: 0, projects: 0, adAccounts: 0, otherStaff: 0, pendingEmployeeInvites: 0,
  kpiTarget: false, telegramLinked: false, profileFilled: false,
};

describe("the steps of a role", () => {
  it("gives an admin six steps with the bot first when it is offered", () => {
    expect(stepsFor({ role: "ADMIN", telegramOffered: true }))
      .toEqual(["telegram", "client", "project", "adAccount", "team", "kpi"]);
  });

  it("leaves out the bot when it is not offered", () => {
    expect(stepsFor({ role: "ADMIN", telegramOffered: false }))
      .toEqual(["client", "project", "adAccount", "team", "kpi"]);
    expect(stepsFor({ role: "MANAGER", telegramOffered: false })).toEqual(["profile"]);
    expect(stepsFor({ role: "CLIENT_ADMIN", telegramOffered: false })).toEqual(["team"]);
  });

  it("gives a manager the bot before the profile", () => {
    expect(stepsFor({ role: "MANAGER", telegramOffered: true })).toEqual(["telegram", "profile"]);
  });

  it("gives a client principal the bot and the team step", () => {
    expect(stepsFor({ role: "CLIENT_ADMIN", telegramOffered: true })).toEqual(["telegram", "team"]);
  });

  it.each(["GUEST", "CLIENT"] as const)("gives %s no steps", (role) => {
    expect(stepsFor({ role, telegramOffered: true })).toEqual([]);
  });
});

describe("whether a step is done", () => {
  const admin = { role: "ADMIN" as const, telegramOffered: true };

  it("reads every step of a fresh organization as not done", () => {
    expect(onboardingSteps(admin, nothing).every((step) => !step.done)).toBe(true);
  });

  it("reads each step from its own fact", () => {
    const done = (facts: Partial<StepFacts>) =>
      onboardingSteps(admin, { ...nothing, ...facts }).filter((step) => step.done).map((step) => step.key);
    expect(done({ clients: 1 })).toEqual(["client"]);
    expect(done({ projects: 2 })).toEqual(["project"]);
    expect(done({ adAccounts: 1 })).toEqual(["adAccount"]);
    expect(done({ otherStaff: 1 })).toEqual(["team"]);
    expect(done({ pendingEmployeeInvites: 1 })).toEqual(["team"]);
    expect(done({ kpiTarget: true })).toEqual(["kpi"]);
    expect(done({ telegramLinked: true })).toEqual(["telegram"]);
  });

  it("reads a manager's profile as done once a phone or a Telegram name is there", () => {
    expect(onboardingSteps({ role: "MANAGER", telegramOffered: false }, { ...nothing, profileFilled: true }))
      .toEqual([{ key: "profile", done: true, skipped: false }]);
  });
});

describe("whether a step is skipped", () => {
  const admin = { role: "ADMIN" as const, telegramOffered: true };
  const skippedKeys = (facts: Partial<StepFacts>, skipped: string[]) =>
    onboardingSteps(admin, { ...nothing, ...facts }, new Set(skipped)).filter((step) => step.skipped).map((step) => step.key);

  it("marks a step the person skipped", () => {
    expect(skippedKeys({}, ["telegram", "kpi"])).toEqual(["telegram", "kpi"]);
  });

  it("lets done win over a skip", () => {
    expect(skippedKeys({ telegramLinked: true }, ["telegram", "kpi"])).toEqual(["kpi"]);
  });

  it("ignores a skip of a step outside the list", () => {
    expect(skippedKeys({}, ["profile"])).toEqual([]);
  });

  it("reads a skip as not done", () => {
    const steps = onboardingSteps(admin, nothing, new Set(["telegram"]));
    expect(steps[0]).toEqual({ key: "telegram", done: false, skipped: true });
  });
});
