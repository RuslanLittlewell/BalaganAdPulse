## ADDED Requirements

### Requirement: The arrival period is chosen with the period picker

The arrival period in the CRM header SHALL be one button that shows the dates of the period, as day and month and the year of the last day, and the word Все время while no period applies. The button SHALL open the same popup as the period of the dashboard, with the nine presets in two groups, the calendar of two months, the chosen range, Отмена and Обновить, and with one more choice, Все время, that selects no period. Choosing a preset or days SHALL change only the draft until Обновить, which applies the period to the board, the table and the tasks view and closes the popup; Отмена SHALL close it unchanged. The control SHALL NOT show a comparison note. A board's first view SHALL still start on the current calendar month, and the period SHALL still be remembered with the member's view of that board.

#### Scenario: Choosing a preset
- **WHEN** a member opens the period, chooses Прошлый месяц and presses Обновить
- **THEN** only leads that arrived in the previous calendar month are shown and the button shows its dates

#### Scenario: Showing every lead
- **WHEN** a member chooses Все время and presses Обновить
- **THEN** leads of every arrival date are shown and the button reads Все время

#### Scenario: Cancelling
- **WHEN** a member chooses a preset and presses Отмена
- **THEN** the period stays as it was

#### Scenario: No comparison
- **WHEN** a member looks at the CRM header
- **THEN** no note naming an earlier period stands beside the button

#### Scenario: Returning to the board
- **WHEN** a member applies Последние 30 дней, leaves the CRM and opens the same board again
- **THEN** the period is the same days as before
