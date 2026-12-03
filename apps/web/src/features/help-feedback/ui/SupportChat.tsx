import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { Paperclip, SendHorizontal, X } from "lucide-react";
import { documentSize } from "@/entities/task/index.js";
import { t } from "@/shared/config/index.js";
import { cn } from "@/shared/lib/utils.js";
import { Button, useAlerts } from "@/shared/ui/index.js";
import { MAX_CHAT_FILE_BYTES, supportApi, type ChatMessage } from "../api.js";
import type { PendingMessage, RefusalReason } from "../model/chat-state.js";
import { useSupportChat } from "../model/useSupportChat.js";

export const MAX_CHAT_TEXT = 2000;

const FIELD_MAX_HEIGHT = 160;
const REVOKE_AFTER_MS = 60_000;

const REFUSALS: Readonly<Record<RefusalReason, string>> = {
  invalid: t("chat.refused.invalid"),
  rate_limited: t("chat.refused.rateLimited"),
  unavailable: t("chat.refused.unavailable"),
  forbidden: t("chat.refused.forbidden"),
};

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const carriesFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

function FileChip({ name, bytes, own, onOpen }: { name: string; bytes: number; own: boolean; onOpen?: () => void }) {
  const body = (
    <>
      <Paperclip aria-hidden className="size-3 shrink-0" />
      <span className="truncate">{name}</span>
      <span className="shrink-0 opacity-70">{documentSize(bytes)}</span>
    </>
  );
  const style = cn(
    "flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
    own ? "border-primary-foreground/30" : "border-border",
  );
  return onOpen ? (
    <button type="button" onClick={onOpen} className={cn(style, "cursor-pointer hover:underline")}>{body}</button>
  ) : (
    <span className={style}>{body}</span>
  );
}

function Bubble({ own, message, pending, onOpen }: {
  own: boolean;
  message: { text: string; attachment: { name: string; bytes: number } | null };
  pending?: boolean;
  onOpen?: () => void;
}) {
  return (
    <div className={cn(
      "flex flex-col gap-1.5 rounded-lg px-3 py-2 text-sm break-words",
      own ? (pending ? "bg-primary/60 text-primary-foreground" : "bg-primary text-primary-foreground") : "bg-muted text-foreground",
    )}>
      {message.attachment?.name && <FileChip name={message.attachment.name} bytes={message.attachment.bytes} own={own} onOpen={onOpen} />}
      {message.text !== "" && <p className="whitespace-pre-wrap">{message.text}</p>}
    </div>
  );
}

function Message({ message, onOpen }: { message: ChatMessage; onOpen: () => void }) {
  const own = message.author === "MEMBER";
  return (
    <li className={cn("flex max-w-[85%] flex-col gap-0.5", own ? "items-end self-end" : "items-start self-start")}>
      {!own && <span className="text-xs text-muted-foreground">{t("chat.author.support")}</span>}
      <Bubble own={own} message={message} onOpen={message.attachment?.name ? onOpen : undefined} />
      <span className="text-[11px] text-muted-foreground">{timeOf(message.createdAt)}</span>
    </li>
  );
}

function Pending({ pending, onRetry, onDismiss }: { pending: PendingMessage; onRetry: () => void; onDismiss: () => void }) {
  const failed = pending.refusal !== null;
  const attachment = pending.file ? { name: pending.file.name, bytes: pending.file.size } : null;
  return (
    <li className="flex max-w-[85%] flex-col items-end gap-1 self-end">
      <div className={cn(failed && "rounded-lg border border-destructive")}>
        <Bubble own pending message={{ text: pending.text, attachment }} />
      </div>
      {failed ? (
        <span role="alert" className="flex items-center gap-2 text-xs text-destructive">
          {REFUSALS[pending.refusal!]}
          {pending.refusal !== "invalid" && (
            <Button type="button" variant="link" size="xs" onClick={onRetry}>{t("chat.retry")}</Button>
          )}
          <Button type="button" variant="link" size="xs" onClick={onDismiss}>{t("chat.dismiss")}</Button>
        </span>
      ) : (
        <span className="text-[11px] text-muted-foreground">{t("chat.sending")}</span>
      )}
    </li>
  );
}

