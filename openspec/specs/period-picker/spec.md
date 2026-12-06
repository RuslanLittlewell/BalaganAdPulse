# period-picker Specification

## Purpose
TBD - created by archiving change period-picker. Update Purpose after archive.

## Requirements

### Requirement: The period is one button that shows its dates

The period control of the dashboard, the project page and the campaign page SHALL be one button that shows only the dates of the period, as day and month and the year of the last day, such as 21.11 – 27.11.2026, and as one date for a single day. The control SHALL NOT show shortcut buttons or date fields outside its popup.

#### Scenario: A week
- **WHEN** the period is 21 to 27 November 2026
- **THEN** the button reads 21.11 – 27.11.2026

#### Scenario: One day
- **WHEN** the period is 26 November 2026 only
- **THEN** the button reads 26.11.2026

### Requirement: The popup offers presets and a two month calendar

The button SHALL open a popup with nine presets in two groups divided by a line: Сегодня, Вчера, Последние 7 дней, Последние 30 дней and Последние 3 месяца, then Эта неделя, Прошлая неделя, Этот месяц and Прошлый месяц. Weeks SHALL start on Monday. The preset that equals the chosen period SHALL be marked. The popup SHALL show a calendar of two months with arrows to move earlier and later; the later arrow SHALL stop at the current month. Days after today SHALL NOT be selectable. A first click on a day SHALL start a range and a second click SHALL end it, and a range chosen by hand SHALL show in a field. The popup SHALL name the time zone of the account when the project has one, and SHALL offer Отмена, which closes it unchanged, and Обновить, which applies the chosen period and closes it. Choosing a preset SHALL select its range without applying it until Обновить.

#### Scenario: Choosing a preset
- **WHEN** a member opens the popup, chooses Прошлый месяц and presses Обновить
- **THEN** the period is the previous calendar month and the button shows its dates

#### Scenario: Choosing days in the calendar
- **WHEN** a member clicks 14 November and then 20 November and presses Обновить
- **THEN** the period is 14.11 – 20.11 of that year and no preset is marked

#### Scenario: Cancelling
- **WHEN** a member chooses a preset and presses Отмена
- **THEN** the period stays as it was

#### Scenario: The future
- **WHEN** a member looks at the current month
- **THEN** days after today are shown dimmed and cannot be chosen, and the later arrow is disabled

#### Scenario: Last three months
- **WHEN** a member chooses Последние 3 месяца on 27 November 2026 and presses Обновить
- **THEN** the period is 28.08 – 27.11.2026

### Requirement: The default and the last period are kept

A member who has applied no period SHALL see Последние 7 дней. The period a member applies SHALL be remembered for that member and used when they next open any of the three pages without a period in the address. A period named in the address SHALL win over the remembered one. A preset SHALL be remembered as the preset, so that Последние 7 дней stays the last seven days on the next day.

#### Scenario: A new member
- **WHEN** a member who never chose a period opens the dashboard
- **THEN** the period is the last seven days ending today

#### Scenario: Returning
- **WHEN** a member applies Этот месяц and opens the dashboard again later
- **THEN** the period is the month of that day

#### Scenario: Another member
- **WHEN** another member signs in to the same browser
- **THEN** that member's remembered period is not used for them

### Requirement: The compared period is named beside the button

A note vs ДД.ММ – ДД.ММ SHALL stand to the right of the button, read-only, naming the period that is compared: for Вчера the same day a week earlier; for Последние 7 дней, Последние 30 дней, Последние 3 месяца and any range chosen by hand the period of the same length directly before it; for Эта неделя the same days of the previous week; for Прошлая неделя the week before it; for Этот месяц the same days of the previous month; for Прошлый месяц the month before it. Сегодня SHALL show no note, because hourly figures are not stored, and its preset SHALL carry a hint that the data of the day is incomplete.

#### Scenario: Last seven days
- **WHEN** the period is 21.11 – 27.11.2026
- **THEN** the note reads vs 14.11 – 20.11

#### Scenario: This month
- **WHEN** the period is 1 to 12 December 2026
- **THEN** the note reads vs 01.11 – 12.11

#### Scenario: Today
- **WHEN** the period is Сегодня
- **THEN** no note is shown and the hint about incomplete data is shown
