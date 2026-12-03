import type { ChatHistory, ChatMessage, ChatStatus } from "../api.js";

export type RefusalReason = "invalid" | "rate_limited" | "unavailable" | "forbidden";

export interface PendingMessage {
  readonly clientId: string;
  readonly text: string;
  readonly file: File | null;
  readonly refusal: RefusalReason | null;
}

export interface ChatState {
  readonly status: ChatStatus;
  readonly messages: readonly ChatMessage[];
  readonly hasMore: boolean;
  readonly pending: readonly PendingMessage[];
}

export const EMPTY_CHAT: ChatState = { status: "OPEN", messages: [], hasMore: false, pending: [] };

const byTime = (a: ChatMessage, b: ChatMessage) =>
  a.createdAt === b.createdAt ? a.id.localeCompare(b.id) : a.createdAt.localeCompare(b.createdAt);

function merge(held: readonly ChatMessage[], incoming: readonly ChatMessage[]): ChatMessage[] {
  const byId = new Map(held.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, { ...byId.get(message.id), ...message });
  return [...byId.values()].sort(byTime);
}

export function loaded(state: ChatState, history: ChatHistory): ChatState {
  return { ...state, status: history.status, messages: merge([], history.messages), hasMore: history.hasMore };
}

export function loadedEarlier(state: ChatState, history: ChatHistory): ChatState {
  return { ...state, messages: merge(state.messages, history.messages), hasMore: history.hasMore };
}

export function received(state: ChatState, message: ChatMessage): ChatState {
  return { ...state, messages: merge(state.messages, [message]) };
}

export function statusChanged(state: ChatState, status: ChatStatus): ChatState {
  return { ...state, status };
}

export function queued(state: ChatState, clientId: string, text: string, file: File | null = null): ChatState {
  return { ...state, status: "OPEN", pending: [...state.pending, { clientId, text, file, refusal: null }] };
}

export function sent(state: ChatState, clientId: string, message: ChatMessage): ChatState {
  return {
    ...state,
    messages: merge(state.messages, [message]),
    pending: state.pending.filter((pending) => pending.clientId !== clientId),
  };
}

export function refused(state: ChatState, clientId: string, reason: RefusalReason): ChatState {
  return {
    ...state,
    pending: state.pending.map((pending) => (pending.clientId === clientId ? { ...pending, refusal: reason } : pending)),
  };
}

export function dismissed(state: ChatState, clientId: string): ChatState {
  return { ...state, pending: state.pending.filter((pending) => pending.clientId !== clientId) };
}

export function retrying(state: ChatState, clientId: string): ChatState {
  return {
    ...state,
    pending: state.pending.map((pending) => (pending.clientId === clientId ? { ...pending, refusal: null } : pending)),
  };
}

export function unread(state: ChatState): number {
  return state.messages.filter((message) => message.author === "SUPPORT" && message.readAt === null).length;
}

export function markedRead(state: ChatState, at: string): ChatState {
  return {
    ...state,
    messages: state.messages.map((message) =>
      message.author === "SUPPORT" && message.readAt === null ? { ...message, readAt: at } : message),
  };
}

export function waiting(state: ChatState): readonly PendingMessage[] {
  return state.pending.filter((pending) => pending.refusal === null && pending.file === null);
}