export function SupportChat({ visible }: { visible: boolean }) {
  const chat = useSupportChat(true);
  const { raise } = useAlerts();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const { markRead } = chat;
  const count = chat.state.messages.length + chat.state.pending.length;
  const trimmed = text.trim();
  const canSend = (trimmed !== "" || file !== null) && trimmed.length <= MAX_CHAT_TEXT;

  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [count, visible]);
  useEffect(() => { if (visible) markRead(); }, [visible, chat.unread, markRead]);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, FIELD_MAX_HEIGHT)}px`;
  }, [text, visible]);

  const attach = (picked: File | undefined) => {
    if (!picked) return;
    if (picked.size > MAX_CHAT_FILE_BYTES) {
      setProblem(t("chat.file.tooLarge"));
      return;
    }
    if (picked.size === 0) {
      setProblem(t("chat.file.empty"));
      return;
    }
    setProblem(null);
    setFile(picked);
    field.current?.focus();
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    chat.send(trimmed, file);
    setText("");
    setFile(null);
    setProblem(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    attach(event.target.files?.[0]);
    event.target.value = "";
  };

  const onDragEnter = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    depth.current += 1;
    setDragging(true);
  };
  const onDragLeave = () => {
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setDragging(false);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    depth.current = 0;
    setDragging(false);
    attach(event.dataTransfer?.files?.[0]);
  };

  const open = async (message: ChatMessage) => {
    if (!message.attachment) return;
    try {
      const url = URL.createObjectURL(await supportApi.download(message.id));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = message.attachment.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
    } catch {
      raise(t("chat.download.failed"));
    }
  };

  return (
    <div
      className="relative flex flex-col gap-3"
      onDragEnter={onDragEnter}
      onDragOver={(event) => { if (carriesFiles(event)) event.preventDefault(); }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <p className="text-xs text-muted-foreground">{t("chat.notice")}</p>
      <ul
        aria-label={t("chat.messages")}
        aria-live="polite"
        className="flex h-72 flex-col gap-2 overflow-y-auto rounded-md border border-border p-3"
      >
        {chat.state.hasMore && (
          <li className="self-center">
            <Button type="button" variant="link" size="sm" onClick={chat.loadEarlier}>{t("chat.loadEarlier")}</Button>
          </li>
        )}
        {chat.loading && <li className="self-center text-sm text-muted-foreground">{t("chat.loading")}</li>}
        {!chat.loading && chat.failed && (
          <li role="alert" className="self-center text-sm text-destructive">{t("chat.loadFailed")}</li>
        )}
        {!chat.loading && !chat.failed && count === 0 && (
          <li className="m-auto text-center text-sm text-muted-foreground">{t("chat.empty")}</li>
        )}
        {chat.state.messages.map((message) => (
          <Message key={message.id} message={message} onOpen={() => void open(message)} />
        ))}
        {chat.state.pending.map((pending) => (
          <Pending
            key={pending.clientId}
            pending={pending}
            onRetry={() => chat.retry(pending.clientId)}
            onDismiss={() => chat.dismiss(pending.clientId)}
          />
        ))}
        <li ref={end} aria-hidden className="h-0" />
      </ul>

      {chat.state.status === "CLOSED" && (
        <p role="status" className="text-xs text-muted-foreground">{t("chat.closed")}</p>
      )}
      {!chat.connected && <p role="status" className="text-xs text-muted-foreground">{t("chat.reconnecting")}</p>}

      <form className="flex flex-col gap-1" onSubmit={submit}>
        {file && (
          <div className="flex items-center gap-2 rounded-md border-l-2 border-primary bg-primary/5 py-1 pl-2 pr-1">
            <Paperclip aria-hidden className="size-3 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium">{file.name}</div>
              <div className="text-xs text-muted-foreground">{documentSize(file.size)}</div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-6 shrink-0"
              aria-label={t("chat.file.remove")}
              onClick={() => setFile(null)}
            >
              <X aria-hidden className="size-3" />
            </Button>
          </div>
        )}
        {problem && <p role="alert" className="text-xs text-destructive">{problem}</p>}
        <div className="flex items-end gap-1 rounded-2xl border border-input py-1 pl-1 pr-1 transition-colors focus-within:border-ring">
          <input ref={picker} type="file" hidden aria-label={t("chat.attach")} onChange={onPick} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0 rounded-full"
            aria-label={t("chat.attach")}
            onClick={() => picker.current?.click()}
          >
            <Paperclip aria-hidden className="size-3" />
          </Button>
          <textarea
            ref={field}
            aria-label={t("chat.message")}
            placeholder={t("chat.placeholder")}
            value={text}
            rows={1}
            maxLength={MAX_CHAT_TEXT}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            className="min-h-6 flex-1 resize-none overflow-y-auto bg-transparent py-1 text-sm leading-4 outline-none placeholder:text-muted-foreground"
            style={{ maxHeight: FIELD_MAX_HEIGHT }}
          />
          <Button
            type="submit"
            size="icon"
            className="size-6 shrink-0 rounded-full"
            aria-label={t("chat.send")}
            disabled={!canSend}
          >
            <SendHorizontal aria-hidden className="size-3" />
          </Button>
        </div>
      </form>

      {dragging && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-primary bg-background/90 text-center"
        >
          <Paperclip className="size-5 text-primary" />
          <span className="text-sm font-medium">{t("chat.drop.title")}</span>
          <span className="text-xs text-muted-foreground">{t("chat.drop.hint")}</span>
        </div>
      )}
    </div>
  );
}
