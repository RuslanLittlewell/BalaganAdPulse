## 1. Data and configuration

- [x] 1.1 Add `support_conversation` and `support_message` models with the migration, plus the `SUPPORT_REPLY` notification kind
- [x] 1.2 Read `SUPPORT_BOT_TOKEN` and `SUPPORT_CHAT_ID` into config, null when either is missing, and add them to `.env.example`
- [x] 1.3 Add both tables to the test database cleanup

## 2. Telegram bridge

- [x] 2.1 Add the support Telegram client with `sendMessage` into a topic, `createForumTopic` and `getUpdates`, with `retry_after` handling
- [x] 2.2 Add the support update poller that drops updates from other chats and keeps its offset
- [x] 2.3 Handle an operator text message in a known topic by storing a `SUPPORT` message, and `/close` by closing the conversation with a confirmation in the topic

## 3. Chat use cases and routes

- [x] 3.1 Add the conversation and message repositories and the use cases: send, read with paging, mark read, close, reopen
- [x] 3.2 Add the outbox worker that opens the topic, posts unposted messages in order, retries and marks a day-old message failed
- [x] 3.3 Add `GET /api/support/chat` with paging, its schema and OpenAPI entry, and the in-memory rate limit of 20 messages in 10 minutes per user
- [x] 3.4 Report `chat` in `GET /api/support/contacts`, answer 503 without configuration and 403 for the platform administrator, and refuse frames as `unavailable` and `forbidden` likewise
- [x] 3.5 Add the unanswered-message worker and its email through the support mailbox

## 4. Realtime

- [x] 4.1 Let the realtime transport pass inbound JSON frames to handlers registered by kind, with the sender's connection, ignoring malformed frames and unknown kinds
- [x] 4.2 Handle `support.send` (idempotent by `id`, answering `support.sent` or `support.refused`) and `support.read`
- [x] 4.3 Add the `support.message` realtime event and its delivery to the member's own connections only, including the member's other windows
- [x] 4.4 Create one `SUPPORT_REPLY` notification for every reply and skip it while one is unread
- [x] 4.5 Wire the module, the poller and the workers in `composition/wiring/support.ts` and start them only when configured

## 5. API tests

- [x] 5.1 Test over a real WebSocket: send, validation, repeated id, rate limit across two connections, the member's own conversation, history paging, and the 503 and 403 refusals
- [x] 5.2 Test the bridge with a fake Telegram client: topic opening, later posts, retry after failure, operator reply, other chat ignored, `/close` and reopening
- [x] 5.3 Test delivery to the right sessions, the single notification and mark-as-read
- [x] 5.4 Test the unanswered email: sent once, not sent after a reply or a close

## 6. Web

- [x] 6.1 Add the history query, a send function on the shared realtime socket with pending state and resend by `id` after reconnecting, and the handlers of `support.message`, `support.sent` and `support.refused` that update the conversation cache
- [x] 6.2 Add the chat panel to the help dialog with the switch to the feedback form that keeps its text, and the closed state
- [x] 6.3 Open the chat from a `SUPPORT_REPLY` notification and add the copy in `ru.ts` and `en.ts`
- [x] 6.4 Test the message cache update logic

## 7. Attachments

- [ ] 7.1 Add the attachment columns to `support_message` with a migration, and `attachment` to the message shape
- [ ] 7.2 Add the upload and download routes with the 3 MB limit, the rate limit, idempotency by `id` and OpenAPI entries
- [ ] 7.3 Post an attachment to the topic as a Telegram document and keep the outbox order
- [ ] 7.4 Show attachments in the unanswered-message email
- [ ] 7.5 Test the upload, the limits, the repeated id, the download of own and foreign files and the Telegram post
- [ ] 7.6 Restyle the composer like the task comments, add the file picker, the attached-file chip and the drop placeholder, and show attachments in the conversation

## 8. Verify

- [ ] 8.1 Run the API and web suites and type checks
- [ ] 8.2 Add the two variables on prod, restart, and walk a message through the real group with two operators
