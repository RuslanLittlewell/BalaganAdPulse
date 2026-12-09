import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Role } from "@adpulse/access-policy";
import { useAuth } from "@/features/auth/index.js";
import { useTelegramLink, useTelegramStatus } from "@/features/telegram-bot/api/queries.js";
import { t, type MessageKey } from "@/shared/config/index.js";
import {
  BalaganSignature,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/index.js";
import { onboardingKey, useOnboarding, useSkipStep, useWelcomed } from "../api.js";
import { remainingSteps, useFirstStepsDialog } from "../model/firstSteps.js";

const WELCOME_TEXT: Readonly<Record<Role, MessageKey>> = {
  ADMIN: "onboarding.welcome.ADMIN",
  MANAGER: "onboarding.welcome.MANAGER",
  GUEST: "onboarding.welcome.GUEST",
  CLIENT: "onboarding.welcome.CLIENT",
  CLIENT_ADMIN: "onboarding.welcome.CLIENT",
  PARTNER: "onboarding.welcome.PARTNER",
};

export function WelcomeDialog() {
  const { organization, platformAdmin, role } = useAuth();
  const onboarding = useOnboarding(organization != null && !platformAdmin);
  const welcomed = useWelcomed();
  const skip = useSkipStep();
  const queryClient = useQueryClient();
  const showSteps = useFirstStepsDialog((state) => state.show);
  const [closed, setClosed] = useState(false);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const link = useTelegramLink();
  const data = onboarding.data;
  const telegramStep = data?.steps.find((step) => step.key === "telegram");
  const askTelegram = telegramStep != null && !telegramStep.done && !telegramStep.skipped;
  const status = useTelegramStatus(askTelegram && linkUrl !== null);
  const linked = status.data?.linked === true;

  useEffect(() => {
    if (linked && askTelegram) void queryClient.invalidateQueries({ queryKey: onboardingKey });
  }, [linked, askTelegram, queryClient]);

  if (!role || !data || data.welcomed || closed) return null;
  const leadsToSteps = remainingSteps(data) > 0;
  const connecting = askTelegram && !linked && status.data?.available !== false;

  const close = (thenSteps: boolean) => {
    setClosed(true);
    welcomed.mutate();
    if (thenSteps) showSteps();
  };

  const connect = () => link.mutate(undefined, { onSuccess: ({ url }) => setLinkUrl(url) });

  const noTelegram = () => {
    skip.mutate("telegram");
    setClosed(true);
    welcomed.mutate();
    if (remainingSteps({ ...data, steps: data.steps.map((step) => (step.key === "telegram" ? { ...step, skipped: true } : step)) }) > 0) {
      showSteps();
    }
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) close(false); }}>
      <DialogContent className="w-[min(480px,calc(100vw-2rem))] max-w-none gap-4 overflow-hidden px-8 pb-7 pt-10 text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(70%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_24%,transparent),transparent)]"
        />
        <div className="relative flex justify-center pb-1">
          <BalaganSignature width="min(300px, 70vw)" />
        </div>
        <DialogHeader className="relative items-center gap-2 pr-0 text-center">
          <DialogTitle className="text-xl">{t("onboarding.welcome.title")}</DialogTitle>
          <DialogDescription className="max-w-sm whitespace-pre-line text-sm leading-relaxed">{t(WELCOME_TEXT[role])}</DialogDescription>
        </DialogHeader>
        {connecting && linkUrl !== null && (
          <p className="relative text-xs text-muted-foreground">{t("telegram.pending")}</p>
        )}
        {askTelegram && linked && (
          <p role="status" className="relative text-sm text-emerald-500">{t("onboarding.welcome.telegramLinked")}</p>
        )}
        <DialogFooter className="relative justify-center sm:justify-center">
          {connecting ? (
            <>
              {linkUrl !== null ? (
                <Button asChild className="min-w-40">
                  <a href={linkUrl} target="_blank" rel="noreferrer">{t("telegram.open")}</a>
                </Button>
              ) : (
                <Button type="button" className="min-w-40" disabled={link.isPending} onClick={connect}>
                  {t("onboarding.welcome.telegramConnect")}
                </Button>
              )}
              <Button type="button" variant="ghost" className="min-w-40" onClick={noTelegram}>
                {t("onboarding.welcome.telegramNone")}
              </Button>
            </>
          ) : leadsToSteps ? (
            <Button type="button" className="min-w-40" onClick={() => close(true)}>{t("onboarding.welcome.start")}</Button>
          ) : (
            <Button type="button" className="min-w-40" onClick={() => close(false)}>{t("onboarding.welcome.close")}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
