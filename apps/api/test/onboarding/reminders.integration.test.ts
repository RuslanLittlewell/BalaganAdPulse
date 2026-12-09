import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import { createReminderUseCases, REMINDER_INTERVAL_MS } from "../../src/modules/onboarding/index.js";
import {
  PrismaOnboardingReader,
  PrismaReminderCandidates,
  PrismaReminderRecords,
} from "../../src/modules/onboarding/infrastructure/prisma-onboarding.js";
import { resetDb } from "../helpers/db.js";
import { signInAs } from "../helpers/auth.js";

const LINKED = new Date("2026-12-01T10:00:00.000Z");
let now = LINKED;
const clock = { now: () => now };
const send = vi.fn(async (_chatId: number, _steps: readonly string[]) => undefined);

const reminders = createReminderUseCases({
  candidates: new PrismaReminderCandidates(prisma),
  reader: new PrismaOnboardingReader(prisma, clock),
  records: new PrismaReminderRecords(prisma),
  channel: { send },
  clock,
});

const CHAT = 4_000_000_001;

async function linkedAdmin(change: { notifications?: boolean } = {}) {
  const { membership } = await signInAs("Admin", { role: "ADMIN" });
  await prisma.telegramLink.create({
    data: { membershipId: membership!.id, chatId: CHAT, username: null, linkedAt: LINKED, notifications: change.notifications ?? true },
  });
  return membership!.id;
}

beforeEach(async () => {
  await resetDb();
  now = LINKED;
  send.mockReset();
  send.mockResolvedValue(undefined);
});
afterAll(async () => { await prisma.$disconnect(); });

describe("onboarding reminders", () => {
  it("sends nothing before two days and one message with every open step after", async () => {
    await linkedAdmin();

    now = new Date(LINKED.getTime() + REMINDER_INTERVAL_MS - 1);
    expect(await reminders.tick()).toBe(0);
    now = new Date(LINKED.getTime() + REMINDER_INTERVAL_MS);
    expect(await reminders.tick()).toBe(1);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(CHAT, ["client", "project", "adAccount", "team", "kpi"]);
  });

  it("records each reminder and repeats it after two more days, three times at most", async () => {
    const membershipId = await linkedAdmin();

    for (let round = 1; round <= 5; round += 1) {
      now = new Date(LINKED.getTime() + round * REMINDER_INTERVAL_MS);
      await reminders.tick();
    }

    expect(send).toHaveBeenCalledTimes(3);
    const rows = await prisma.onboardingReminder.findMany({ where: { membershipId } });
    expect(rows).toHaveLength(5);
    expect(rows.every((row) => row.sentCount === 3)).toBe(true);
  });

  it("leaves out skipped steps", async () => {
    const membershipId = await linkedAdmin();
    await prisma.onboardingSkip.create({ data: { membershipId, step: "kpi" } });

    now = new Date(LINKED.getTime() + REMINDER_INTERVAL_MS);
    await reminders.tick();

    expect(send).toHaveBeenCalledWith(CHAT, ["client", "project", "adAccount", "team"]);
  });

  it("sends nothing when notifications are off or the list is hidden", async () => {
    const membershipId = await linkedAdmin({ notifications: false });
    now = new Date(LINKED.getTime() + REMINDER_INTERVAL_MS);

    expect(await reminders.tick()).toBe(0);

    await prisma.telegramLink.update({ where: { membershipId }, data: { notifications: true } });
    await prisma.membership.update({ where: { id: membershipId }, data: { onboardingHiddenAt: LINKED } });
    expect(await reminders.tick()).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("records nothing when sending fails and tries again at the next tick", async () => {
    await linkedAdmin();
    now = new Date(LINKED.getTime() + REMINDER_INTERVAL_MS);
    send.mockRejectedValueOnce(new Error("blocked"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(await reminders.tick()).toBe(0);
    expect(await prisma.onboardingReminder.count()).toBe(0);
    expect(await reminders.tick()).toBe(1);
    quiet.mockRestore();
  });
});
