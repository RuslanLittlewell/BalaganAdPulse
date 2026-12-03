import { z } from "zod";
import { ref, type ComponentDocs, type RouteDoc } from "#shared/presentation/openapi.js";
import { chatHistorySchema } from "./support-schemas.js";
import { FEEDBACK_TOPICS, MAX_FEEDBACK_MESSAGE_LENGTH, MAX_SCREENSHOTS } from "#modules/support/domain/feedback.js";

const supportContacts = z.object({
  email: z.email().nullable(),
  feedback: z.boolean(),
  chat: z.boolean(),
});

const chatMessage = z.object({
  id: z.string(),
  author: z.enum(["MEMBER", "SUPPORT"]),
  text: z.string(),
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  attachment: z.object({ name: z.string(), bytes: z.number().int() }).nullable(),
});

const chatHistory = z.object({
  status: z.enum(["OPEN", "CLOSED"]),
  messages: z.array(chatMessage),
  hasMore: z.boolean(),
});

export const supportComponents: ComponentDocs = {
  SupportContacts: supportContacts,
  SupportChatHistory: chatHistory,
  SupportChatMessage: chatMessage,
};

export const supportDoc: RouteDoc = {
  tag: "Support",
  tagDescription: "The help and feedback dialog: the support address and the feedback form",
  operations: [
    {
      method: "get",
      path: "/contacts",
      summary: "Read the support address",
      description: "The address set in SUPPORT_EMAIL, or null, whether feedback can be sent now, and whether the chat is available.",
      success: { status: 200, description: "The support contacts", schema: ref("SupportContacts") },
      errors: [401, 403],
    },
    {
      method: "get",
      path: "/chat",
      summary: "Read the member's support conversation",
      description: "The latest 100 messages from the oldest to the newest. Pass `before`, the time of the oldest message held, to load earlier ones. Messages are sent and read over the realtime WebSocket: a `support.send` frame with a client-chosen `id` and a `text` of 1 to 2000 characters is answered by `support.sent` or `support.refused`, and `support.read` marks the replies read. Operator replies arrive as `support.message` frames.",
      query: chatHistorySchema,
      success: { status: 200, description: "The conversation", schema: ref("SupportChatHistory") },
      errors: [400, 401, 403, 503],
    },
    {
      method: "post",
      path: "/chat/attachments",
      summary: "Send a message with a file",
      description: "One file of at most 3 MB of any type under `file`, a client-chosen `id` and an optional `text` of at most 2000 characters. The file reaches the support topic as a Telegram document. The stored message also reaches the member's open connections as a `support.message` frame. It shares the rate limit of chat messages: 20 in 10 minutes. A repeated `id` answers 200 with the stored message.",
      bodyType: "multipart/form-data",
      body: {
        type: "object",
        properties: {
          id: { type: "string", minLength: 1, maxLength: 64 },
          text: { type: "string", maxLength: 2000 },
          file: { type: "string", format: "binary" },
        },
        required: ["id", "file"],
      },
      success: { status: 201, description: "The stored message", schema: ref("SupportChatMessage") },
      errors: [400, 401, 403, 429, 503],
    },
    {
      method: "get",
      path: "/chat/attachments/:messageId",
      summary: "Download an attachment of the member's own conversation",
      description: "Served as an attachment with a generic content type. Another member's message answers 404.",
      success: { status: 200, description: "The file bytes" },
      errors: [401, 403, 404, 503],
    },
    {
      method: "post",
      path: "/feedback",
      summary: "Send feedback to support",
      description: "Up to three PNG, JPEG or WebP files of at most 5 MB under `screenshots`. One email goes to SUPPORT_EMAIL with the screenshots attached and the sender's email as the reply-to address. The organization, the sender, the role and the tariff come from the session. Open on an expired trial. Five messages per person in ten minutes.",
      bodyType: "multipart/form-data",
      body: {
        type: "object",
        properties: {
          topic: { type: "string", enum: [...FEEDBACK_TOPICS] },
          message: { type: "string", minLength: 1, maxLength: MAX_FEEDBACK_MESSAGE_LENGTH },
          page: { type: "string", maxLength: 2000 },
          userAgent: { type: "string", maxLength: 1000 },
          screen: { type: "string", maxLength: 40 },
          screenshots: { type: "array", maxItems: MAX_SCREENSHOTS, items: { type: "string", format: "binary" } },
        },
        required: ["topic", "message"],
      },
      success: { status: 202, description: "The mail server accepted the message" },
      errors: [400, 401, 403, 429, 503],
    },
  ],
};
