## Context

The global period control (`PeriodControl`) keeps its period in the address and in the member's
browser. The CRM arrival period is a filter `arrival between [from, to]` in the member's view of the
board, and no filter means every date. Both want the same popup. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- One popup for both places, with the comparison note and the time zone only where they apply.

**Non-Goals:**

- Changing how the CRM stores the period or what it starts on.
- A preset that moves with the calendar in the CRM: the board stores days, so a preset is applied
  as its days at the moment of Обновить.

## Decisions

- The popup becomes a controlled component, `PeriodPicker`, that takes the applied range or none,
  and reports the range chosen with the preset it equals. The global control wraps it with the
  address, the remembered period and the comparison note, and the CRM control wraps it with the
  view's filter.
- Все время is a choice of the popup only when the caller allows it, so the global pages, which
  need a period, do not offer it.
- The CRM drops its own date fields and the button Все, and keeps its filter model unchanged.

## Risks / Trade-offs

- [A CRM view saved with a preset's days] → Those days stay fixed, as they did with the date fields.
