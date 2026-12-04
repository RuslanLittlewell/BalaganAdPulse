## MODIFIED Requirements

### Requirement: The dashboard project table shows KPI progress

Each project row in the dashboard's project table SHALL carry a mark beside its name coloured
by the project's progress against its KPI for the selected period, in the zones of the project
list, and exposed to assistive technology in words. The table SHALL offer a Выполнение KPI
column with that progress in percent, visible until a member hides it, and a dash for a
project with no KPI or no measured figure. The column SHALL stand first among the figures,
before Расход and outside the groups of figures. The column SHALL be sortable like the others,
with projects without a value always last. The table SHALL have no total row.

#### Scenario: A project on plan
- **WHEN** a project's progress is 95%
- **THEN** its row carries a green mark and its Выполнение KPI cell shows 95%

#### Scenario: A project a little behind
- **WHEN** a project's progress is 80%
- **THEN** its row carries a yellow mark

#### Scenario: A project without a KPI
- **WHEN** a project has no KPI
- **THEN** its row carries a grey mark and its Выполнение KPI cell shows a dash

#### Scenario: Sorting by progress
- **WHEN** a member chooses the Выполнение KPI header
- **THEN** the projects are ordered from the highest progress to the lowest, projects
  without a value last, and choosing it again reverses the order

#### Scenario: The column's place
- **WHEN** a member opens the dashboard
- **THEN** Выполнение KPI is the first figure column, before Расход
