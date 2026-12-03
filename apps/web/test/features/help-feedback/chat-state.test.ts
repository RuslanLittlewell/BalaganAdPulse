import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/features/help-feedback/api.js";
import {
  dismissed, EMPTY_CHAT, loaded, loadedEarlier, markedRead, queued, received, refused, retrying, sent,
  statusChanged, unread, waiting,
} from "@/features/help-feedback/model/chat-state.js";

const message = (id: string, author: ChatMessage["author"], at: string, readAt: string | null = null): ChatMessage => ({
  id, author, text: id, createdAt: `2026-12-04T10:00:${at}.000Z`, readAt, attachment: null,
});

describe("the chat state", () => {
  it("holds the loaded history from the oldest to the newest", () => {
    const state = loaded(EMPTY_CHAT, { status: "CLOSED", hasMore: true, messages: [message("b", "SUPPORT", "02"), message("a", "MEMBER", "01")] });

    expect(state.messages.map((each) => each.id)).toEqual(["a", "b"]);
    expect(state).toMatchObject({ status: "CLOSED", hasMore: true });
  });

  it("puts earlier messages before the ones held without duplicating", () => {
    const state = loaded(EMPTY_CHAT, { status: "OPEN", hasMore: true, messages: [message("c", "MEMBER", "03")] });

    const next = loadedEarlier(state, { status: "OPEN", hasMore: false, messages: [message("a", "MEMBER", "01"), message("c", "MEMBER", "03")] });

    expect(next.messages.map((each) => each.id)).toEqual(["a", "c"]);
    expect(next.hasMore).toBe(false);
  });

  it("adds a received message once", () => {
    const first = received(EMPTY_CHAT, message("a", "SUPPORT", "01"));

    expect(received(first, message("a", "SUPPORT", "01")).messages).toHaveLength(1);
  });

  it("replaces a pending message with the stored one and reopens the conversation", () => {
    const closed = statusChanged(EMPTY_CHAT, "CLOSED");
    const pending = queued(closed, "c1", "Привет");

    expect(pending.status).toBe("OPEN");
    expect(waiting(pending)).toHaveLength(1);

    const done = sent(pending, "c1", message("a", "MEMBER", "01"));

    expect(done.pending).toEqual([]);
    expect(done.messages.map((each) => each.id)).toEqual(["a"]);
  });

  it("does not resend a pending file over the socket and shows its stored attachment", () => {
    const file = new File(["data"], "scan.pdf");
    const pending = queued(EMPTY_CHAT, "c1", "", file);

    expect(waiting(pending)).toEqual([]);
    expect(pending.pending[0]?.file).toBe(file);

    const stored = { ...message("a", "MEMBER", "01"), attachment: { name: "scan.pdf", bytes: 4 } };

    expect(sent(pending, "c1", stored).messages[0]?.attachment).toEqual({ name: "scan.pdf", bytes: 4 });
  });

  it("keeps a refused message until it is retried or dismissed", () => {
    const pending = refused(queued(EMPTY_CHAT, "c1", "Привет"), "c1", "rate_limited");

    expect(pending.pending[0]?.refusal).toBe("rate_limited");
    expect(waiting(pending)).toEqual([]);
    expect(waiting(retrying(pending, "c1"))).toHaveLength(1);
    expect(dismissed(pending, "c1").pending).toEqual([]);
  });

  it("counts unread replies and marks them read", () => {
    const state = loaded(EMPTY_CHAT, {
      status: "OPEN", hasMore: false,
      messages: [message("a", "MEMBER", "01"), message("b", "SUPPORT", "02"), message("c", "SUPPORT", "03", "2026-12-04T10:00:04.000Z")],
    });

    expect(unread(state)).toBe(1);
    expect(unread(markedRead(state, "2026-12-04T10:05:00.000Z"))).toBe(0);
  });
});
