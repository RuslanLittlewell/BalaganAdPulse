## ADDED Requirements

### Requirement: Opening a step is recorded

The service SHALL record, per member and step, the first time the member follows the step's link in the first-steps list. `POST /onboarding/steps/:step/open` SHALL record it, answer without a body, leave an earlier record untouched, and answer not found for a step outside the member's own list.

#### Scenario: A step is opened
- **WHEN** a member follows the link of "Добавить клиента" in the list
- **THEN** the service records the open of that step for the member

#### Scenario: A step is opened twice
- **WHEN** the member follows the same link again
- **THEN** the first record stays as it was

#### Scenario: A step outside the list
- **WHEN** a manager opens the step "team"
- **THEN** the service answers not found and records nothing

### Requirement: The bot reminds a member of open steps

The service SHALL send a linked member a Telegram message through the task bot that names the steps still open among the client, project, ad account, employee and KPI steps. The first reminder for a step SHALL be due two days after the later of the chat link time and the last reminder sent to the member, and each later one two days after the previous reminder of that step. A step SHALL be reminded at most three times. The message SHALL ask the member to write to support if something is hard and SHALL name the bot's «Помощь» button. Open steps due together SHALL go in one message.

A member SHALL NOT be reminded when notifications are off, when the list is hidden, when the organization is not active, or about a step that is done or skipped.

#### Scenario: Two days after linking
- **WHEN** two days have passed since an admin linked the bot and the client step is still open
- **THEN** the bot sends one message that names the client step and points to support

#### Scenario: Several steps due together
- **WHEN** the client and the project steps are both due
- **THEN** the member gets one message that names both

#### Scenario: The step is done meanwhile
- **WHEN** the member adds a client before the reminder is due
- **THEN** the client step is not named

#### Scenario: A skipped step
- **WHEN** the member skipped the KPI step
- **THEN** the KPI step is never named

#### Scenario: The limit
- **WHEN** a step has been reminded three times and is still open
- **THEN** it is not reminded again

#### Scenario: Notifications are off
- **WHEN** the member turned the bot's notifications off
- **THEN** the member gets no reminder

#### Scenario: Sending fails
- **WHEN** Telegram refuses the message
- **THEN** no reminder is recorded and the next tick tries again
