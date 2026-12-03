import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { ACCESS_COOKIE } from "#modules/identity/index.js";
import type { SessionPrincipal } from "#modules/identity/index.js";
import { isForeignOrigin } from "#shared/application/index.js";
import type { Connection, ConnectionRegistry, RealtimeEvent } from "../application/connection-registry.js";

export const REALTIME_PATH = "/api/realtime";
export const MAX_MESSAGE_BYTES = 16 * 1024;

const GOING_AWAY = 1001;

export interface RealtimeTransportDependencies {
  readonly server: Server;
  readonly registry: ConnectionRegistry;
  readonly authenticate: (accessToken: string) => Promise<SessionPrincipal>;
  readonly greet?: (connection: Connection) => void;
  readonly receive?: (connection: Connection, frame: unknown) => void;
  readonly appOrigin?: string | null;
}

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export function attachRealtime(dependencies: RealtimeTransportDependencies) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  const refuse = (socket: Duplex, status = "401 Unauthorized") => {
    socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    socket.destroy();
  };

  const onUpgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    if (pathname !== REALTIME_PATH) {
      socket.destroy();
      return;
    }

    if (isForeignOrigin(request.headers.origin, request.headers.host, dependencies.appOrigin ?? null)) {
      refuse(socket, "403 Forbidden");
      return;
    }

    const accessToken = readCookie(request.headers.cookie, ACCESS_COOKIE);
    if (!accessToken) {
      refuse(socket);
      return;
    }

    dependencies
      .authenticate(accessToken)
      .then((principal) => {
        sockets.handleUpgrade(request, socket, head, (client) => {
          const connection: Connection = {
            principal,
            send: (event: RealtimeEvent) => {
              if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(event));
            },
          };
          const handle = dependencies.registry.add(connection);
          client.on("message", (data, isBinary) => {
            if (isBinary || !dependencies.receive) return;
            try {
              dependencies.receive(connection, JSON.parse(data.toString()));
            } catch {
            }
          });
          client.on("close", () => handle.remove());
          client.on("error", () => handle.remove());
          client.send(JSON.stringify({ kind: "ready" }));
          dependencies.greet?.(connection);
        });
      })
      .catch(() => { refuse(socket); });
  };

  dependencies.server.on("upgrade", onUpgrade);

  return {
    async close(): Promise<void> {
      dependencies.server.off("upgrade", onUpgrade);
      for (const client of sockets.clients) client.close(GOING_AWAY);
      dependencies.registry.clear();
      await new Promise<void>((resolve) => sockets.close(() => resolve()));
    },
  };
}

export type RealtimeTransport = ReturnType<typeof attachRealtime>;
