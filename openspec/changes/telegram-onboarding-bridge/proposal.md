## Why

After an admin connects the Telegram bot, the bot says only how to make tasks. The first steps of onboarding stop being guided at the point where the person is most likely to ask what to do next, and there is no way to ask support from where they already are.

## What Changes

- An admin who links the bot gets the onboarding message and chooses who will set the service up. The two answers lead to the first steps or to inviting an employee, with a picture or a screencast when installed.
- The bot menu holds three buttons: Задачи, Сводка and Помощь.
- Помощь opens a conversation with support inside the task bot: the member's messages reach the same support chat and topic as the service's «Помощь» window, and operators' replies come back to Telegram.
- Задачи explains how to make a task and links to the task page.

## Capabilities

### New Capabilities

- `telegram-support-bridge`: the support conversation inside the task bot, both directions.

### Modified Capabilities

- `telegram-task-bot`: the admin's onboarding greeting, the tasks button, and a three-button menu.

## Impact

- `apps/api/prisma`: a support-conversation timestamp on the Telegram link.
- `apps/api/src/modules/telegram-bot`: greeting by role, new buttons and commands, media in replies, the support conversation state.
- `apps/api/src/modules/support`: operator replies are offered to a Telegram relay.
- `apps/api/src/composition`: wiring of the bot, the support chat and the relay.
- Image and video files for the onboarding answers are supplied separately and read from `apps/api/assets/telegram`.
