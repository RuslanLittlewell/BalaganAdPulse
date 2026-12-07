## ADDED Requirements

### Requirement: A project keeps its KPIs per month

A project SHALL keep its list of KPIs for each calendar month, months counted in the application's time zone. Saving the project's KPIs SHALL replace the list of the current month only, and the list of every earlier month SHALL stay as it was. The list of a month SHALL be the one saved for that month or, when none was saved for it, the one of the latest earlier month that has one. A month before the first saved list SHALL hold no KPIs. The KPIs a project held before this change SHALL count as its list for every month since the project was created. Reading a project's KPIs SHALL accept a month and answer the list of that month, and the current month's list when no month is named; a month that is not a valid calendar month SHALL be refused with 400.

#### Scenario: Changing the target keeps last month
- **WHEN** a project held 150 leads in November and a manager saves 165 leads on 3 December
- **THEN** the project's list for December is 165 leads and its list for November is still 150 leads

#### Scenario: A month without changes
- **WHEN** a manager saved 150 leads in October and nothing in November
- **THEN** the project's list for November is 150 leads

#### Scenario: Before the first list
- **WHEN** a project created in November first gets a KPI in December
- **THEN** its list for November is empty

#### Scenario: Existing KPIs
- **WHEN** a project created in March held 60 leads before this change
- **THEN** its list for every month from March on is 60 leads until a manager saves another

#### Scenario: Reading a month
- **WHEN** a member reads a project's KPIs for 2026-11
- **THEN** the API answers the list of November

#### Scenario: An invalid month
- **WHEN** a member reads a project's KPIs for 2026-13
- **THEN** the API responds 400

### Requirement: A period is measured against the KPIs of the month it ends in

Every place that measures a project against its KPIs for a period SHALL use the project's KPIs of the month the period's last day falls in: the project page's summary, the dashboard's gauge, the Важная информация panel, the dashboard's project table, the project list's markers and the Telegram summary. The projects summary SHALL return, for each project, the KPIs of the month its range ends in. The check that every KPI of a project is met in the current month SHALL use the current month's KPIs.

#### Scenario: Looking back at November
- **WHEN** a project held 150 leads in November, holds 165 leads in December, and a member picks all of November
- **THEN** the project page, the dashboard and the project list measure November against 150 leads

#### Scenario: A period across two months
- **WHEN** the period runs from 25 November to 3 December
- **THEN** it is measured against the December KPIs

#### Scenario: No KPI that month
- **WHEN** a project had no KPI in October and a member picks all of October
- **THEN** the project counts as having no KPI for that period

### Requirement: Only the current month's KPIs are edited

The project's KPI dialog SHALL edit the current month's KPIs. A project KPI tile of a period that ends in an earlier month SHALL show that month's KPIs and offer no control to change them, and a summary without a KPI for that month SHALL say that no target is set without offering to set one.

#### Scenario: A past period
- **WHEN** a manager picks all of November on a project
- **THEN** its KPI tiles show the November KPIs without the edit control

#### Scenario: The current month
- **WHEN** the manager picks the last seven days and today is 3 December
- **THEN** the tiles show the December KPIs with the edit control, and saving changes December only

### Requirement: A project KPI tile shows the previous month

A project KPI tile SHALL add a line Прошлый месяц for the calendar month before the month the period ends in, when that month held a KPI with the same metric, the same result type, the same account and, for a KPI set by hand, the same name. The line SHALL measure the whole previous month against that month's own KPI and show its figure, its target and its percentage: for a monthly metric or a KPI set by hand as «120 из 150 · 80%», for any other metric as «18 ₽ · план 20 ₽ · 111%». The tile SHALL show no line when the previous month held no such KPI or its figure is not measured. The organization's and campaigns' KPI tiles SHALL show no line.

#### Scenario: A higher target this month
- **WHEN** a project's December KPI is 165 leads, its November KPI was 150 leads, and November recorded 120 leads
- **THEN** its December tile reads Прошлый месяц: 120 из 150 · 80%

#### Scenario: A ratio metric
- **WHEN** a project's KPI is a CPL of 20 in both months and November's CPL was 18
- **THEN** its tile reads Прошлый месяц: 18 ₽ · план 20 ₽ · 111%

#### Scenario: A new KPI
- **WHEN** a project's December KPI is a CPL of 20 and November held only a leads KPI
- **THEN** its CPL tile shows no previous month line

## MODIFIED Requirements

### Requirement: The KPI tile shows the goal against the figure
The KPI tile SHALL name the level's metric and show the actual figure for the period, the target for the period, the percentage achieved and a progress indicator, exposing whether the KPI is exceeded, met, not met or not measurable. For a monthly metric and a KPI set by hand, the figure SHALL be followed by the goal for the whole months the period touches, as «17 из 165»; for any other metric the figure SHALL stand alone. Below the progress indicator the tile SHALL write the target for the period and the percentage, as «План 39 · 44%». A KPI SHALL be exceeded when the actual figure is strictly better than the period target, and met when it equals it. The percentage SHALL be actual over target, or target over actual for metrics that are better lower. The progress indicator SHALL be coloured by the zones of the project list: green from 90%, yellow from 70% up to 90%, red below 70%. A ratio with no measured value SHALL be not measurable rather than zero. The tile SHALL write a status only when the KPI is met, as Выполнено, or exceeded, as Выполнено+; it SHALL write no status when the KPI is not met or not measurable. While the KPI is exceeded, the progress indicator SHALL be animated, except for members who ask their system to reduce motion. Without a KPI, the tile SHALL say that no target is set and, for members allowed to change it, offer to set one. Members allowed to change the KPI SHALL be able to open a dialog from the tile to choose the metric and target, see whether the target is monthly or applies as it is, save it, or clear it.

#### Scenario: A KPI being exceeded
- **WHEN** a project with a KPI of 60 leads a month recorded 45 leads in half of September
- **THEN** the tile shows 45 из 60, План 30 · 150%, the status Выполнено+ and an animated green progress indicator

#### Scenario: A KPI met exactly
- **WHEN** the same project recorded 30 leads in half of September
- **THEN** the tile shows 100% and the status Выполнено, with a green progress indicator that is not animated

#### Scenario: Far behind
- **WHEN** a project with a KPI of 165 leads a month recorded 17 leads against a period plan of 39
- **THEN** the tile shows 17 из 165, План 39 · 44% and a red progress indicator

#### Scenario: A KPI falling behind
- **WHEN** a campaign's KPI is a CPL of 20 and its CPL for the period is 25
- **THEN** the tile shows 25 ₽ without a goal after it, План 20 ₽ · 80%, a yellow progress indicator and no status

#### Scenario: No target yet
- **WHEN** a manager views a project without a KPI
- **THEN** the tile says no target is set and offers Задать цель

#### Scenario: A reader
- **WHEN** a guest views a project with a KPI
- **THEN** the tile shows the KPI without controls to change it

#### Scenario: Not measurable
- **WHEN** a campaign's KPI is a CPL target and the period has no leads
- **THEN** the tile shows no figure, no progress indicator and no status
