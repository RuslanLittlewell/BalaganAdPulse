## Context

The summary tiles are stored on the project and the dashboard as a Postgres enum array with the
keys SPEND, IMPRESSIONS, CLICKS, CONVERSIONS, RESULTS, CPC and KPI, limited to five. The web draws
each tile from the period's performance figures. The period picker already names a compared
period. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- Nineteen cards in five funnel sections, each with its change, colour and data hint.

**Non-Goals:**

- A choice of compared period other than the one the period control names.
- Cards for hourly figures.

## Decisions

- Existing keys keep their meaning: CONVERSIONS stays Лиды, RESULTS stays Результаты, SPEND stays
  Расход. New keys are added to the enum for Reach, Frequency, CPM, CTR, CPL, CR, Q leads, Q
  results, CPQL, Clients, CAC, Sales and ROAS, so every stored choice stays valid.
- The web asks for the performance and the CRM figures twice, once for the period and once for the
  compared period, and computes the change there. The API therefore returns figures, not changes.
- The colour rule is one table of direction per card and one low data threshold of 30 events,
  taken from the events the figure rests on: leads for CPL and CR, Q leads for CPQL, clients for
  CAC and ROAS.
- The successful column is a flag on the project's custom column, set in the column menu, one per
  board. The Q column is a setting of the project, a fixed stage or a custom column, set in the same
  menu and Квалифицированный until chosen. Both are counted in the API from the board order.
- The dialog groups the cards from one list of sections, so a new card is placed by one entry.

## Risks / Trade-offs

- [Q результаты has no CRM source for result types that are not leads] → The card is offered, and
  shows a dash for a project whose campaigns report only leads.
- [Frequency is not additive across accounts] → It is computed from the summed impressions and reach
  as the summary already does.

