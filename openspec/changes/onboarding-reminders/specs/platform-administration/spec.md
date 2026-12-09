## ADDED Requirements

### Requirement: The onboarding bar shows how each step ended

The platform administrator's onboarding bar SHALL color each step of an organization: the Telegram step red when it is not done and green when done; any other step green when done and opened by a member, orange when done and never opened, gray when skipped, and the neutral track when open. The step's tooltip line SHALL say that a member of the organization was notified, with when and how many times, only when a reminder was sent, and SHALL say nothing about reminders otherwise.

The organization's step list SHALL carry for each step whether a member opened it, the time of the latest reminder and the highest reminder count.

#### Scenario: Telegram not connected
- **WHEN** nobody in the organization has connected the bot or the step is skipped
- **THEN** the Telegram segment is red

#### Scenario: Done through the list
- **WHEN** the admin opened "Добавить клиента" from the list and then added a client
- **THEN** that segment is green

#### Scenario: Done without the list
- **WHEN** a client exists and nobody opened the step
- **THEN** that segment is orange

#### Scenario: Skipped
- **WHEN** a member skipped the project step
- **THEN** that segment is gray

#### Scenario: Reminder facts
- **WHEN** a member was reminded of the project step twice, last on a given day
- **THEN** the tooltip line of the project step names that day and the count

#### Scenario: Never reminded
- **WHEN** no reminder was sent for a step
- **THEN** the tooltip line holds the step name alone
