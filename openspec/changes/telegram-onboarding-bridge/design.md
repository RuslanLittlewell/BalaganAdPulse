## Context

See proposal.md for the motivation. The task bot polls Telegram, links a chat to a membership through `telegram_link`, and answers in `presentation/telegram/bot.ts`. The support chat stores conversations and messages in the support module, posts members' messages into topics of a Telegram group, and takes operators' replies through a second poller. A member reaches the support chat only from the service today.

## Goals / Non-Goals

Goals: the member writes to support from the task bot and reads replies there, without a second bot and without a second conversation.

Non-goals: attachments from Telegram, voice to support, a private-chat mode for the support bot, notifying every member by Telegram about every support reply.

## Decisions

The bot calls the existing support chat `send` as the linked member, so limits, topics, de-duplication, reopening and the unanswered-reply email all work as they do for the web window. Each Telegram message gets a fresh id as its client id. Alternative: a separate channel marker on messages. Rejected, because one conversation per member is what the operators see, and a marker would change the topic's format for no use.

The state of "this chat is talking to support" is one column, `support_until`, on `telegram_link`. Pressing Помощь and every message sent in it set it to 24 hours ahead; pressing Задачи or Сводка clears it. Alternative: an in-memory set. Rejected, because the bot runs as several processes in production and a restart would lose the state.

Operator replies are offered to a `MemberTelegram` port that the support chat receives at wiring time. The implementation reads the link by membership, checks `support_until` against the clock, and sends the text. The port is optional, and any failure is logged and swallowed, so the live delivery and the notification never wait on Telegram. The support module does not import the Telegram module; the composition root joins them, with a late-bound holder because the bot is wired before the support chat.

Linking returns the member's role, so the bot chooses the greeting. `redeem` now answers with the role instead of a boolean.

Media: `BotReply` gets an optional `media` of kind `photo` or `video` with a file name. The client sends it as a multipart `sendPhoto` or `sendVideo` with the text as caption, which fits Telegram's 1024-character limit for both onboarding answers. A small reader loads files from `assets/telegram` under the working directory and returns nothing when the file is missing, and the bot then sends the text as a plain message. The two files are supplied later, so the feature works without them.

The onboarding choice uses inline buttons with callback data `onboard:self` and `onboard:other`. Pressing one answers the callback and sends a new message, so the question stays above for the person to read again.

## Risks / Trade-offs

A member leaves the support conversation by pressing nothing and writes a task as plain text within 24 hours → the text goes to support, and the bot's confirmation says so and how to go back, so the mistake is visible at once.

A reply to a member whose conversation is on after the operator closed it still arrives → the topic closing is internal, and a new message from the member reopens the conversation as it does in the service.

The files are not in the repository at first, and the production image must carry `assets/telegram` → the files are added with the build, and without them the bot sends text only.

## Migration Plan

One additive migration adds a nullable column. Rollback is dropping it and the code that reads it.
