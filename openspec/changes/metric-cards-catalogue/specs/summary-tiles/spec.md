## ADDED Requirements

### Requirement: The cards are offered in five funnel sections

The dialog that chooses cards SHALL group the available cards in five sections, in this order, each with a title and a one line note: Показы и охват, with Расход, Показы, Охват, Частота and CPM; Клики, with Клики, CTR and CPC; Лиды и результаты, with Лиды, Результаты, CPL and CR клик → лид; Качество лидов, with Q лиды, Q результаты and CPQL; and Продажи, with Клиенты, CAC, Продажи and ROAS. KPI SHALL stay offered where it was and SHALL stand in a section of its own after them. A section with no card offered on that screen SHALL NOT be shown. The limit of five chosen cards SHALL stay, and cards already chosen SHALL keep their place.

#### Scenario: Opening the dialog
- **WHEN** a manager opens the dialog on a project page
- **THEN** the cards stand under the five section titles in funnel order, and a card is under exactly one title

#### Scenario: The limit
- **WHEN** five cards are chosen
- **THEN** every unchosen card in every section is disabled and says the limit is reached

### Requirement: Every card shows its change against the compared period

A card SHALL show its value for the period and, when the period has a compared period, the change as an arrow and a whole percent, with the earlier value beside it, such as ↑12% было 82. The compared period SHALL be the one the period control names. A card SHALL be green when the change is for the better, red when for the worse, and grey when the change rounds to 0%. A change that rests on fewer than 30 events in either period SHALL keep its colour but be dimmed. A card SHALL show no change when its earlier value is zero or missing, and a card that shows figures in several currencies SHALL show no change. Better SHALL mean higher for Показы, Охват, Клики, Лиды, Результаты, CR клик → лид, CTR, Q лиды, Q результаты, Клиенты, Продажи and ROAS, and lower for Расход, Частота, CPM, CPC, CPL, CPQL and CAC. A rise of a cost SHALL therefore show a red up arrow and a fall of leads a red down arrow. A dimmed change SHALL say in its hint that the data is too small. When there is no compared period, as for Сегодня, a card SHALL show no change.

#### Scenario: Leads fall
- **WHEN** the period holds 71 leads and the compared period 82
- **THEN** the Лиды card shows ↓13% было 82 in red

#### Scenario: Spend rises
- **WHEN** spend is 4 093 now and was 3 650
- **THEN** the Расход card shows ↑12% было 3 650 in red

#### Scenario: Cost rises
- **WHEN** CPL is 57.65 now and was 44.51
- **THEN** the CPL card shows ↑30% было 44,51 in red

#### Scenario: Too little data
- **WHEN** a period holds 8 clients and the compared one 7
- **THEN** the Клиенты card shows its change in green, dimmed, with a hint that fewer than 30 events make it uncertain

#### Scenario: Today
- **WHEN** the period is Сегодня
- **THEN** no card shows a change

### Requirement: Quality and sales figures come from the CRM

Q лиды SHALL count the leads of the project that arrived in the period and now stand in the project's Q column or any column after it, where the member chooses the Q column among the columns of the board after the first and it is Квалифицированный until chosen. Q результаты SHALL show the same count when the campaigns' results are leads and a dash otherwise, and CPQL SHALL be the spend divided by Q лиды. Клиенты SHALL count the leads that arrived in the period and stand in the project's successful column, Продажи SHALL sum their deal amounts, CAC SHALL be the spend divided by Клиенты, and ROAS SHALL be Продажи divided by the spend. The member SHALL mark the successful column in the column menu, at most one per board, and a column named Closed Won SHALL be marked at the release of this change. A project with no successful column SHALL show a dash for Клиенты, CAC, Продажи and ROAS. A card whose divisor is zero SHALL show a dash.

#### Scenario: Qualified leads
- **WHEN** 32 leads of the period stand in Квалифицированный, Целевой or КП and the Q column is Квалифицированный
- **THEN** Q лиды shows 32

#### Scenario: Choosing the Q column
- **WHEN** a member chooses Целевой in the column menu as the column Q leads start from
- **THEN** Q лиды counts the leads in Целевой and every later column, and leads in Квалифицированный no longer count

#### Scenario: No successful column
- **WHEN** the project has no successful column
- **THEN** the Продажи section's cards show a dash
