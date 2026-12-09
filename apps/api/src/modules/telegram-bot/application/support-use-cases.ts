import type { ActorContext, Clock, IdGenerator } from "#shared/application/index.js";
import type { BotApi } from "./bot-api.js";
import { botActorOf } from "./link-use-cases.js";
import type { TelegramLinks, TelegramMembers } from "./ports.js";

export const SUPPORT_CONVERSATION_MS = 24 * 60 * 60 * 1000;

export type SupportSendResult =
  | { readonly kind: "sent" }
  | { readonly kind: "refused"; readonly reason: "unavailable" | "invalid" | "rate_limited" | "forbidden" };

export interface SupportDesk {
  available(): boolean;
  send(actor: ActorContext, input: { id: string; text: string }): Promise<SupportSendResult>;
}

export type SupportOutcome =
  | { readonly kind: "unlinked" }
  | { readonly kind: "forbidden" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "started" }
  | { readonly kind: "sent" }
  | { readonly kind: "rate-limited" }
  | { readonly kind: "invalid" };

export interface SupportDeskHolder {
  desk: SupportDesk | null;
}

export interface TelegramSupportDependencies {
  readonly links: Pick<TelegramLinks, "memberOf" | "supportUntil" | "setSupportUntil" | "supportChatOf">;
  readonly members: TelegramMembers;
  readonly holder: SupportDeskHolder;
  readonly api: Pick<BotApi, "sendMessage">;
  readonly ids: IdGenerator;
  readonly clock: Clock;
  readonly reply: (text: string) => string;
}

export function createTelegramSupportUseCases(d: TelegramSupportDependencies) {
  const until = () => new Date(d.clock.now().getTime() + SUPPORT_CONVERSATION_MS);

  const actorOf = async (chatId: number) => {
    const membershipId = await d.links.memberOf(chatId);
    if (membershipId === null) return { kind: "unlinked" } as const;
    const actor = await botActorOf(d.members, membershipId);
    return actor ? { kind: "actor", actor } as const : { kind: "forbidden" } as const;
  };

  return {
    async active(chatId: number): Promise<boolean> {
      const limit = await d.links.supportUntil(chatId);
      return limit !== null && limit > d.clock.now();
    },

    async begin(chatId: number): Promise<SupportOutcome> {
      const found = await actorOf(chatId);
      if (found.kind !== "actor") return found;
      if (!d.holder.desk?.available()) return { kind: "unavailable" };
      await d.links.setSupportUntil(chatId, until());
      return { kind: "started" };
    },

    async message(chatId: number, text: string): Promise<SupportOutcome> {
      const found = await actorOf(chatId);
      if (found.kind !== "actor") return found;
      const desk = d.holder.desk;
      if (!desk?.available()) return { kind: "unavailable" };
      const result = await desk.send(found.actor, { id: d.ids.generate(), text });
      if (result.kind === "refused") {
        if (result.reason === "rate_limited") return { kind: "rate-limited" };
        return result.reason === "invalid" ? { kind: "invalid" } : { kind: "unavailable" };
      }
      await d.links.setSupportUntil(chatId, until());
      return { kind: "sent" };
    },

    async leave(chatId: number): Promise<void> {
      if ((await d.links.supportUntil(chatId)) !== null) await d.links.setSupportUntil(chatId, null);
    },

    async relay(membershipId: string, text: string): Promise<void> {
      const chatId = await d.links.supportChatOf(membershipId, d.clock.now());
      if (chatId !== null) await d.api.sendMessage(chatId, { html: d.reply(text) });
    },
  };
}

export type TelegramSupportUseCases = ReturnType<typeof createTelegramSupportUseCases>;
