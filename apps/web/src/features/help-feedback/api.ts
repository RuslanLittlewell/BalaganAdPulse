import { useMutation, useQuery } from "@tanstack/react-query";
import { http } from "@/shared/lib/index.js";

export const FEEDBACK_TOPICS = ["PROBLEM", "IMPROVEMENT", "QUESTION", "TARIFF", "AD_ACCOUNTS", "OTHER"] as const;
export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];

export interface SupportContacts {
  email: string | null;
  feedback: boolean;
  chat: boolean;
}

export type ChatAuthor = "MEMBER" | "SUPPORT";
export type ChatStatus = "OPEN" | "CLOSED";

export interface ChatMessage {
  id: string;
  author: ChatAuthor;
  text: string;
  createdAt: string;
  readAt: string | null;
  attachment: { name: string; bytes: number } | null;
}

export const MAX_CHAT_FILE_BYTES = 3 * 1024 * 1024;

export interface ChatHistory {
  status: ChatStatus;
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface FeedbackInput {
  topic: FeedbackTopic;
  message: string;
  page: string;
  userAgent: string;
  screen: string;
  screenshots: readonly File[];
}

export const supportApi = {
  contacts: () => http.get<SupportContacts>("/support/contacts"),
  chat: (before?: string) =>
    http.get<ChatHistory>(`/support/chat${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  attach: (clientId: string, text: string, file: File) => {
    const form = new FormData();
    form.append("id", clientId);
    form.append("text", text);
    form.append("file", file, file.name);
    return http.postForm<ChatMessage>("/support/chat/attachments", form);
  },
  download: (messageId: string) => http.getBlob(`/support/chat/attachments/${encodeURIComponent(messageId)}`),
  sendFeedback: (input: FeedbackInput) => {
    const form = new FormData();
    form.append("topic", input.topic);
    form.append("message", input.message);
    form.append("page", input.page);
    form.append("userAgent", input.userAgent);
    form.append("screen", input.screen);
    for (const screenshot of input.screenshots) form.append("screenshots", screenshot, screenshot.name);
    return http.postForm<void>("/support/feedback", form);
  },
};

export const supportContactsKey = ["support", "contacts"] as const;

export function useSupportContacts(enabled: boolean) {
  return useQuery({ queryKey: supportContactsKey, queryFn: supportApi.contacts, enabled, staleTime: 5 * 60 * 1000 });
}

export function useSendFeedback() {
  return useMutation({ mutationFn: supportApi.sendFeedback });
}
