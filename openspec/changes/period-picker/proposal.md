## Why

The period of the dashboard, the project page and the campaign page is chosen with four shortcut
buttons and two date fields. A member cannot see the period they picked at a glance, cannot pick
a range in a calendar, and sees no earlier period to compare with. The default period of 30 days
also differs from the last 7 days that members look at first.

## What Changes

- The period control becomes one button that shows only the dates, such as 21.11 – 27.11.2026.
- The button opens a popup with nine presets in two groups, a calendar of two months with arrows,
  the chosen range in a field, a note of the account's time zone, and the buttons Отмена and
  Обновить. Future days cannot be chosen and the arrows stop at the current month.
- The presets are Сегодня, Вчера, Последние 7 дней, Последние 30 дней and Последние 3 месяца,
  then Эта неделя, Прошлая неделя, Этот месяц and Прошлый месяц.
- The default period is Последние 7 дней, and the last period a member applied is remembered
  for that member.
- A read-only note vs ДД.ММ – ДД.ММ beside the button names the period that is compared, chosen
  from the period as the proposal's rules say. Сегодня has no comparison because hourly figures
  are not stored, and it shows a hint that the day's data is incomplete.

## Capabilities

### New Capabilities

- `period-picker`: the period button, its popup, the default and remembered period, and the
  comparison note.

### Modified Capabilities

None.

## Impact

- Web: the period control of the dashboard, project and campaign pages, and its copy.
- No API or data changes.
