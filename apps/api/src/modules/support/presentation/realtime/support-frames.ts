import type { ActorContext } from "#shared/application/index.js";
import type { SessionPrincipal } from "#modules/identity/index.js";
import type { SupportEvent } from "#modules/support/domain/chat.js";
import type { SupportChat } from "#modules/support/application/chat-use-cases.js";

export interface SupportConnection {
  readonly principal: SessionPrincipal;
  send(event: SupportEvent): void;
}

export interface SupportFrameDependencies {
  readonly chat: SupportChat;
  readonly resolveActor: (principal: SessionPrincipal) => Promise<ActorContext>;
  readonly connections: () => readonly SupportConnection[];
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;

export function createSupportFrames(d: SupportFrameDependencies) {
  const tellOthers = (origin: SupportConnection, event: SupportEvent) => {
    for (const connection of d.connections()) {
      if (connection !== origin && connection.principal.id === origin.principal.id) connection.send(event);
    }
  };

  const send = async (connection: SupportConnection, frame: Record<string, unknown>) => {
    const id = typeof frame.id === "string" ? frame.id : "";
    let actor: ActorContext;
    try {
      actor = await d.resolveActor(connection.principal);
    } catch {
      connection.send({ kind: "support.refused", id, reason: "forbidden" });
      return;
    }
    let result: Awaited<ReturnType<SupportChat["send"]>>;
    try {
      result = await d.chat.send(actor, { id: frame.id, text: frame.text });
    } catch (error) {
      connection.send({ kind: "support.refused", id, reason: "unavailable" });
      throw error;
    }
    if (result.kind === "refused") {
      connection.send({ kind: "support.refused", id, reason: result.reason });
      return;
    }
    connection.send({ kind: "support.sent", id, message: result.message });
    if (result.duplicate) return;
    tellOthers(connection, { kind: "support.message", message: result.message });
    if (result.reopened) tellOthers(connection, { kind: "support.status", status: "OPEN" });
  };

  const read = async (connection: SupportConnection) => {
    const actor = await d.resolveActor(connection.principal);
    await d.chat.read(actor);
  };

  return {
    receive(connection: SupportConnection, raw: unknown): void {
      const frame = asRecord(raw);
      if (!frame) return;
      const work = frame.kind === "support.send" ? send(connection, frame)
        : frame.kind === "support.read" ? read(connection)
        : null;
      work?.catch((error: unknown) => {
        console.error("Support frame failed:", error instanceof Error ? error.message : error);
      });
    },
  };
}

export type SupportFrames = ReturnType<typeof createSupportFrames>;
