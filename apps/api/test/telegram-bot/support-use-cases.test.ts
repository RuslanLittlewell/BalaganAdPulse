import { describe, expect, it, vi } from "vitest";
import {
  createTelegramSupportUseCases,
  SUPPORT_CONVERSATION_MS,
  type SupportDeskHolder,
} from "../../src/modules/telegram-bot/index.js";

const NOW = new Date("2026-12-09T10:00:00.000Z");
const CHAT = 55;

function setup(options: { linked?: boolean; role?: string; send?: unknown } = {}) {
  const limits = new Map<number, Date | null>();
  const sendMessage = vi.fn(async () => undefined);
  const send = vi.fn(async () => options.send ?? { kind: "sent" });
  const holder: SupportDeskHolder = { desk: { available: () => true, send } };
  const useCases = createTelegramSupportUseCases({
    links: {
      memberOf: async () => (options.linked === false ? null : "m-1"),
      supportUntil: async (chat) => limits.get(chat) ?? null,
      setSupportUntil: async (chat, until) => { limits.set(chat, until); },
      supportChatOf: async (_membership, now) => {
        const until = limits.get(CHAT);
        return until && until > now ? CHAT : null;
      },
    },
    members: {
      describe: async (id) => ({
        role: options.role ?? "ADMIN", active: true, organizationActive: true, tasksOn: true,
        actor: { userId: "u-1", membershipId: id, orgId: "org", role: options.role ?? "ADMIN" },
      }),
    } as never,
    holder,
    api: { sendMessage },
    ids: { generate: () => "id-1" },
    clock: { now: () => NOW },
    reply: (text) => `reply:${text}`,
  });
  return { useCases, limits, sendMessage, send, holder };
}

describe("support conversations in the bot", () => {
  it("opens a conversation for a day and extends it with each message", async () => {
    const { useCases, limits } = setup();

    expect(await useCases.begin(CHAT)).toEqual({ kind: "started" });
    expect(limits.get(CHAT)).toEqual(new Date(NOW.getTime() + SUPPORT_CONVERSATION_MS));
    expect(await useCases.active(CHAT)).toBe(true);
    expect(await useCases.message(CHAT, "Привет")).toEqual({ kind: "sent" });
  });

  it("closes the conversation on leave", async () => {
    const { useCases } = setup();
    await useCases.begin(CHAT);

    await useCases.leave(CHAT);

    expect(await useCases.active(CHAT)).toBe(false);
  });

  it("answers an unlinked chat and an unavailable desk", async () => {
    expect(await setup({ linked: false }).useCases.begin(CHAT)).toEqual({ kind: "unlinked" });
    const closed = setup();
    closed.holder.desk = null;
    expect(await closed.useCases.begin(CHAT)).toEqual({ kind: "unavailable" });
    expect(await closed.useCases.message(CHAT, "x")).toEqual({ kind: "unavailable" });
  });

  it("maps the desk refusals", async () => {
    expect(await setup({ send: { kind: "refused", reason: "rate_limited" } }).useCases.message(CHAT, "x"))
      .toEqual({ kind: "rate-limited" });
    expect(await setup({ send: { kind: "refused", reason: "invalid" } }).useCases.message(CHAT, "x"))
      .toEqual({ kind: "invalid" });
  });

  it("relays an operator reply only while the conversation is open", async () => {
    const { useCases, sendMessage } = setup();

    await useCases.relay("m-1", "ignored");
    await useCases.begin(CHAT);
    await useCases.relay("m-1", "Ответ");

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith(CHAT, { html: "reply:Ответ" });
  });
});
