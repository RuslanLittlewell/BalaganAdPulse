import { Prisma, type PrismaClient } from "@prisma/client";
import type { ChatMessage } from "../domain/chat.js";
import type {
  AppendedFromMember, AppendedFromSupport, ChatHistory, ChatRepository, ConversationRef,
  UnansweredConversation, UnpostedMessage,
} from "../application/chat-ports.js";

const withMember = {
  membership: {
    select: {
      id: true, userId: true, role: true,
      user: { select: { name: true, email: true } },
      org: { select: { name: true } },
    },
  },
} satisfies Prisma.SupportConversationInclude;

type StoredConversation = Prisma.SupportConversationGetPayload<{ include: typeof withMember }>;

const refOf = (row: StoredConversation): ConversationRef => ({
  id: row.id,
  membershipId: row.membershipId,
  userId: row.membership.userId,
  status: row.status,
  threadId: row.threadId,
  memberName: row.membership.user.name,
  memberEmail: row.membership.user.email,
  role: row.membership.role,
  organization: row.membership.org.name,
});

interface MessageRow {
  id: string; author: "MEMBER" | "SUPPORT"; text: string; createdAt: Date; readAt: Date | null;
  attachmentName?: string | null; attachmentBytes?: number | null;
}

const messageOf = (row: MessageRow): ChatMessage => ({
  id: row.id,
  author: row.author,
  text: row.text,
  createdAt: row.createdAt.toISOString(),
  readAt: row.readAt?.toISOString() ?? null,
  attachment: row.attachmentName ? { name: row.attachmentName, bytes: row.attachmentBytes ?? 0 } : null,
});

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

