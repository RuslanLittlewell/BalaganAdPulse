import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { AddressInfo } from "node:net";
import request from "supertest";
import WebSocket from "ws";
import { createApp } from "../../src/composition/app.js";
import { createContainer } from "../../src/composition/create-container.js";
import { prisma } from "../../src/shared/infrastructure/prisma.js";
import {
  createOperatorUpdates, createSupportChat, createSupportFrames, createSupportRouter, createSupportUseCases,
  type SupportConnection, type SupportEvent,
} from "../../src/modules/support/index.js";
import { PrismaFeedbackSenders } from "../../src/modules/support/infrastructure/prisma-feedback-senders.js";
import { PrismaSupportChat } from "../../src/modules/support/infrastructure/prisma-support-chat.js";
import { SupportMailer } from "../../src/modules/support/infrastructure/support-mailer.js";
import type { SupportUpdate } from "../../src/modules/support/infrastructure/support-telegram.js";
import { createConnectionRegistry } from "../../src/modules/realtime/index.js";
import { attachRealtime, REALTIME_PATH } from "../../src/modules/realtime/infrastructure/websocket-transport.js";
import type { SessionPrincipal } from "../../src/modules/identity/index.js";
import type { MailMessage } from "../../src/shared/infrastructure/mail.js";
import { resetDb } from "../helpers/db.js";
import { signInAs, signInAsPlatformAdmin } from "../helpers/auth.js";

const GROUP = -1006001428866;
const MINUTE = 60_000;

let now = new Date("2026-12-04T10:00:00.000Z");
const advance = (ms: number) => { now = new Date(now.getTime() + ms); };
const clock = { now: () => now };

const topics: string[] = [];
const posts: Array<{ thread: number; text: string }> = [];
let failPosts = false;
let nextThread = 100;
let nextMessage = 1000;
const documents: Array<{ thread: number; name: string; bytes: Uint8Array; caption: string }> = [];
const stored = new Map<string, Uint8Array>();
const files = {
  store: async (bytes: Buffer) => { const key = `support/${stored.size + 1}-${Math.random()}`; stored.set(key, new Uint8Array(bytes)); return key; },
  read: async (key: string) => { const found = stored.get(key); if (!found) throw new Error("missing file"); return found; },
  discard: async (key: string) => { stored.delete(key); },
};
const group = {
  available: true,
  postDocument: async (thread: number, name: string, bytes: Uint8Array, caption: string) => {
    if (failPosts) throw new Error("Telegram is down");
    documents.push({ thread, name, bytes, caption });
    return nextMessage++;
  },
  openTopic: async (title: string) => { topics.push(title); return nextThread++; },
  post: async (thread: number, text: string) => {
    if (failPosts) throw new Error("Telegram is down");
    posts.push({ thread, text });
    return nextMessage++;
  },
};

const emails: MailMessage[] = [];
const mailer = new SupportMailer({ send: async (message) => { emails.push(message); } }, "help@example.com");
const notices = { replied: vi.fn(async () => undefined), read: vi.fn(async () => undefined) };
const connections = createConnectionRegistry();
const telegramRelay = vi.fn(async (_membershipId: string, _text: string) => undefined);

const chat = createSupportChat({
  chat: new PrismaSupportChat(prisma),
  group,
  files,
  line: {
    deliver(userId: string, event: SupportEvent) {
      const own = connections.list().filter((connection) => connection.principal.id === userId);
      for (const connection of own) connection.send(event);
      return own.length;
    },
  },
  notices,
  mailbox: mailer,
  clock,
  telegram: { relay: telegramRelay },
});
const frames = createSupportFrames({
  chat,
  resolveActor: async (principal) => {
    const membership = await prisma.membership.findFirstOrThrow({ where: { userId: principal.id } });
    return { userId: principal.id, membershipId: membership.id, orgId: membership.orgId, role: membership.role };
  },
  connections: () => connections.list() as readonly SupportConnection[],
});
const operators = createOperatorUpdates(chat, GROUP);

