import { z } from "zod";
import type { OperatorUpdate, SupportGroup } from "../application/chat-ports.js";

const TELEGRAM_ORIGIN = "https://api.telegram.org";
const REQUEST_TIMEOUT_MS = 30_000;
const POLL_GRACE_MS = 10_000;

export class SupportTelegramError extends Error {
  constructor(readonly method: string, readonly status: number, readonly description: string) {
    super(`Telegram ${method} failed with ${status}: ${description}`);
    this.name = "SupportTelegramError";
  }
}

const envelope = z.object({
  ok: z.boolean(),
  result: z.unknown().optional(),
  description: z.string().optional(),
});

const message = z.object({
  message_id: z.number().int(),
  message_thread_id: z.number().int().optional(),
  chat: z.object({ id: z.number().int() }),
  from: z.object({ is_bot: z.boolean().optional() }).optional(),
  text: z.string().optional(),
});

const update = z.object({ update_id: z.number().int(), message: message.optional() });

export type SupportUpdate = OperatorUpdate;

function toUpdate(raw: unknown): SupportUpdate | null {
  const parsed = update.safeParse(raw);
  if (!parsed.success) {
    const id = z.object({ update_id: z.number().int() }).safeParse(raw);
    return id.success ? { id: id.data.update_id, message: null } : null;
  }
  const sent = parsed.data.message;
  return {
    id: parsed.data.update_id,
    message: sent ? {
      chatId: sent.chat.id,
      threadId: sent.message_thread_id ?? null,
      messageId: sent.message_id,
      fromBot: sent.from?.is_bot === true,
      text: sent.text ?? null,
    } : null,
  };
}

export class SupportTelegram implements SupportGroup {
  readonly available = true;

  constructor(
    private readonly token: string,
    private readonly chatId: number,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private async call(method: string, body: Record<string, unknown> | FormData, signal?: AbortSignal): Promise<unknown> {
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS + (method === "getUpdates" ? POLL_GRACE_MS : 0));
    const form = body instanceof FormData;
    const response = await this.fetcher(`${TELEGRAM_ORIGIN}/bot${this.token}/${method}`, {
      method: "POST",
      ...(form ? {} : { headers: { "Content-Type": "application/json" } }),
      body: form ? body : JSON.stringify(body),
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const parsed = envelope.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new SupportTelegramError(method, response.status, "unreadable answer");
    if (!parsed.data.ok) throw new SupportTelegramError(method, response.status, parsed.data.description ?? "not ok");
    return parsed.data.result;
  }

  async openTopic(title: string): Promise<number> {
    const result = await this.call("createForumTopic", { chat_id: this.chatId, name: title });
    return z.object({ message_thread_id: z.number().int() }).parse(result).message_thread_id;
  }

  async post(threadId: number, text: string): Promise<number> {
    const result = await this.call("sendMessage", {
      chat_id: this.chatId, message_thread_id: threadId, text,
      link_preview_options: { is_disabled: true },
    });
    return z.object({ message_id: z.number().int() }).parse(result).message_id;
  }

  async postDocument(threadId: number, name: string, bytes: Uint8Array, caption: string): Promise<number> {
    const form = new FormData();
    form.append("chat_id", String(this.chatId));
    form.append("message_thread_id", String(threadId));
    if (caption !== "") form.append("caption", caption);
    form.append("document", new Blob([bytes as BlobPart]), name);
    const result = await this.call("sendDocument", form);
    return z.object({ message_id: z.number().int() }).parse(result).message_id;
  }

  async getUpdates(offset: number | null, timeoutSeconds: number, signal: AbortSignal): Promise<SupportUpdate[]> {
    const result = await this.call("getUpdates", {
      ...(offset === null ? {} : { offset }),
      timeout: timeoutSeconds,
      allowed_updates: ["message"],
    }, signal);
    return z.array(z.unknown()).parse(result).map(toUpdate).filter((each): each is SupportUpdate => each !== null);
  }
}

export const UNAVAILABLE_GROUP: SupportGroup = {
  available: false,
  openTopic: () => Promise.reject(new Error("The support group is not configured")),
  post: () => Promise.reject(new Error("The support group is not configured")),
  postDocument: () => Promise.reject(new Error("The support group is not configured")),
};