export class PrismaSupportChat implements ChatRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findSent(membershipId: string, clientId: string): Promise<ChatMessage | null> {
    const row = await this.prisma.supportMessage.findFirst({
      where: { clientId, conversation: { membershipId } },
    });
    return row && messageOf(row);
  }

  async appendFromMember(input: {
    membershipId: string; clientId: string; text: string; at: Date;
    attachment?: { name: string; bytes: number; key: string };
  }): Promise<AppendedFromMember> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.storeFromMember(input);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const existing = await this.prisma.supportMessage.findFirst({
          where: { clientId: input.clientId, conversation: { membershipId: input.membershipId } },
          include: { conversation: { include: withMember } },
        });
        if (existing) {
          return { conversation: refOf(existing.conversation), message: messageOf(existing), duplicate: true, reopened: false };
        }
        if (attempt >= 3) throw error;
      }
    }
  }

  private storeFromMember(input: {
    membershipId: string; clientId: string; text: string; at: Date;
    attachment?: { name: string; bytes: number; key: string };
  }): Promise<AppendedFromMember> {
    const { membershipId, clientId, text, at, attachment } = input;
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.supportConversation.findUnique({ where: { membershipId }, select: { status: true } });
      const conversation = await tx.supportConversation.upsert({
        where: { membershipId },
        create: { membershipId },
        update: { status: "OPEN", ...(before?.status === "CLOSED" ? { awaitingEmailedAt: null } : {}) },
        include: withMember,
      });
      const row = await tx.supportMessage.create({
        data: {
          conversationId: conversation.id, author: "MEMBER", text, clientId, createdAt: at,
          ...(attachment ? { attachmentName: attachment.name, attachmentBytes: attachment.bytes, attachmentKey: attachment.key } : {}),
        },
      });
      return {
        conversation: refOf(conversation),
        message: messageOf(row),
        duplicate: false,
        reopened: before?.status === "CLOSED",
      };
    });
  }

  async attachmentOf(membershipId: string, messageId: string): Promise<{ name: string; key: string } | null> {
    const row = await this.prisma.supportMessage.findFirst({
      where: { id: messageId, conversation: { membershipId }, attachmentKey: { not: null } },
      select: { attachmentName: true, attachmentKey: true },
    });
    return row?.attachmentKey ? { name: row.attachmentName ?? "file", key: row.attachmentKey } : null;
  }

  async appendFromSupport(input: { threadId: number; telegramMessageId: number; text: string; at: Date }): Promise<AppendedFromSupport | null> {
    const conversation = await this.prisma.supportConversation.findUnique({
      where: { threadId: input.threadId }, include: withMember,
    });
    if (!conversation) return null;
    try {
      const row = await this.prisma.supportMessage.create({
        data: {
          conversationId: conversation.id, author: "SUPPORT", text: input.text,
          telegramMessageId: input.telegramMessageId, postedAt: input.at, createdAt: input.at,
        },
      });
      await this.prisma.supportConversation.update({ where: { id: conversation.id }, data: { awaitingEmailedAt: null } });
      return { conversation: refOf(conversation), message: messageOf(row) };
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  }

  async history(membershipId: string, before: Date | null, limit: number): Promise<ChatHistory> {
    const conversation = await this.prisma.supportConversation.findUnique({ where: { membershipId } });
    if (!conversation) return { status: "OPEN", messages: [], hasMore: false };
    const rows = await this.prisma.supportMessage.findMany({
      where: { conversationId: conversation.id, ...(before ? { createdAt: { lt: before } } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    });
    return {
      status: conversation.status,
      messages: rows.slice(0, limit).reverse().map(messageOf),
      hasMore: rows.length > limit,
    };
  }

  async markRead(membershipId: string, at: Date): Promise<void> {
    await this.prisma.supportMessage.updateMany({
      where: { author: "SUPPORT", readAt: null, conversation: { membershipId } },
      data: { readAt: at },
    });
  }

  async close(threadId: number): Promise<ConversationRef | null> {
    const found = await this.prisma.supportConversation.findUnique({ where: { threadId } });
    if (!found) return null;
    const row = await this.prisma.supportConversation.update({
      where: { id: found.id }, data: { status: "CLOSED" }, include: withMember,
    });
    return refOf(row);
  }

  async unposted(limit: number): Promise<UnpostedMessage[]> {
    const rows = await this.prisma.supportMessage.findMany({
      where: { author: "MEMBER", postedAt: null, postFailedAt: null },
      orderBy: { createdAt: "asc" },
      take: limit,
      include: { conversation: { include: withMember } },
    });
    const first = new Map<string, boolean>();
    const result: UnpostedMessage[] = [];
    for (const row of rows) {
      if (!first.has(row.conversationId)) {
        const posted = await this.prisma.supportMessage.count({
          where: { conversationId: row.conversationId, author: "MEMBER", postedAt: { not: null } },
        });
        first.set(row.conversationId, posted === 0);
      }
      result.push({
        id: row.id, text: row.text,
        attachment: row.attachmentKey ? { name: row.attachmentName ?? "file", key: row.attachmentKey } : null,
        first: first.get(row.conversationId) === true,
        conversation: refOf(row.conversation),
      });
      first.set(row.conversationId, false);
    }
    return result;
  }

  async setThread(conversationId: string, threadId: number | null): Promise<void> {
    await this.prisma.supportConversation.update({ where: { id: conversationId }, data: { threadId } });
  }

  async markPosted(messageId: string, telegramMessageId: number, at: Date): Promise<void> {
    await this.prisma.supportMessage.update({ where: { id: messageId }, data: { telegramMessageId, postedAt: at } });
  }

  async failStale(olderThan: Date, at: Date): Promise<void> {
    await this.prisma.supportMessage.updateMany({
      where: { author: "MEMBER", postedAt: null, postFailedAt: null, createdAt: { lt: olderThan } },
      data: { postFailedAt: at },
    });
  }

  async unanswered(waitingSince: Date): Promise<UnansweredConversation[]> {
    const candidates = await this.prisma.supportConversation.findMany({
      where: {
        status: "OPEN",
        awaitingEmailedAt: null,
        messages: { some: { author: "MEMBER", createdAt: { lt: waitingSince } } },
      },
      include: withMember,
    });
    const waiting: UnansweredConversation[] = [];
    for (const conversation of candidates) {
      const lastReply = await this.prisma.supportMessage.findFirst({
        where: { conversationId: conversation.id, author: "SUPPORT" },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });
      const messages = await this.prisma.supportMessage.findMany({
        where: {
          conversationId: conversation.id, author: "MEMBER",
          ...(lastReply ? { createdAt: { gt: lastReply.createdAt } } : {}),
        },
        orderBy: { createdAt: "asc" },
        select: { text: true, createdAt: true, attachmentName: true },
      });
      const oldest = messages[0];
      if (oldest && oldest.createdAt < waitingSince) {
        waiting.push({
          conversation: refOf(conversation),
          messages: messages.map((message) => ({
            createdAt: message.createdAt,
            text: message.attachmentName ? `${message.text}\n[файл: ${message.attachmentName}]`.trim() : message.text,
          })),
        });
      }
    }
    return waiting;
  }

  async markEmailed(conversationId: string, at: Date): Promise<void> {
    await this.prisma.supportConversation.update({ where: { id: conversationId }, data: { awaitingEmailedAt: at } });
  }
}
