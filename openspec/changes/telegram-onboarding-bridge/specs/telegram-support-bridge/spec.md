## ADDED Requirements

### Requirement: The help button opens a conversation with support in the bot

Pressing **🆘 Помощь**, or sending `/support`, SHALL put the chat into a support conversation for 24
hours and answer that the next messages go to support, that replies come back to this chat, and
that **✅ Задачи** or **📊 Сводка** leads back. While the conversation is on, a text message the member
sends SHALL be sent to support as a message of the member's own support chat, the same chat the
«Помощь» window of the service holds, with the same limits, and SHALL NOT become a task draft. The bot
SHALL confirm each message with a short answer and SHALL extend the conversation by 24 hours. A voice
message SHALL be answered that support takes text only. A chat that is not linked, or a member to
whom the bot is not available, SHALL get the same answer as for a message. When support is not
configured the button SHALL answer that support is reached through the service.

#### Scenario: Asking for help
- **WHEN** Анна presses **🆘 Помощь** and writes "Не подключается кабинет"
- **THEN** the message appears in her support chat and in its topic in the support group, and the bot confirms it

#### Scenario: Back to tasks
- **WHEN** Анна presses **✅ Задачи** after asking for help and then sends "Позвонить клиенту завтра"
- **THEN** the bot makes a task draft, not a support message

#### Scenario: The conversation lapses
- **WHEN** 24 hours pass after Анна's last support message and she writes again
- **THEN** the message is read as a task, not sent to support

#### Scenario: Voice in support
- **WHEN** Анна sends a voice message during a support conversation
- **THEN** the bot says support takes text only and makes no task draft

#### Scenario: Rate limit
- **WHEN** Анна sends more messages than the support chat allows
- **THEN** the bot says she is sending too fast and the extra messages are not sent

#### Scenario: Support not configured
- **WHEN** the support group is not configured and Анна presses **🆘 Помощь**
- **THEN** the bot says to use the «Помощь» button in the service

### Requirement: Support replies reach the member in the bot

When an operator replies in a conversation's topic and the member's chat is in a support conversation,
the bot SHALL send the reply text to that chat, marked as from support, in addition to the live delivery
to the service. A reply SHALL NOT be sent to a chat whose support conversation has lapsed, to an unlinked
chat, or to a member who never pressed **🆘 Помощь**. A failed delivery to Telegram SHALL NOT fail the
reply's delivery to the service.

#### Scenario: A reply arrives
- **WHEN** an operator writes "Проверяем" in Анна's topic while her support conversation is on
- **THEN** Анна sees "Проверяем" in the bot chat as a message from support, and in the service chat

#### Scenario: A member who never opened support in the bot
- **WHEN** an operator replies to a member who has only used the chat in the service
- **THEN** nothing is sent to their Telegram

#### Scenario: A lapsed conversation
- **WHEN** an operator replies 30 hours after the member's last support message from Telegram
- **THEN** nothing is sent to Telegram and the reply stays in the service chat
