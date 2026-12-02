## Why

The CRM arrival period still uses a button Все and two date fields, while the dashboard, project
and campaign pages choose a period in a popup with presets and a calendar. A member has to learn
two controls for the same job.

## What Changes

- The arrival period in the CRM header becomes the same button and popup as the other pages: the
  nine presets, the calendar of two months, Отмена and Обновить.
- The popup has one more choice, Все время, which replaces the button Все: it removes the period
  so that leads of any arrival date are shown.
- The CRM control shows no comparison note.
- The CRM keeps starting a board on the current month and remembering the period with the
  member's view of the board.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `crm-board-view`: a new requirement for the picker of the arrival period.

## Impact

- Web: the CRM period control and its copy; the shared period picker is split out of the global
  period control.
- No API or data changes.
