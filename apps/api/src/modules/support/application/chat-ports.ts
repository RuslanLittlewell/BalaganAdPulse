import type { Clock } from "#shared/application/index.js";
import type { ChatMessage, ConversationStatus, SupportEvent } from "../domain/chat.js";

export interface OperatorUpdate {
  readonly id: number;
  readonly message: {
    readonly chatId: number;
    readonly threadId: number | null;
    readonly messageId: number;
    readonly fromBot: boolean;
    readonly text: string | null;
  } | null;
}

export interface ConversationRef {
  readonly id: string;
  readonly membershipId: string;
  readonly userId: string;
  readonly status: ConversationStatus;
  readonly threadId: number | null;
  readonly memberName: string;
  readonly memberEmail: string | null;
  readonly role: string;
  readonly organization: string;
}

export interface AppendedFromMember {
  readonly conversation: ConversationRef;
  readonly message: ChatMessage;
  readonly duplicate: boolean;
  readonly reopened: boolean;
}

export interface AppendedFromSupport {
  readonly conversation: ConversationRef;
  readonly message: ChatMessage;
}

export interface UnpostedMessage {
  readonly id: string;
  readonly text: string;
  readonly attachment: { readonly name: string; readonly key: string } | null;
  readonly first: boolean;
  readonly conversation: ConversationRef;
}

export interface UnansweredConversation {
  readonly conversation: ConversationRef;
  readonly messages: readonly { readonly text: string; readonly createdAt: Date }[];
}

export interface ChatHistory {
  readonly status: ConversationStatus;
  readonly messages: readonly ChatMessage[];
  readonly hasMore: boolean;
}

export interface ChatRepository {
  findSent(membershipId: string, clientId: string): Promise<ChatMessage | null>;
  appendFromMember(input: {
    membershipId: string; clientId: string; text: string; at: Date;
    attachment?: { name: string; bytes: number; key: string };
  }): Promise<AppendedFromMember>;
  attachmentOf(membershipId: string, messageId: string): Promise<{ name: string; key: string } | null>;
  appendFromSupport(input: { threadId: number; telegramMessageId: number; text: string; at: Date }): Promise<AppendedFromSupport | null>;
  history(membershipId: string, before: Date | null, limit: number): Promise<ChatHistory>;
  markRead(membershipId: string, at: Date): Promise<void>;
  close(threadId: number): Promise<ConversationRef | null>;
  unposted(limit: number): Promise<UnpostedMessage[]>;
  setThread(conversationId: string, threadId: number | null): Promise<void>;
  markPosted(messageId: string, telegramMessageId: number, at: Date): Promise<void>;
  failStale(olderThan: Date, at: Date): Promise<void>;
  unanswered(waitingSince: Date): Promise<UnansweredConversation[]>;
  markEmailed(conversationId: string, at: Date): Promise<void>;
}

export interface SupportGroup {
  readonly available: boolean;
  openTopic(title: string): Promise<number>;
  post(threadId: number, text: string): Promise<number>;
  postDocument(threadId: number, name: string, bytes: Uint8Array, caption: string): Promise<number>;
}

export interface SupportFiles {
  store(bytes: Buffer): Promise<string>;
  read(key: string): Promise<Uint8Array>;
  discard(key: string): Promise<void>;
}

export interface MemberLine {
  deliver(userId: string, event: SupportEvent): number;
}

export interface SupportNotices {
  replied(membershipId: string): Promise<void>;
  read(membershipId: string): Promise<void>;
}

export interface UnansweredMailbox {
  notifyUnanswered(waiting: UnansweredConversation): Promise<void>;
}

export interface ChatDependencies {
  readonly chat: ChatRepository;
  readonly group: SupportGroup;
  readonly files: SupportFiles;
  readonly line: MemberLine;
  readonly notices: SupportNotices;
  readonly mailbox: UnansweredMailbox;
  readonly clock: Clock;
  readonly telegram?: { relay(membershipId: string, text: string): Promise<void> };
}
