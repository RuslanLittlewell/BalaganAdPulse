import { useCallback, useEffect, useRef, useState } from "react";
import { openRealtimeChannel, type RealtimeChannel } from "@/shared/lib/realtime.js";
import { ApiError } from "@/shared/lib/index.js";
import { supportApi, type ChatMessage, type ChatStatus } from "../api.js";
import {
  dismissed, EMPTY_CHAT, loaded, loadedEarlier, markedRead, queued, received, refused, retrying, sent,
  statusChanged, unread, waiting, type ChatState, type RefusalReason,
} from "./chat-state.js";

export interface SupportChatHandle {
  readonly state: ChatState;
  readonly loading: boolean;
  readonly failed: boolean;
  readonly connected: boolean;
  readonly unread: number;
  send(text: string, file?: File | null): void;
  retry(clientId: string): void;
  dismiss(clientId: string): void;
  loadEarlier(): void;
  markRead(): void;
}

const newClientId = () => globalThis.crypto.randomUUID();

function refusalOf(error: unknown): RefusalReason {
  if (!(error instanceof ApiError)) return "unavailable";
  if (error.status === 429) return "rate_limited";
  if (error.status === 400) return "invalid";
  if (error.status === 403) return "forbidden";
  return "unavailable";
}

export function useSupportChat(enabled: boolean): SupportChatHandle {
  const [state, setState] = useState<ChatState>(EMPTY_CHAT);
  const [loading, setLoading] = useState(enabled);
  const [failed, setFailed] = useState(false);
  const [connected, setConnected] = useState(false);
  const channel = useRef<RealtimeChannel | null>(null);
  const latest = useRef(state);
  latest.current = state;

  const flush = useCallback(() => {
    for (const pending of waiting(latest.current)) {
      channel.current?.send({ kind: "support.send", id: pending.clientId, text: pending.text });
    }
  }, []);

  const load = useCallback(() => {
    supportApi.chat().then((history) => {
      setState((current) => loaded(current, history));
      setFailed(false);
    }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    setLoading(true);
    load();
    const opened = openRealtimeChannel({
      onReady: () => { setConnected(true); load(); flush(); },
      onMessage: (message) => {
        if (message.kind === "support.message") {
          setState((current) => received(current, message.message as ChatMessage));
        } else if (message.kind === "support.status") {
          setState((current) => statusChanged(current, message.status as ChatStatus));
        } else if (message.kind === "support.sent") {
          setState((current) => sent(current, String(message.id), message.message as ChatMessage));
        } else if (message.kind === "support.refused") {
          setState((current) => refused(current, String(message.id), message.reason as RefusalReason));
        }
      },
    });
    channel.current = opened;
    return () => { channel.current = null; setConnected(false); opened.close(); };
  }, [enabled, load, flush]);

  const upload = useCallback((clientId: string, text: string, file: File) => {
    supportApi.attach(clientId, text, file)
      .then((message) => setState((current) => sent(current, clientId, message)))
      .catch((error: unknown) => setState((current) => refused(current, clientId, refusalOf(error))));
  }, []);

  const send = useCallback((text: string, file: File | null = null) => {
    const clientId = newClientId();
    setState((current) => queued(current, clientId, text, file));
    if (file) upload(clientId, text, file);
    else channel.current?.send({ kind: "support.send", id: clientId, text });
  }, [upload]);

  const retry = useCallback((clientId: string) => {
    const pending = latest.current.pending.find((each) => each.clientId === clientId);
    if (!pending) return;
    setState((current) => retrying(current, clientId));
    if (pending.file) upload(clientId, pending.text, pending.file);
    else channel.current?.send({ kind: "support.send", id: clientId, text: pending.text });
  }, [upload]);

  const dismiss = useCallback((clientId: string) => { setState((current) => dismissed(current, clientId)); }, []);

  const loadEarlier = useCallback(() => {
    const oldest = latest.current.messages[0];
    if (!oldest) return;
    supportApi.chat(oldest.createdAt).then((history) => {
      setState((current) => loadedEarlier(current, history));
    }).catch(() => setFailed(true));
  }, []);

  const markRead = useCallback(() => {
    if (unread(latest.current) === 0) return;
    if (channel.current?.send({ kind: "support.read" })) {
      setState((current) => markedRead(current, new Date().toISOString()));
    }
  }, []);

  return { state, loading, failed, connected, unread: unread(state), send, retry, dismiss, loadEarlier, markRead };
}
