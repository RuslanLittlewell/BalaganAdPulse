import { AppError } from "#shared/domain/index.js";
import type { ActorContext } from "#shared/application/index.js";
import {
  CHAT_PAGE_SIZE, CHAT_RATE_LIMIT, CHAT_RATE_WINDOW_MS, POST_EXPIRY_MS, REPLY_WAIT_MS,
  CAPTION_LENGTH, MAX_ATTACHMENT_BYTES, cleanCaption, cleanClientId, cleanFileName, cleanText, firstPost, topicTitle,
  type ChatMessage, type RefusalReason,
} from "../domain/chat.js";
import type { ChatDependencies, ChatHistory, ConversationRef } from "./chat-ports.js";
import { createSlidingLimit } from "./sliding-limit.js";

export const CHAT_UNAVAILABLE = "The support chat is not available";
const REOPENED_NOTE = "Диалог снова открыт";
const CLOSED_NOTE = "Диалог закрыт. Новое сообщение пользователя откроет его снова.";
const THREAD_GONE = /thread not found/i;
const FLUSH_BATCH = 50;

export type SendResult =
  | { readonly kind: "sent"; readonly message: ChatMessage; readonly duplicate: boolean; readonly reopened: boolean }
  | { readonly kind: "refused"; readonly reason: RefusalReason };

const refused = (reason: RefusalReason): SendResult => ({ kind: "refused", reason });

