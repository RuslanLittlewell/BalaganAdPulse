export const MAX_CHAT_TEXT = 2000;
export const CHAT_PAGE_SIZE = 100;
export const CHAT_RATE_LIMIT = 20;
export const CHAT_RATE_WINDOW_MS = 10 * 60_000;
export const REPLY_WAIT_MS = 15 * 60_000;
export const POST_EXPIRY_MS = 24 * 60 * 60_000;
export const MAX_CLIENT_ID_LENGTH = 64;
export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
export const MAX_FILE_NAME_LENGTH = 200;
export const CAPTION_LENGTH = 1024;
export const TOPIC_TITLE_LENGTH = 128;

export const CONVERSATION_STATUSES = ["OPEN", "CLOSED"] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

export const MESSAGE_AUTHORS = ["MEMBER", "SUPPORT"] as const;
export type MessageAuthor = (typeof MESSAGE_AUTHORS)[number];

export const REFUSAL_REASONS = ["invalid", "rate_limited", "unavailable", "forbidden"] as const;
export type RefusalReason = (typeof REFUSAL_REASONS)[number];

export interface ChatAttachment {
  readonly name: string;
  readonly bytes: number;
}

export interface ChatMessage {
  readonly id: string;
  readonly author: MessageAuthor;
  readonly text: string;
  readonly createdAt: string;
  readonly readAt: string | null;
  readonly attachment: ChatAttachment | null;
}

export type SupportEvent =
  | { readonly kind: "support.message"; readonly message: ChatMessage }
  | { readonly kind: "support.status"; readonly status: ConversationStatus }
  | { readonly kind: "support.sent"; readonly id: string; readonly message: ChatMessage }
  | { readonly kind: "support.refused"; readonly id: string; readonly reason: RefusalReason };

export function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= 1 && text.length <= MAX_CHAT_TEXT ? text : null;
}

export function cleanCaption(value: unknown): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length <= MAX_CHAT_TEXT ? text : null;
}

export function cleanFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, MAX_FILE_NAME_LENGTH);
  return clean === "" ? "file" : clean;
}

export function cleanClientId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.length >= 1 && value.length <= MAX_CLIENT_ID_LENGTH ? value : null;
}

export function topicTitle(name: string, organization: string): string {
  return `${name} · ${organization}`.slice(0, TOPIC_TITLE_LENGTH);
}

export function firstPost(member: { name: string; email: string | null; role: string; organization: string }, text: string): string {
  const who = member.email ? `${member.name} <${member.email}>` : member.name;
  return `${who}\n${member.role} · ${member.organization}\n\n${text}`;
}
