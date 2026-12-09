import { config } from "#shared/infrastructure/config.js";
import { prisma } from "#shared/infrastructure/prisma.js";
import {
  createChatWorker,
  createOperatorUpdates,
  createSupportChat,
  createSupportFrames,
  createSupportRouter,
  createSupportUseCases,
  type SupportConnection,
  type SupportEvent,
  type SupportNotices,
} from "#modules/support/index.js";
import { PrismaFeedbackSenders } from "#modules/support/infrastructure/prisma-feedback-senders.js";
import { S3SupportFiles } from "#modules/support/infrastructure/s3-support-files.js";
import { PrismaSupportChat } from "#modules/support/infrastructure/prisma-support-chat.js";
import { SupportMailer } from "#modules/support/infrastructure/support-mailer.js";
import { SupportTelegram, UNAVAILABLE_GROUP } from "#modules/support/infrastructure/support-telegram.js";
import { createUpdatePoller } from "#modules/telegram-bot/index.js";
import type { ActorResolutionPort } from "#modules/members/application/actor-resolution-port.js";
import type { Kernel } from "./kernel.js";

const IDLE = { start: () => undefined, stop: async () => undefined };

export interface SupportPoller {
  start(): void;
  stop(): Promise<void>;
}

export function wireSupport(
  { mail, clock, connections }: Kernel,
  { notices, actors, telegram: member }: {
    notices: SupportNotices;
    actors: ActorResolutionPort;
    telegram: { relay(membershipId: string, text: string): Promise<void> };
  },
) {
  const mailer = new SupportMailer(mail, config.supportEmail);
  const settings = config.supportChat;
  const telegram = settings ? new SupportTelegram(settings.botToken, settings.chatId) : null;
  const line = {
    deliver(userId: string, event: SupportEvent): number {
      const own = connections.list().filter((connection) => connection.principal.id === userId);
      for (const connection of own) connection.send(event);
      return own.length;
    },
  };
  const chat = createSupportChat({
    chat: new PrismaSupportChat(prisma),
    group: telegram ?? UNAVAILABLE_GROUP,
    files: new S3SupportFiles(),
    line,
    notices,
    mailbox: mailer,
    clock,
    telegram: member,
  });
  const support = createSupportUseCases({
    chatAvailable: chat.available,
    senders: new PrismaFeedbackSenders(prisma),
    mailbox: mailer,
    clock,
  });
  const frames = createSupportFrames({
    chat,
    resolveActor: (principal) => actors.resolveActor(principal),
    connections: () => connections.list() as readonly SupportConnection[],
  });
  const supportPoller: SupportPoller = telegram && settings
    ? createUpdatePoller({ api: telegram, handle: createOperatorUpdates(chat, settings.chatId) })
    : IDLE;
  return {
    supportChat: chat,
    supportRouter: createSupportRouter(support, chat),
    receiveFrame: frames.receive,
    supportPoller,
    supportWorker: telegram ? createChatWorker({ tick: chat.tick }) : IDLE,
  };
}

