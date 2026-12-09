## 1. Data and linking

- [x] 1.1 Add `support_until` to `telegram_link` with its migration
- [x] 1.2 Return the member's role from redeeming a link token and greet an admin with the onboarding message
- [x] 1.3 Add the support conversation state to the link port and repository: set, clear, and read by chat and by membership

## 2. Bot

- [x] 2.1 Add the copy, the three-button menu and the `/tasks` and `/support` commands
- [x] 2.2 Answer the onboarding choice callbacks, with optional media in replies sent as photo or video with a caption
- [x] 2.3 Add the tasks answer and end a support conversation on Задачи and Сводка
- [x] 2.4 Add the support conversation use cases: begin, send a message as the member, confirm, refuse on rate limit, voice, lapse and missing support

## 3. Replies back

- [x] 3.1 Offer operator replies to an optional Telegram relay in the support chat and swallow its failures
- [x] 3.2 Implement the relay in the bot module and wire the bot, the support chat and the relay in the composition root

## 4. Tests

- [x] 4.1 Bot tests for the greeting by role, the callbacks with and without media, the menu buttons and the tasks answer
- [x] 4.2 Use case and integration tests for the support conversation in both directions, including lapse and the rate limit
