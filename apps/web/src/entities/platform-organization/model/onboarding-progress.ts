import type { PlatformOnboardingStep } from "../api/api.js";

export interface OnboardingProgress {
  done: number;
  total: number;
  complete: boolean;
}

export function onboardingProgress(steps: readonly PlatformOnboardingStep[]): OnboardingProgress {
  const done = steps.filter((step) => step.done).length;
  return { done, total: steps.length, complete: steps.length > 0 && done === steps.length };
}

export type StepTone = "red" | "green" | "orange" | "gray" | "open";

export function stepTone(step: PlatformOnboardingStep): StepTone {
  if (step.key === "telegram") return step.done ? "green" : "red";
  if (step.done) return step.opened ? "green" : "orange";
  return step.skipped ? "gray" : "open";
}
