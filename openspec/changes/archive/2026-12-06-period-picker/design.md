## Context

`usePeriod` keeps the range in the address as `from` and `to` and falls back to the last 30 days.
`PeriodControl` draws four shortcut buttons and two date fields. The calendar (`react-day-picker`
v10) and the popover already exist in the shared UI. The CRM arrival period has its own control and
is not part of this change. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- One control for the three pages, with the presets, the calendar and the note the brief lists.

**Non-Goals:**

- Hourly comparison for Сегодня, and comparison figures or deltas in the tables, which no page
  shows today.
- The CRM arrival period control.

## Decisions

- The preset ranges and the compared range live in one module of pure functions, so the date
  arithmetic is tested without rendering. The preset is kept in the address as `period=<key>` next
  to `from` and `to`, so a shared link opens the same days.
- The remembered period is kept in the browser per user, as a preset key or a pair of days, under
  the user's id. A period in the address wins. A preset is stored as its key so it moves with the
  calendar.
- Последние 3 месяца runs from the same day three months before today plus one day, for example
  28.08 – 27.11, and a month without that day ends on its last day.
- The time zone note reads the Meta or Google account the project is connected to and is left out
  when the project has none, or on the dashboard that spans projects.
- Choosing a preset only changes the draft, as the buttons Отмена and Обновить imply.

## Risks / Trade-offs

- [The default drops from 30 to 7 days] → Members who want 30 days pick it once and it is remembered.
- [A remembered preset changes meaning every day] → That is the point of storing the key.
