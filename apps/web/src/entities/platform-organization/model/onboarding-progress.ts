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
