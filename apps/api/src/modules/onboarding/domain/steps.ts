import type { Role } from "@adpulse/access-policy";

export const ONBOARDING_STEPS = ["client", "project", "adAccount", "team", "kpi", "telegram", "profile"] as const;
export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number];

const STEPS_BY_ROLE: Readonly<Partial<Record<Role, readonly OnboardingStepKey[]>>> = {
  ADMIN: ["telegram", "client", "project", "adAccount", "team", "kpi"],
  MANAGER: ["telegram", "profile"],
  CLIENT_ADMIN: ["telegram", "team"],
};

export interface StepFacts {
  readonly clients: number;
  readonly projects: number;
  readonly adAccounts: number;
  readonly otherStaff: number;
  readonly pendingEmployeeInvites: number;
  readonly kpiTarget: boolean;
  readonly telegramLinked: boolean;
  readonly profileFilled: boolean;
}

export interface StepContext {
  readonly role: Role;
  readonly telegramOffered: boolean;
}

export interface OnboardingStep {
  readonly key: OnboardingStepKey;
  readonly done: boolean;
  readonly skipped: boolean;
}

function applies(step: OnboardingStepKey, context: StepContext): boolean {
  if (step === "telegram") return context.telegramOffered;
  return true;
}

function isDone(step: OnboardingStepKey, facts: StepFacts): boolean {
  switch (step) {
    case "client": return facts.clients > 0;
    case "project": return facts.projects > 0;
    case "adAccount": return facts.adAccounts > 0;
    case "team": return facts.otherStaff + facts.pendingEmployeeInvites > 0;
    case "kpi": return facts.kpiTarget;
    case "telegram": return facts.telegramLinked;
    case "profile": return facts.profileFilled;
  }
}

export function stepsFor(context: StepContext): OnboardingStepKey[] {
  return (STEPS_BY_ROLE[context.role] ?? []).filter((step) => applies(step, context));
}

export function onboardingSteps(
  context: StepContext,
  facts: StepFacts,
  skipped: ReadonlySet<string> = new Set(),
): OnboardingStep[] {
  return stepsFor(context).map((key) => {
    const done = isDone(key, facts);
    return { key, done, skipped: !done && skipped.has(key) };
  });
}

export function organizationSteps(
  context: Omit<StepContext, "role">,
  facts: StepFacts,
  skipped: ReadonlySet<string> = new Set(),
): OnboardingStep[] {
  return onboardingSteps({ ...context, role: "ADMIN" }, facts, skipped);
}
