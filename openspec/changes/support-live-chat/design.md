## Context

`modules/support` sends feedback by email only. `modules/telegram-bot` has a Telegram client and a long-polling `update-poller`, but both are written for the task bot: private chats only, `allowed_updates` of `message` and `callback_query`, no topic support. `modules/realtime` carries task, lead and presence events to open sessions over `/api/realtime`, and `modules/notifications` stores per-member notifications with a fixed list of kinds. The support group is already created with topics on, the bot is its administrator, and `SUPPORT_BOT_TOKEN` is in `.env`. Group id: `-1006001428866`.

## Goals / Non-Goals

**Goals:**
- One conversation per member, answered by any of three operators in Telegram.
- A failure in the support bot never affects the task bot, and the other way round.
- Messages are never lost when Telegram is down.

**Non-Goals:**
- Attachments, operator names, working hours, auto replies, typing indicators, read receipts for operators.
- A fallback to HTTP when the socket is down. The window shows the chat as reconnecting and keeps unsent text.
- Reply to a message through a Telegram "reply" thread. The topic is the only routing key.

## Decisions

**A separate bot with its own client and poller.** The support module gets its own small Telegram client (`sendMessage`, `createForumTopic`, `getUpdates`) and its own poller, written next to the support code. The alternative, extending `telegram-bot`, shares one token and one polling loop with the task bot, so a stuck loop would stop both. The cost is a second 100-line client. The poller is started only when both settings exist.

**Topic per conversation, keyed by `message_thread_id`.** `support_conversation` stores `thread_id` after the topic opens. An incoming message is matched by `(chat_id, message_thread_id)`. A message in the General topic or in an unknown topic is ignored. This needs no commands for routing and shows all three operators every open conversation.

**Accept only the configured group.** The poller drops any update whose chat id differs from `SUPPORT_CHAT_ID`. The group membership is the operators' authorization, so no list of operator ids is kept. Anyone added to the group can answer. This is stated in the runbook, not enforced in code.

**The chat travels over the realtime WebSocket, both ways.** The socket today only pushes events. The transport gains a `receive` hook: each text frame that parses as JSON goes to a handler registered by kind, together with the sender's `Connection`. The chat registers `support.send` and `support.read`. Answers go back on the same connection as `support.sent` and `support.refused`. The frame never names the member or the conversation, they come from the authenticated connection, so a client cannot write into someone else's conversation. The client-chosen `id` is stored with the message under a unique key `(conversation, clientId)`, so a resend after a reconnect gets the same answer and stores nothing twice. The alternative, a `POST` route with only the receive side on the socket, needs two paths with two failure modes. The cost is that the socket needs its own checks: the 16 KB frame limit already exists, the rate limit is counted in memory per user across connections, and the actor is resolved on each send. History stays a plain `GET`, because a page load needs it before the socket is ready.

**Store first, post after.** A `support.send` frame writes the message with `postedAt = null` in one transaction and answers `support.sent`. A worker posts unposted messages to the topic in order and sets `postedAt`. Opening the topic is part of the first post. If Telegram fails, the worker retries every 30 seconds. A message older than a day is marked `failed` and the member sees it as sent. The alternative, posting in the request, makes the member's send fail when Telegram is slow and loses ordering on retry.

**Operator replies need no queue.** The poller stores a `SUPPORT` message and calls the delivery step. The update offset is saved after the store succeeds, so a crash replays at most one update, and the unique key `(conversation, telegram_message_id)` makes the replay harmless.

**Delivery reuses the realtime registry.** A new event `support.message` carries the conversation id and the message. A message the member sent is delivered to the member's other connections too, and to the sender's connection only as `support.sent`. Delivery finds connections whose principal user is the conversation's member, so no other session gets it. The event names no operator. Every reply also creates a `SUPPORT_REPLY` notification through the notification use cases, because the chat panel is mounted only while the help dialog is open and a connection does not mean the chat is visible. `SUPPORT_REPLY` is added to the kind list and the database enum. A new notification is skipped while the member has an unread one of that kind, which gives the "one notification per run of replies" rule, and opening the chat marks it read.

**Unread state is derived.** `support_message.readAt` is set for `SUPPORT` messages when the member opens the chat. The unread count and the notification read state follow from it. No separate counter is stored.

**Unanswered email by a poll worker.** A worker runs every 30 seconds, together with the outbox flush, and selects conversations whose latest message is `MEMBER`, older than 15 minutes, with `awaitingEmailedAt` null. It sends one email and sets `awaitingEmailedAt`. A `SUPPORT` message or `/close` clears the flag path by making the latest message not `MEMBER` or the status `CLOSED`. A new `MEMBER` message after a reply starts a new wait because `awaitingEmailedAt` is reset when a `SUPPORT` message arrives. The poll worker matches the existing `due-soon-worker` style and survives restarts, which a timer per message would not.

**One conversation per member, reopened in place.** The table has a unique key on the member. A closed conversation reuses its topic, so the group keeps the full history in one place. Telegram refuses to post into a deleted topic. In that case the worker opens a new topic, stores its id and continues.

**Chat on by configuration.** `contacts` reports `chat` from the config. The web app reads it once when the dialog opens. There is no per-organization switch.

## Risks / Trade-offs

- An attachment is posted as a Telegram document with the text as its caption, cut at 1024 characters, and the rest of a longer text follows as a message. A failure between the two could post the document twice → the rest of the text is sent after the document is marked posted, and its failure is only logged.
- Uploaded files stay in the bucket after the account goes → the conversation is removed with the membership, and the files remain until a clean-up job exists. Not built here.

- Anyone in the group can answer, and an operator who leaves the group still has old messages attributed to "Поддержка" → the group membership is the only control, and the runbook says to remove people there.
- Telegram rate limits (about 20 messages a minute into one group) → the worker sends in order and backs off on 429 using `retry_after`.
- The browser queues a message while the socket is down and resends it with the same `id` after reconnecting → the unique key makes the resend safe, and a message still unsent after the window closes is lost.
- A member can write about secrets in the chat, and the text lives in our database and in Telegram → the dialog says the chat is read by the support team, and messages are kept with the account.
- Two worker processes would post twice → the app runs one instance today. The worker claims a row with `UPDATE ... WHERE postedAt IS NULL` before posting, so a second instance would not duplicate.
- A topic title holds the member and organization names, which Telegram shows to the whole group → acceptable for an internal support group.

## Migration Plan

1. Deploy the migration (two tables, one enum value). The chat stays off while the settings are absent.
2. Add `SUPPORT_BOT_TOKEN` and `SUPPORT_CHAT_ID` to `/opt/adpulse/.env` and restart the app.
3. Send a test message from an admin account and answer it in the group.
Rollback: remove the two variables and restart. The chat disappears from the dialog and the tables stay unused.
