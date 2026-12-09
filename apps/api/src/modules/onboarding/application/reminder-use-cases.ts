import { dueReminderSteps } from "../domain/reminders.js";
import { onboardingSteps } from "../domain/steps.js";
import type { ReminderDependencies } from "./ports.js";

export function createReminderUseCases(d: ReminderDependencies) {
  return {
    async tick(): Promise<number> {
      const now = d.clock.now();
      let sent = 0;
      for (const candidate of await d.candidates.list()) {
        const snapshot = await d.reader.read(candidate.actor);
        if (!snapshot || snapshot.hiddenAt !== null) continue;
        const steps = onboardingSteps(
          { role: candidate.actor.role, telegramOffered: false },
          { ...snapshot.facts, telegramLinked: true },
          snapshot.skipped,
        );
        const due = dueReminderSteps(steps, await d.records.of(candidate.actor.membershipId), candidate.linkedAt, now);
        if (due.length === 0) continue;
        try {
          await d.channel.send(candidate.chatId, due);
        } catch (error) {
          console.error("Failed to send an onboarding reminder:", error instanceof Error ? error.message : error);
          continue;
        }
        await d.records.mark(candidate.actor.membershipId, due, now);
        sent += 1;
      }
      return sent;
    },
  };
}

export type ReminderUseCases = ReturnType<typeof createReminderUseCases>;
