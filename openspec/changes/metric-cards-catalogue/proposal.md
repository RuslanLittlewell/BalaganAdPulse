## Why

The summary of a project offers six tiles, each hiding a second figure inside it, and shows no
change against an earlier period. A media buyer has to open another page to learn whether leads
got cheaper or whether anything was sold, and the tile dialog lists the tiles in one flat row.

## What Changes

- The catalogue grows to nineteen cards in five sections that follow the funnel: Показы и охват
  (Расход, Показы, Охват, Частота, CPM), Клики (Клики, CTR, CPC), Лиды и результаты (Лиды,
  Результаты, CPL, CR клик → лид), Качество лидов (Q лиды, Q результаты, CPQL) and Продажи
  (Клиенты, CAC, Продажи, ROAS). KPI stays as it is.
- Every card shows its value, its change against the compared period as an arrow and a percent
  with the earlier value (↑12% было 82), and a colour: green when the change is better, red when
  worse, grey when neutral or when either period holds too little data.
- The dialog that chooses the cards shows them in these sections, each with its title and a short
  line about what it answers, instead of one flat row.
- The limit of five chosen cards stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `summary-tiles`: the available cards, their change against the compared period and their
  colour, and the sections of the dialog.

## Impact

- Database: new values of the summary tile enum for the new cards.
- API: the tile keys, and figures from the CRM for Q leads, clients and sales over a period.
- Web: the cards, the dialog and the copy. The compared period is the one the period picker names.
