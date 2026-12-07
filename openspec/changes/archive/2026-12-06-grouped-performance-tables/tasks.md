## 1. Columns and layout

- [x] 1.1 Add the column groups and `layoutColumns` to the performance table widget, the derived CR в заявку column, and drop ROAS from `METRIC_COLUMNS`
- [x] 1.2 Keep moves inside a group, give ungrouped columns no moves, and show new built-in columns once to layouts saved before
- [x] 1.3 Add `crmColumns` and `crmFigures`, and put result type and CRM stage columns in their groups
- [x] 1.4 Cover layout, moves, first-time columns and CRM figures with web tests

## 2. Table and chooser

- [x] 2.1 Draw the two-row grouped header, group dividers, the KPI stripe, the end chevron and the total note in `PerformanceTable`
- [x] 2.2 Add `PerformanceColumns` with the «Колонки N» button and the grouped chooser, and remove the chooser from the table header
- [x] 2.3 Add the copy to `ru.ts` and `en.ts`

## 3. Pages

- [x] 3.1 Project page: CRM columns, status-only note, total count, chooser beside «Только активные»
- [x] 3.2 Dashboard: CRM columns, KPI column first, chooser above the table
- [x] 3.3 Campaign page: chooser beside «Только активные»
- [x] 3.4 Run `npm run test:web` and the type check green, and check the three tables in the browser
