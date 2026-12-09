## ADDED Requirements

### Requirement: An admin's first greeting is the onboarding conversation

When a Telegram chat is linked to an `ADMIN`, the bot's greeting SHALL be the onboarding
message instead of the plain greeting: it SHALL say the bot is connected, that the service holds
hints on what to press to add the first client, that the **«Помощь»** button at the bottom left of
the service reaches support and its «Обратная связь» section takes wishes and complaints, and
SHALL ask who will set the service up, with two buttons, **🙋 Настраиваю я** and
**👥 Передаю настройку другому**. A `MANAGER` SHALL get the plain greeting.

Pressing **🙋 Настраиваю я** SHALL answer that the first step is to add a client, create a project
and connect the first ad account, that figures appear after that, and that the person should
return to the service and follow the hints on screen, with the support reminder. The answer SHALL
carry the picture of the first hint when the picture is installed.

Pressing **👥 Передаю настройку другому** SHALL answer with the three steps to invite an employee:
open the service and press the person-plus icon in the top bar, open the «Сотрудники» tab, press
«Пригласить сотрудника» and send the link; and that the employee will appear in this chat once
they join. The answer SHALL carry the screencast of those steps when the screencast is installed.
Without the picture or the screencast the answer SHALL be the text alone.

#### Scenario: An admin links the bot
- **WHEN** an `ADMIN` links their Telegram
- **THEN** the bot sends the onboarding message with the two buttons and the three menu buttons

#### Scenario: A manager links the bot
- **WHEN** a `MANAGER` links their Telegram
- **THEN** the bot sends the plain greeting and the three menu buttons, with no question

#### Scenario: Setting up themselves
- **WHEN** the admin presses **🙋 Настраиваю я**
- **THEN** the bot answers with the first-step text and the picture of the first hint

#### Scenario: Handing the setup over
- **WHEN** the admin presses **👥 Передаю настройку другому**
- **THEN** the bot answers with the three steps to invite an employee and the screencast

#### Scenario: Media not installed
- **WHEN** the picture file does not exist and the admin presses **🙋 Настраиваю я**
- **THEN** the bot answers with the text alone

### Requirement: The tasks button explains how to make a task

Pressing **✅ Задачи**, or sending `/tasks`, SHALL answer with how to create a task by voice message
or by text, with an example, and a link to the task page of the service when the service address is
known. A chat that is not linked, or a member to whom the bot is not available, SHALL get the same
answer as for a message. Pressing it SHALL also end a conversation with support.

#### Scenario: Pressing the button
- **WHEN** Анна presses **✅ Задачи**
- **THEN** the bot explains voice and text task creation and links to the task page

#### Scenario: Not linked
- **WHEN** someone whose chat is not linked presses **✅ Задачи**
- **THEN** the bot asks them to link it from their profile

## MODIFIED Requirements

### Requirement: The bot has a menu with a summary

The bot SHALL keep three buttons under the message field of a linked chat, **✅ Задачи**,
**📊 Сводка** and **🆘 Помощь**, sent with its greeting after linking and with its answers to
`/start` and `/help`, and SHALL list `/tasks` (Задачи), `/summary` (Сводка), `/support`
(Помощь) and `/help` in Telegram's command menu. Pressing **📊 Сводка**, or sending `/summary`,
SHALL answer with the question what to summarise and two buttons, **Дашборд** and **Проект**. A
chat that is not linked, or a member to whom the bot is not available, SHALL get the same answer
as for a message, and no figures.

#### Scenario: Opening the summary

- **WHEN** Анна presses **📊 Сводка**
- **THEN** the bot asks what to summarise and offers **Дашборд** and **Проект**

#### Scenario: The command

- **WHEN** Анна sends `/summary`
- **THEN** the bot answers as for the button

#### Scenario: The button after linking

- **WHEN** Анна links her Telegram
- **THEN** the greeting carries **✅ Задачи**, **📊 Сводка** and **🆘 Помощь** under the message field

#### Scenario: Not linked

- **WHEN** someone whose chat is not linked presses **📊 Сводка**
- **THEN** the bot asks them to link it from their profile and shows no figures
