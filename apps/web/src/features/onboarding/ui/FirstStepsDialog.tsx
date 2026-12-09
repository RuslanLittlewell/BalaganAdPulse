import { useLocation, useNavigate } from "react-router-dom";
import { CheckIcon, ChevronRightIcon, LockIcon } from "lucide-react";
import { useAuth } from "@/features/auth/index.js";
import { t } from "@/shared/config/index.js";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/index.js";
import { useHideFirstSteps, useOnboarding, useOpenStep, useSkipStep, type OnboardingStep } from "../api.js";
import { useFirstStepsDialog } from "../model/firstSteps.js";
import { stepLink } from "../model/stepLinks.js";

interface StepRowProps {
  step: OnboardingStep;
  locked: boolean;
  onGo: () => void;
  onSkip: () => void;
}

function StepRow({ step, locked, onGo, onSkip }: StepRowProps) {
  const title = t(`onboarding.step.${step.key}`);
  const why = t(`onboarding.step.${step.key}.why`);
  if (step.done) {
    return (
      <li data-step={step.key} data-done="true" className="flex items-start gap-3 rounded-lg p-2 text-muted-foreground">
        <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <span className="flex flex-col">
          <span className="text-sm font-medium line-through">{title}</span>
          <span className="sr-only">{t("onboarding.done")}</span>
        </span>
      </li>
    );
  }
  const skipped = step.skipped;
  return (
    <li
      data-step={step.key}
      data-done="false"
      data-skipped={skipped ? "true" : "false"}
      data-locked={locked ? "true" : "false"}
      className="flex items-start gap-1"
    >
      <Button
        type="button"
        variant="ghost"
        disabled={locked}
        onClick={onGo}
        className="h-auto min-w-0 flex-1 items-start justify-start gap-3 whitespace-normal p-2 text-left"
      >
        <span
          aria-hidden
          className={`mt-0.5 size-4 shrink-0 rounded-full border-2 ${skipped ? "border-dashed border-muted-foreground" : "border-input"}`}
        />
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">{title}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {locked ? t("onboarding.locked") : skipped ? t("onboarding.skipped") : why}
          </span>
        </span>
      </Button>
      {skipped ? null : (
        <Button type="button" variant="ghost" size="sm" className="mt-1 shrink-0 text-xs text-muted-foreground" onClick={onSkip}>
          {t("onboarding.skip")}
        </Button>
      )}
      {locked
        ? <LockIcon aria-hidden className="mx-2 mt-3 size-4 shrink-0 text-muted-foreground" />
        : <ChevronRightIcon aria-hidden className="mx-2 mt-3 size-4 shrink-0 text-muted-foreground" />}
    </li>
  );
}

export function FirstStepsDialog() {
  const { organization, platformAdmin } = useAuth();
  const { open, close } = useFirstStepsDialog();
  const onboarding = useOnboarding(organization != null && !platformAdmin);
  const hide = useHideFirstSteps();
  const skip = useSkipStep();
  const openStep = useOpenStep();
  const navigate = useNavigate();
  const location = useLocation();
  const steps = onboarding.data?.steps ?? [];
  const done = steps.filter((step) => step.done).length;
  const next = steps.findIndex((step) => !step.done && !step.skipped);

  const go = (step: OnboardingStep) => {
    const link = stepLink(step.key, onboarding.data?.firstProjectId ?? null);
    openStep.mutate(step.key);
    close();
    navigate({ pathname: link.pathname ?? location.pathname, search: link.search ?? "" });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent className="w-[min(480px,calc(100vw-2rem))] max-w-none">
        <DialogHeader>
          <DialogTitle>{t("onboarding.steps")}</DialogTitle>
          <DialogDescription>
            {t("onboarding.progress")} {done} {t("onboarding.of")} {steps.length}
          </DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-1">
          {steps.map((step, index) => (
            <StepRow
              key={step.key}
              step={step}
              locked={!step.skipped && index !== next}
              onGo={() => go(step)}
              onSkip={() => skip.mutate(step.key)}
            />
          ))}
        </ol>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              hide.mutate();
              close();
            }}
          >
            {t("onboarding.skipAll")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