const principals = new Map<string, SessionPrincipal>();
let server: Server;
let port: number;
const sockets: WebSocket[] = [];

async function start() {
  server = createServer();
  attachRealtime({
    server,
    registry: connections,
    authenticate: async (token) => {
      const principal = principals.get(token);
      if (!principal) throw new Error("unknown token");
      return principal;
    },
    receive: (connection, frame) => frames.receive(connection as SupportConnection, frame),
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  port = (server.address() as AddressInfo).port;
}

async function person(name: string) {
  const signed = await signInAs(name);
  const principal: SessionPrincipal = { id: signed.user.id, name: signed.user.name, email: signed.user.email };
  principals.set(signed.user.id, principal);
  return { ...signed, token: signed.user.id };
}

async function open(token: string) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${REALTIME_PATH}`, { headers: { cookie: `adpulse_access=${token}` } });
  sockets.push(socket);
  const received: Array<Record<string, unknown>> = [];
  socket.on("message", (data) => { received.push(JSON.parse(String(data))); });
  await vi.waitFor(() => { expect(received.some((frame) => frame.kind === "ready")).toBe(true); });
  return {
    received,
    send: (frame: unknown) => socket.send(JSON.stringify(frame)),
    of: (kind: string) => received.filter((frame) => frame.kind === kind),
    async answer(kind: string, count = 1) {
      await vi.waitFor(() => { expect(received.filter((frame) => frame.kind === kind).length).toBeGreaterThanOrEqual(count); });
      return received.filter((frame) => frame.kind === kind);
    },
  };
}

const reply = (thread: number, text: string, extra: Partial<NonNullable<SupportUpdate["message"]>> = {}): SupportUpdate => ({
  id: nextMessage,
  message: { chatId: GROUP, threadId: thread, messageId: nextMessage++, fromBot: false, text, ...extra },
});

beforeEach(async () => {
  await resetDb();
  now = new Date("2026-12-04T10:00:00.000Z");
  topics.length = 0; posts.length = 0; emails.length = 0; documents.length = 0; stored.clear();
  failPosts = false; nextThread = 100; nextMessage = 1000;
  notices.replied.mockClear(); notices.read.mockClear(); telegramRelay.mockReset(); telegramRelay.mockResolvedValue(undefined);
  principals.clear();
  await start();
});

afterEach(async () => {
  for (const socket of sockets) socket.terminate();
  sockets.length = 0;
  connections.clear();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

afterAll(async () => { await prisma.$disconnect(); });

const flushed = () => vi.waitFor(async () => {
  expect(await prisma.supportMessage.count({ where: { author: "MEMBER", postedAt: null } })).toBe(0);
});

describe("sending over the realtime connection", () => {
  it("stores the first message, opens a topic and posts it", async () => {
    const member = await person("Анна");
    const window = await open(member.token);

    window.send({ kind: "support.send", id: "c1", text: "  Не грузятся лиды  " });

    const [sent] = await window.answer("support.sent");
    expect(sent).toMatchObject({ id: "c1", message: { author: "MEMBER", text: "Не грузятся лиды", readAt: null } });
    await flushed();
    expect(topics).toHaveLength(1);
    expect(topics[0]).toContain("Анна");
    expect(posts).toHaveLength(1);
    expect(posts[0]?.text).toContain(member.user.email!);
    expect(posts[0]?.text).toContain("Не грузятся лиды");
    expect(await prisma.supportConversation.count()).toBe(1);
  });

  it("posts a later message into the same topic", async () => {
    const member = await person("Анна");
    const window = await open(member.token);
    window.send({ kind: "support.send", id: "c1", text: "Первое" });
    await window.answer("support.sent");
    await flushed();

    window.send({ kind: "support.send", id: "c2", text: "Второе" });
    await window.answer("support.sent", 2);
    await flushed();

    expect(topics).toHaveLength(1);
    expect(posts.map((post) => post.thread)).toEqual([100, 100]);
    expect(posts[1]?.text).toBe("Второе");
  });

  it("stores one message when the same id arrives twice", async () => {
    const member = await person("Анна");
    const window = await open(member.token);

    window.send({ kind: "support.send", id: "c1", text: "Привет" });
    window.send({ kind: "support.send", id: "c1", text: "Привет" });

    const answers = await window.answer("support.sent", 2);
    expect(answers[0]?.message).toEqual(answers[1]?.message);
    expect(await prisma.supportMessage.count()).toBe(1);
  });

  it("refuses an empty or too long text", async () => {
    const member = await person("Анна");
    const window = await open(member.token);

    window.send({ kind: "support.send", id: "a", text: "   " });
    window.send({ kind: "support.send", id: "b", text: "x".repeat(2001) });
    window.send({ kind: "support.send", id: "c", text: 5 });

    const refused = await window.answer("support.refused", 3);
    expect(refused.map((frame) => frame.reason)).toEqual(["invalid", "invalid", "invalid"]);
    expect(await prisma.supportMessage.count()).toBe(0);
  });

  it("ignores a conversation id taken from the frame", async () => {
    const victim = await person("Жертва");
    const attacker = await person("Злоумышленник");
    const first = await open(victim.token);
    first.send({ kind: "support.send", id: "v", text: "Моё" });
    await first.answer("support.sent");
    const conversation = await prisma.supportConversation.findFirstOrThrow();

    const second = await open(attacker.token);
    second.send({ kind: "support.send", id: "x", text: "Чужое", conversationId: conversation.id, membershipId: victim.membership!.id });
    await second.answer("support.sent");

    expect(await prisma.supportConversation.count()).toBe(2);
    expect(await prisma.supportMessage.count({ where: { conversationId: conversation.id } })).toBe(1);
  });

  it("limits a member to twenty messages in ten minutes across connections", async () => {
    const member = await person("Анна");
    const tab = await open(member.token);
    const other = await open(member.token);

    for (let index = 0; index < 12; index += 1) tab.send({ kind: "support.send", id: `a${index}`, text: `a${index}` });
    await tab.answer("support.sent", 12);
    for (let index = 0; index < 8; index += 1) other.send({ kind: "support.send", id: `b${index}`, text: `b${index}` });
    await other.answer("support.sent", 8);
    other.send({ kind: "support.send", id: "late", text: "21" });

    const [refused] = await other.answer("support.refused");
    expect(refused).toMatchObject({ id: "late", reason: "rate_limited" });
    expect(await prisma.supportMessage.count()).toBe(20);
    advance(11 * MINUTE);
    other.send({ kind: "support.send", id: "again", text: "ok" });
    await other.answer("support.sent", 9);
  });

  it("shows a sent message in the member's other window only", async () => {
    const member = await person("Анна");
    const stranger = await person("Борис");
    const tab = await open(member.token);
    const mirror = await open(member.token);
    const unrelated = await open(stranger.token);

    tab.send({ kind: "support.send", id: "c1", text: "Привет" });

    const [shown] = await mirror.answer("support.message");
    expect(shown).toMatchObject({ message: { author: "MEMBER", text: "Привет" } });
    await tab.answer("support.sent");
    expect(tab.of("support.message")).toHaveLength(0);
    expect(unrelated.of("support.message")).toHaveLength(0);
  });

  it("refuses the platform administrator", async () => {
    const admin = await signInAsPlatformAdmin();
    principals.set(admin.user.id, { id: admin.user.id, name: admin.user.name, email: admin.user.email });
    const window = await open(admin.user.id);

    window.send({ kind: "support.send", id: "c1", text: "Привет" });

    expect((await window.answer("support.refused"))[0]).toMatchObject({ reason: "forbidden" });
    expect(await prisma.supportMessage.count()).toBe(0);
  });

  it("survives malformed frames", async () => {
    const member = await person("Анна");
    const window = await open(member.token);

    window.send("text");
    window.send([1, 2]);
    window.send({ kind: "nonsense" });
    window.send({ kind: "support.send", id: "c1", text: "жив" });

    expect((await window.answer("support.sent"))[0]).toMatchObject({ id: "c1" });
  });
});

describe("operator replies", () => {
  async function conversationOf(name: string) {
    const member = await person(name);
    const window = await open(member.token);
    window.send({ kind: "support.send", id: "c1", text: "Вопрос" });
    await window.answer("support.sent");
    await flushed();
    return { member, window };
  }

  it("reach the member's windows and nobody else", async () => {
    const { member, window } = await conversationOf("Анна");
    const mirror = await open(member.token);
    const stranger = await open((await person("Борис")).token);

    await operators(reply(100, "Проверяем"));

    expect((await window.answer("support.message"))[0]).toMatchObject({ message: { author: "SUPPORT", text: "Проверяем" } });
    expect((await mirror.answer("support.message"))[0]).toMatchObject({ message: { author: "SUPPORT" } });
    expect(stranger.of("support.message")).toHaveLength(0);
    expect(notices.replied).toHaveBeenCalledWith(member.membership!.id);
  });

  it("are relayed to the member's Telegram chat, and a failing relay does not lose them", async () => {
    const { member, window } = await conversationOf("Анна");

    await operators(reply(100, "Проверяем"));
    telegramRelay.mockRejectedValueOnce(new Error("Telegram is down"));
    await operators(reply(100, "Ещё раз"));

    expect(telegramRelay).toHaveBeenNthCalledWith(1, member.membership!.id, "Проверяем");
    await window.answer("support.message");
    await vi.waitFor(() => expect(window.of("support.message")).toHaveLength(2));
  });

  it("raise a notification even when the member has no open session", async () => {
    const { member, window } = await conversationOf("Анна");
    sockets.forEach((socket) => socket.terminate());
    await vi.waitFor(() => { expect(connections.size()).toBe(0); });

    await operators(reply(100, "Первый"));
    await operators(reply(100, "Второй"));

    expect(notices.replied).toHaveBeenCalledTimes(2);
    expect(notices.replied).toHaveBeenCalledWith(member.membership!.id);
    expect(await prisma.supportMessage.count({ where: { author: "SUPPORT" } })).toBe(2);
    void window;
  });

  it("are ignored from another chat, outside a topic, from a bot or in an unknown topic", async () => {
    await conversationOf("Анна");

    await operators(reply(100, "чужой чат", { chatId: -5 }));
    await operators(reply(100, "без топика", { threadId: null }));
    await operators(reply(100, "бот", { fromBot: true }));
    await operators(reply(999, "неизвестный топик"));
    await operators(reply(100, "", { text: null }));
    await operators(reply(100, "/help"));

    expect(await prisma.supportMessage.count({ where: { author: "SUPPORT" } })).toBe(0);
  });

  it("are stored once when Telegram repeats an update", async () => {
    await conversationOf("Анна");
    const update = reply(100, "Один раз");

    await operators(update);
    await operators(update);

    expect(await prisma.supportMessage.count({ where: { author: "SUPPORT" } })).toBe(1);
  });

  it("name no operator", async () => {
    const { window } = await conversationOf("Анна");

    await operators(reply(100, "Привет"));

    const [message] = await window.answer("support.message");
    expect(Object.keys((message as { message: object }).message).sort()).toEqual(["attachment", "author", "createdAt", "id", "readAt", "text"]);
  });
});

describe("closing and reopening", () => {
  it("closes on /close and reopens on the next member message", async () => {
    const member = await person("Анна");
    const window = await open(member.token);
    window.send({ kind: "support.send", id: "c1", text: "Вопрос" });
    await window.answer("support.sent");
    await flushed();

    await operators(reply(100, "/close"));
    expect((await window.answer("support.status"))[0]).toMatchObject({ status: "CLOSED" });
    expect((await prisma.supportConversation.findFirstOrThrow()).status).toBe("CLOSED");
    await vi.waitFor(() => { expect(posts.some((post) => post.text.includes("закрыт"))).toBe(true); });

    const mirror = await open(member.token);
    window.send({ kind: "support.send", id: "c2", text: "Ещё вопрос" });
    await window.answer("support.sent", 2);
    await flushed();

    expect((await prisma.supportConversation.findFirstOrThrow()).status).toBe("OPEN");
    expect((await mirror.answer("support.status"))[0]).toMatchObject({ status: "OPEN" });
    expect(topics).toHaveLength(1);
    expect(posts.some((post) => post.text.includes("снова открыт"))).toBe(true);
    expect(posts.at(-1)?.text).toBe("Ещё вопрос");
  });
});

describe("a group that is down", () => {
  it("keeps the message and posts it after the group recovers", async () => {
    const member = await person("Анна");
    const window = await open(member.token);
    failPosts = true;

    window.send({ kind: "support.send", id: "c1", text: "Вопрос" });
    await window.answer("support.sent");
    await chat.flush();

    expect(await prisma.supportMessage.count({ where: { postedAt: null } })).toBe(1);
    failPosts = false;
    await chat.flush();
    expect(posts.map((post) => post.text.includes("Вопрос"))).toEqual([true]);
    expect(await prisma.supportMessage.count({ where: { postedAt: null } })).toBe(0);
  });

  it("gives up on a message that is a day old", async () => {
    const member = await person("Анна");
    const window = await open(member.token);
    failPosts = true;
    window.send({ kind: "support.send", id: "c1", text: "Вопрос" });
    await window.answer("support.sent");
    await chat.flush();

    advance(25 * 60 * MINUTE);
    failPosts = false;
    await chat.flush();

    expect(posts).toHaveLength(0);
    expect((await prisma.supportMessage.findFirstOrThrow()).postFailedAt).not.toBeNull();
  });
});

describe("a message nobody answers", () => {
  async function wait() {
    const member = await person("Анна");
    const window = await open(member.token);
    window.send({ kind: "support.send", id: "c1", text: "Есть кто?" });
    await window.answer("support.sent");
    await flushed();
    return { member, window };
  }

  it("is mailed to support once after fifteen minutes", async () => {
    await wait();

    advance(14 * MINUTE);
    await chat.checkUnanswered();
    expect(emails).toHaveLength(0);

    advance(2 * MINUTE);
    await chat.checkUnanswered();
    await chat.checkUnanswered();

    expect(emails).toHaveLength(1);
    expect(emails[0]?.to).toBe("help@example.com");
    expect(emails[0]?.text).toContain("Есть кто?");
  });

  it("does not restart the wait when the member writes again", async () => {
    const { window } = await wait();
    advance(10 * MINUTE);
    window.send({ kind: "support.send", id: "c2", text: "Ау" });
    await window.answer("support.sent", 2);

    advance(6 * MINUTE);
    await chat.checkUnanswered();
    await chat.checkUnanswered();

    expect(emails).toHaveLength(1);
    expect(emails[0]?.text).toContain("Ау");
  });

  it("is not mailed after a reply or a close", async () => {
    await wait();
    await operators(reply(100, "Тут"));

    advance(20 * MINUTE);
    await chat.checkUnanswered();
    expect(emails).toHaveLength(0);

    const second = await person("Борис");
    const window = await open(second.token);
    window.send({ kind: "support.send", id: "d1", text: "Вопрос" });
    await window.answer("support.sent");
    await flushed();
    await operators(reply(101, "/close"));
    advance(20 * MINUTE);
    await chat.checkUnanswered();
    expect(emails).toHaveLength(0);
  });

  it("is mailed again after a reply and a new silence", async () => {
    const { window } = await wait();
    await operators(reply(100, "Тут"));
    advance(MINUTE);
    window.send({ kind: "support.send", id: "c2", text: "Спасибо, а ещё" });
    await window.answer("support.sent", 2);

    advance(16 * MINUTE);
    await chat.checkUnanswered();

    expect(emails).toHaveLength(1);
    expect(emails[0]?.text).toContain("Спасибо, а ещё");
    expect(emails[0]?.text).not.toContain("Есть кто?");
  });
});

describe("reading", () => {
  it("marks replies and the notification read on support.read", async () => {
    const member = await person("Анна");
    const window = await open(member.token);
    window.send({ kind: "support.send", id: "c1", text: "Вопрос" });
    await window.answer("support.sent");
    await flushed();
    await operators(reply(100, "Ответ"));
    await window.answer("support.message");

    window.send({ kind: "support.read" });

    await vi.waitFor(() => { expect(notices.read).toHaveBeenCalledWith(member.membership!.id); });
    expect((await prisma.supportMessage.findFirstOrThrow({ where: { author: "SUPPORT" } })).readAt).not.toBeNull();
  });
});

describe("the history route", () => {
  const app = createApp({
    container: {
      ...createContainer(),
      supportRouter: createSupportRouter(createSupportUseCases({
        chatAvailable: chat.available,
        senders: new PrismaFeedbackSenders(prisma),
        mailbox: mailer,
        clock,
      }), chat),
    },
  });

  it("returns the latest hundred and a way to load earlier ones", async () => {
    const member = await signInAs("Анна");
    const conversation = await prisma.supportConversation.create({ data: { membershipId: member.membership!.id } });
    await prisma.supportMessage.createMany({
      data: Array.from({ length: 150 }, (_, index) => ({
        conversationId: conversation.id,
        author: index % 2 === 0 ? "MEMBER" as const : "SUPPORT" as const,
        text: `m${index}`,
        createdAt: new Date(Date.UTC(2026, 11, 1, 0, 0, index)),
      })),
    });

    const first = await request(app).get("/api/support/chat").set(member.auth);

    expect(first.status).toBe(200);
    expect(first.body.messages).toHaveLength(100);
    expect(first.body.messages[0].text).toBe("m50");
    expect(first.body.messages[99].text).toBe("m149");
    expect(first.body.hasMore).toBe(true);
    expect(first.body.status).toBe("OPEN");

    const older = await request(app).get("/api/support/chat").query({ before: first.body.messages[0].createdAt }).set(member.auth);
    expect(older.body.messages).toHaveLength(50);
    expect(older.body.messages[0].text).toBe("m0");
    expect(older.body.hasMore).toBe(false);
  });

  it("holds only the member's own conversation and is empty before the first message", async () => {
    const mine = await signInAs("Анна");
    const theirs = await signInAs("Борис");
    const conversation = await prisma.supportConversation.create({ data: { membershipId: theirs.membership!.id } });
    await prisma.supportMessage.create({ data: { conversationId: conversation.id, author: "MEMBER", text: "чужое" } });

    const res = await request(app).get("/api/support/chat").set(mine.auth);

    expect(res.body).toEqual({ status: "OPEN", messages: [], hasMore: false });
  });

  it("answers 403 to the platform administrator and 401 without a session", async () => {
    const admin = await signInAsPlatformAdmin();

    expect((await request(app).get("/api/support/chat").set(admin.auth)).status).toBe(403);
    expect((await request(app).get("/api/support/chat")).status).toBe(401);
  });

  it("reports the chat in the contacts", async () => {
    const member = await signInAs("Анна");

    expect((await request(app).get("/api/support/contacts").set(member.auth)).body.chat).toBe(true);
  });

  it("answers 503 and refuses frames when the group is not configured", async () => {
    const unavailable = createSupportChat({
      chat: new PrismaSupportChat(prisma),
      group: { ...group, available: false },
      files,
      line: { deliver: () => 0 },
      notices,
      mailbox: mailer,
      clock,
    });
    const closed = createApp({
      container: {
        ...createContainer(),
        supportRouter: createSupportRouter(createSupportUseCases({
          chatAvailable: unavailable.available,
          senders: new PrismaFeedbackSenders(prisma),
          mailbox: mailer,
          clock,
        }), unavailable),
      },
    });
    const member = await signInAs("Анна");

    expect((await request(closed).get("/api/support/chat").set(member.auth)).status).toBe(503);
    expect((await request(closed).get("/api/support/contacts").set(member.auth)).body.chat).toBe(false);
    const result = await unavailable.send(member.actor as never, { id: "c1", text: "Привет" });
    expect(result).toEqual({ kind: "refused", reason: "unavailable" });
  });
});

describe("attachments", () => {
  const app = createApp({
    container: {
      ...createContainer(),
      supportRouter: createSupportRouter(createSupportUseCases({
        chatAvailable: chat.available,
        senders: new PrismaFeedbackSenders(prisma),
        mailbox: mailer,
        clock,
      }), chat),
    },
  });
  const upload = (auth: { Authorization: string }, id: string, bytes: Buffer, fields: Record<string, string> = {}, name = "ошибка.png") => {
    const call = request(app).post("/api/support/chat/attachments").set(auth).field("id", id);
    for (const [field, value] of Object.entries(fields)) call.field(field, value);
    return call.attach("file", bytes, name);
  };

  it("stores a file with its text and posts it to the topic as a document", async () => {
    const member = await signInAs("Анна");
    const bytes = Buffer.alloc(1024 * 1024, 7);

    const res = await upload(member.auth, "f1", bytes, { text: "  Скрин ошибки  " });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ author: "MEMBER", text: "Скрин ошибки", attachment: { name: "ошибка.png", bytes: 1024 * 1024 } });
    await flushed();
    expect(topics).toHaveLength(1);
    expect(documents).toHaveLength(1);
    expect(documents[0]).toMatchObject({ thread: 100, name: "ошибка.png" });
    expect(documents[0]?.bytes.length).toBe(1024 * 1024);
    expect(documents[0]?.caption).toContain("Скрин ошибки");
    expect(documents[0]?.caption).toContain(member.user.email!);
  });

  it("accepts a file with no text", async () => {
    const member = await signInAs("Анна");

    const res = await upload(member.auth, "f1", Buffer.from("data"), {}, "notes.txt");

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ text: "", attachment: { name: "notes.txt", bytes: 4 } });
  });

  it("refuses a file over 3 MB, an empty file and a long text, and stores nothing", async () => {
    const member = await signInAs("Анна");

    expect((await upload(member.auth, "big", Buffer.alloc(3 * 1024 * 1024 + 1))).status).toBe(400);
    expect((await upload(member.auth, "empty", Buffer.alloc(0))).status).toBe(400);
    expect((await upload(member.auth, "long", Buffer.from("x"), { text: "y".repeat(2001) })).status).toBe(400);
    expect((await request(app).post("/api/support/chat/attachments").set(member.auth).field("id", "none")).status).toBe(400);
    expect((await upload(member.auth, "ok", Buffer.alloc(3 * 1024 * 1024))).status).toBe(201);

    expect(await prisma.supportMessage.count()).toBe(1);
    expect(stored.size).toBe(1);
  });

  it("stores one message and one file when the id repeats", async () => {
    const member = await signInAs("Анна");

    const first = await upload(member.auth, "f1", Buffer.from("one"));
    const again = await upload(member.auth, "f1", Buffer.from("one"));

    expect(again.status).toBe(200);
    expect(again.body.id).toBe(first.body.id);
    expect(await prisma.supportMessage.count()).toBe(1);
    expect(stored.size).toBe(1);
  });

  it("counts against the same rate limit as text messages", async () => {
    const member = await signInAs("Анна");
    for (let index = 0; index < 20; index += 1) {
      expect((await upload(member.auth, `f${index}`, Buffer.from("x"))).status).toBe(201);
    }

    const res = await upload(member.auth, "late", Buffer.from("x"));

    expect(res.status).toBe(429);
    expect(await prisma.supportMessage.count()).toBe(20);
  });

  it("reaches the member's open connections", async () => {
    const member = await signInAs("Анна");
    principals.set(member.user.id, { id: member.user.id, name: member.user.name, email: member.user.email });
    const window = await open(member.user.id);

    await upload(member.auth, "f1", Buffer.from("data"), { text: "Файл" });

    expect((await window.answer("support.message"))[0]).toMatchObject({ message: { text: "Файл", attachment: { bytes: 4 } } });
  });

  it("is downloaded by its author as an attachment and by nobody else", async () => {
    const member = await signInAs("Анна");
    const other = await signInAs("Борис");
    const sentFile = await upload(member.auth, "f1", Buffer.from("secret bytes"), {}, "<b>отчёт</b>.html");

    const own = await request(app).get(`/api/support/chat/attachments/${sentFile.body.id}`).set(member.auth).buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => done(null, Buffer.concat(chunks)));
    });

    expect(own.status).toBe(200);
    expect(own.headers["content-type"]).toBe("application/octet-stream");
    expect(own.headers["content-disposition"]).toMatch(/^attachment;/);
    expect(own.headers["x-content-type-options"]).toBe("nosniff");
    expect(String(own.body)).toBe("secret bytes");
    expect((await request(app).get(`/api/support/chat/attachments/${sentFile.body.id}`).set(other.auth)).status).toBe(404);
    expect((await request(app).get("/api/support/chat/attachments/nope").set(member.auth)).status).toBe(404);
  });

  it("lists the attachment in the history", async () => {
    const member = await signInAs("Анна");
    await upload(member.auth, "f1", Buffer.from("data"), { text: "Файл" }, "a.txt");

    const res = await request(app).get("/api/support/chat").set(member.auth);

    expect(res.body.messages[0]).toMatchObject({ text: "Файл", attachment: { name: "a.txt", bytes: 4 } });
  });

  it("is posted after earlier text messages, in order", async () => {
    const member = await signInAs("Анна");
    principals.set(member.user.id, { id: member.user.id, name: member.user.name, email: member.user.email });
    const window = await open(member.user.id);
    failPosts = true;
    window.send({ kind: "support.send", id: "t1", text: "Сначала текст" });
    await window.answer("support.sent");
    advance(1000);
    await upload(member.auth, "f1", Buffer.from("data"), { text: "Потом файл" });
    await chat.flush();
    failPosts = false;

    await chat.flush();

    expect(posts.map((post) => post.text.includes("Сначала текст"))).toEqual([true]);
    expect(documents).toHaveLength(1);
  });

  it("is named in the unanswered-message email", async () => {
    const member = await signInAs("Анна");
    await upload(member.auth, "f1", Buffer.from("data"), {}, "scan.pdf");
    await flushed();

    advance(16 * MINUTE);
    await chat.checkUnanswered();

    expect(emails).toHaveLength(1);
    expect(emails[0]?.text).toContain("scan.pdf");
  });

  it("is refused when the chat is not configured", async () => {
    const unavailable = createSupportChat({
      chat: new PrismaSupportChat(prisma), group: { ...group, available: false }, files, line: { deliver: () => 0 }, notices, mailbox: mailer, clock,
    });
    const closed = createApp({
      container: {
        ...createContainer(),
        supportRouter: createSupportRouter(createSupportUseCases({
          chatAvailable: unavailable.available, senders: new PrismaFeedbackSenders(prisma), mailbox: mailer, clock,
        }), unavailable),
      },
    });
    const member = await signInAs("Анна");

    const res = await request(closed).post("/api/support/chat/attachments").set(member.auth).field("id", "f1").attach("file", Buffer.from("x"), "a.txt");

    expect(res.status).toBe(503);
  });
});
