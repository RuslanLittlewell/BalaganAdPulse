import { prisma } from "#shared/infrastructure/prisma.js";
import { createChatWorker } from "#modules/support/index.js";
import {
  createOnboardingRouter,
  createOnboardingUseCases,
  createReminderUseCases,
  type ReminderChannel,
  type TelegramLinkStatus,
} from "#modules/onboarding/index.js";
import {
  PrismaOnboardingMarks,
  PrismaOnboardingReader,
  PrismaReminderCandidates,
  PrismaReminderRecords,
} from "#modules/onboarding/infrastructure/prisma-onboarding.js";
import type { Kernel } from "./kernel.js";

const REMINDER_TICK_MS = 60 * 60 * 1000;
const IDLE = { start: () => undefined, stop: async () => undefined };

export function wireOnboarding(
  { clock }: Kernel,
  { telegram, reminders }: { telegram: TelegramLinkStatus; reminders: ReminderChannel | null },
) {
  const reader = new PrismaOnboardingReader(prisma, clock);
  const onboarding = createOnboardingUseCases({
    reader,
    marks: new PrismaOnboardingMarks(prisma),
    telegram,
    clock,
  });
  const reminderUseCases = reminders
    ? createReminderUseCases({
      candidates: new PrismaReminderCandidates(prisma),
      reader,
      records: new PrismaReminderRecords(prisma),
      channel: reminders,
      clock,
    })
    : null;
  return {
    onboardingRouter: createOnboardingRouter(onboarding),
    onboardingWorker: reminderUseCases
      ? createChatWorker({ tick: reminderUseCases.tick, intervalMs: REMINDER_TICK_MS })
      : IDLE,
  };
}
