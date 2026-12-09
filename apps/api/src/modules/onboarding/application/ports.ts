import type { ActorContext, Clock } from "#shared/application/index.js";
import type { ReminderRecord } from "../domain/reminders.js";
import type { OnboardingStepKey, StepFacts } from "../domain/steps.js";

export type OrganizationFacts = Omit<StepFacts, "telegramLinked">;

export interface OnboardingSnapshot {
  readonly welcomedAt: Date | null;
  readonly hiddenAt: Date | null;
  readonly firstProjectId: string | null;
  readonly skipped: ReadonlySet<OnboardingStepKey>;
  readonly facts: OrganizationFacts;
}

export interface OnboardingReader {
  read(actor: ActorContext): Promise<OnboardingSnapshot | null>;
}

export interface OnboardingMarks {
  welcome(membershipId: string, at: Date): Promise<void>;
  hide(membershipId: string, at: Date): Promise<void>;
  skip(membershipId: string, step: OnboardingStepKey, at: Date): Promise<void>;
  open(membershipId: string, step: OnboardingStepKey, at: Date): Promise<void>;
}

export interface TelegramLinkStatus {
  status(actor: ActorContext): Promise<{ readonly available: boolean; readonly linked: boolean }>;
}

export interface OnboardingDependencies {
  readonly reader: OnboardingReader;
  readonly marks: OnboardingMarks;
  readonly telegram: TelegramLinkStatus;
  readonly clock: Clock;
}

export interface ReminderCandidate {
  readonly actor: ActorContext;
  readonly chatId: number;
  readonly linkedAt: Date;
}

export interface ReminderCandidates {
  list(): Promise<readonly ReminderCandidate[]>;
}

export interface ReminderRecords {
  of(membershipId: string): Promise<ReadonlyMap<string, ReminderRecord>>;
  mark(membershipId: string, steps: readonly OnboardingStepKey[], at: Date): Promise<void>;
}

export interface ReminderChannel {
  send(chatId: number, steps: readonly OnboardingStepKey[]): Promise<void>;
}

export interface ReminderDependencies {
  readonly candidates: ReminderCandidates;
  readonly reader: OnboardingReader;
  readonly records: ReminderRecords;
  readonly channel: ReminderChannel;
  readonly clock: Clock;
}