export function createSupportChat(d: ChatDependencies) {
  const limit = createSlidingLimit(CHAT_RATE_LIMIT, CHAT_RATE_WINDOW_MS);
  let flushing: Promise<void> | null = null;

  const note = (conversation: ConversationRef, text: string) => {
    if (conversation.threadId === null) return;
    void d.group.post(conversation.threadId, text).catch((error: unknown) => {
      console.error("Failed to post a support note:", error instanceof Error ? error.message : error);
    });
  };

  const postOne = async (item: Awaited<ReturnType<typeof d.chat.unposted>>[number]) => {
    let { threadId } = item.conversation;
    if (threadId === null) {
      threadId = await d.group.openTopic(topicTitle(item.conversation.memberName, item.conversation.organization));
      await d.chat.setThread(item.conversation.id, threadId);
    }
    const text = item.first ? firstPost({
      name: item.conversation.memberName,
      email: item.conversation.memberEmail,
      role: item.conversation.role,
      organization: item.conversation.organization,
    }, item.text) : item.text;
    if (!item.attachment) {
      const sent = await d.group.post(threadId, text);
      await d.chat.markPosted(item.id, sent, d.clock.now());
      return;
    }
    const caption = text.trim();
    const bytes = await d.files.read(item.attachment.key);
    const sent = await d.group.postDocument(threadId, item.attachment.name, bytes, caption.slice(0, CAPTION_LENGTH));
    await d.chat.markPosted(item.id, sent, d.clock.now());
    if (caption.length > CAPTION_LENGTH) {
      await d.group.post(threadId, caption.slice(CAPTION_LENGTH)).catch((error: unknown) => {
        console.error("Failed to post the rest of a caption:", error instanceof Error ? error.message : error);
      });
    }
  };

  const flushOnce = async () => {
    const now = d.clock.now();
    await d.chat.failStale(new Date(now.getTime() - POST_EXPIRY_MS), now);
    const stuck = new Set<string>();
    for (const item of await d.chat.unposted(FLUSH_BATCH)) {
      if (stuck.has(item.conversation.id)) continue;
      try {
        await postOne(item);
      } catch (error) {
        stuck.add(item.conversation.id);
        const reason = error instanceof Error ? error.message : String(error);
        if (THREAD_GONE.test(reason)) await d.chat.setThread(item.conversation.id, null);
        console.error("Failed to post a support message:", reason);
      }
    }
  };

  const flush = (): Promise<void> => {
    if (!d.group.available) return Promise.resolve();
    flushing ??= flushOnce().finally(() => { flushing = null; });
    return flushing;
  };

  const checkUnanswered = async () => {
    const now = d.clock.now();
    for (const waiting of await d.chat.unanswered(new Date(now.getTime() - REPLY_WAIT_MS))) {
      await d.mailbox.notifyUnanswered(waiting);
      await d.chat.markEmailed(waiting.conversation.id, now);
    }
  };

  return {
    available: () => d.group.available,

    async send(actor: ActorContext, input: { id: unknown; text: unknown }): Promise<SendResult> {
      if (!d.group.available) return refused("unavailable");
      const clientId = cleanClientId(input.id);
      const text = cleanText(input.text);
      if (clientId === null || text === null) return refused("invalid");
      const existing = await d.chat.findSent(actor.membershipId, clientId);
      if (existing) return { kind: "sent", message: existing, duplicate: true, reopened: false };
      const at = d.clock.now();
      if (limit.exceeded(actor.userId, at.getTime())) return refused("rate_limited");
      limit.record(actor.userId, at.getTime());
      const stored = await d.chat.appendFromMember({ membershipId: actor.membershipId, clientId, text, at });
      if (stored.duplicate) return { kind: "sent", message: stored.message, duplicate: true, reopened: false };
      if (stored.reopened) note(stored.conversation, REOPENED_NOTE);
      void flush().catch((error: unknown) => {
        console.error("Failed to flush support messages:", error instanceof Error ? error.message : error);
      });
      return { kind: "sent", message: stored.message, duplicate: false, reopened: stored.reopened };
    },

    async sendAttachment(
      actor: ActorContext,
      input: { id: unknown; text: unknown; name: string; bytes: Buffer },
    ): Promise<SendResult> {
      if (!d.group.available) return refused("unavailable");
      const clientId = cleanClientId(input.id);
      const text = cleanCaption(input.text);
      if (clientId === null || text === null) return refused("invalid");
      if (input.bytes.length === 0 || input.bytes.length > MAX_ATTACHMENT_BYTES) return refused("invalid");
      const existing = await d.chat.findSent(actor.membershipId, clientId);
      if (existing) return { kind: "sent", message: existing, duplicate: true, reopened: false };
      const at = d.clock.now();
      if (limit.exceeded(actor.userId, at.getTime())) return refused("rate_limited");
      limit.record(actor.userId, at.getTime());
      const key = await d.files.store(input.bytes);
      let stored;
      try {
        stored = await d.chat.appendFromMember({
          membershipId: actor.membershipId, clientId, text, at,
          attachment: { name: cleanFileName(input.name), bytes: input.bytes.length, key },
        });
      } catch (error) {
        await d.files.discard(key).catch(() => undefined);
        throw error;
      }
      if (stored.duplicate) {
        await d.files.discard(key).catch(() => undefined);
        return { kind: "sent", message: stored.message, duplicate: true, reopened: false };
      }
      d.line.deliver(actor.userId, { kind: "support.message", message: stored.message });
      if (stored.reopened) {
        d.line.deliver(actor.userId, { kind: "support.status", status: "OPEN" });
        note(stored.conversation, REOPENED_NOTE);
      }
      void flush().catch((error: unknown) => {
        console.error("Failed to flush support messages:", error instanceof Error ? error.message : error);
      });
      return { kind: "sent", message: stored.message, duplicate: false, reopened: stored.reopened };
    },

    async attachment(actor: ActorContext, messageId: string): Promise<{ name: string; body: Uint8Array }> {
      if (!d.group.available) throw new AppError("unavailable", CHAT_UNAVAILABLE);
      const found = await d.chat.attachmentOf(actor.membershipId, messageId);
      if (!found) throw new AppError("not-found", "Attachment not found");
      return { name: found.name, body: await d.files.read(found.key) };
    },

    async history(actor: ActorContext, before: Date | null): Promise<ChatHistory> {
      if (!d.group.available) throw new AppError("unavailable", CHAT_UNAVAILABLE);
      return d.chat.history(actor.membershipId, before, CHAT_PAGE_SIZE);
    },

    async read(actor: ActorContext): Promise<void> {
      if (!d.group.available) return;
      await d.chat.markRead(actor.membershipId, d.clock.now());
      await d.notices.read(actor.membershipId);
    },

    async operatorReplied(input: { threadId: number; telegramMessageId: number; text: string }): Promise<void> {
      const stored = await d.chat.appendFromSupport({ ...input, at: d.clock.now() });
      if (!stored) return;
      d.line.deliver(stored.conversation.userId, { kind: "support.message", message: stored.message });
      await d.notices.replied(stored.conversation.membershipId);
      await d.telegram?.relay(stored.conversation.membershipId, input.text).catch((error: unknown) => {
        console.error("Failed to relay a support reply to Telegram:", error instanceof Error ? error.message : error);
      });
    },

    async operatorClosed(threadId: number): Promise<void> {
      const conversation = await d.chat.close(threadId);
      if (!conversation) return;
      d.line.deliver(conversation.userId, { kind: "support.status", status: "CLOSED" });
      note(conversation, CLOSED_NOTE);
    },

    flush,
    checkUnanswered,
    async tick(): Promise<void> {
      await flush();
      await checkUnanswered();
    },
  };
}

export type SupportChat = ReturnType<typeof createSupportChat>;
