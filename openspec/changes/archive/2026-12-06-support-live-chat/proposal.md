## Why

The help dialog only sends a one-way email. A person with a question waits for a mail reply and cannot see the answer in the app. The support team (three people) already lives in Telegram, so a chat in the app answered from a Telegram group gives a live conversation without a new tool for the team.

## What Changes

- Add a chat to the help dialog. The person writes in the app and sees the answer there, live.
- Add a second Telegram bot, separate from the existing task bot, with its own token and its own update poller. It works in one Telegram supergroup with topics. The group holds all three operators.
- Open one forum topic per conversation on the first message. The topic title names the person and the organization. Every operator replies inside the topic.
- Store conversations and messages in two new tables. Deliver operator replies to the open window over the existing WebSocket, and raise an in-app notification when the window is closed.
- Let an operator close a conversation with `/close` in its topic. A new message from the person reopens it.
- Send an email to the support address when nobody replies within 15 minutes of a person's message.
- Keep the email feedback form. It stays the only path while the support bot is not configured.
- Add environment settings `SUPPORT_BOT_TOKEN` and `SUPPORT_CHAT_ID`. Chat is off when either is missing.
- Let a member attach one file of up to 3 MB to a message, by choosing it or dropping it on the chat. The file goes to the support topic as a Telegram document.
- Out of scope: files sent by operators, operator names in the window, working hours and auto replies.

## Capabilities

### New Capabilities
- `support-live-chat`: the conversation between a member and the support team, its storage, the Telegram group bridge, delivery to the window, closing and reopening, and the unanswered-message email.

### Modified Capabilities
- `help-and-feedback`: the help dialog offers the chat next to the feedback form and falls back to the form when the chat is unavailable.

## Impact

- API: `modules/support` gains conversations, messages, a chat use-case set, and a history route `GET /api/support/chat`, with sending and reading on the realtime WebSocket. A new bot adapter and poller sit in `composition/wiring/support.ts`. The `realtime` module gets a support event type, and `notifications` gets a `SUPPORT_REPLY` kind.
- Database: new tables `support_conversation` and `support_message`, a new notification kind.
- Config: `SUPPORT_BOT_TOKEN`, `SUPPORT_CHAT_ID`, and the existing `SUPPORT_EMAIL`. Prod needs the two variables in `/opt/adpulse`.
- Web: the help dialog, a chat panel, a hook for the WebSocket event, copy in `ru.ts` and `en.ts`.
- Telegram: the bot needs admin rights with "Manage topics" in the group, and Group Privacy off.
