## ADDED Requirements

### Requirement: Figure columns are grouped by funnel stage

Every performance table SHALL draw its header in two rows and place each figure column in a
group named in the first row above the columns it spans: Охват for Показы, Охват, Частота and
CPM; Клики for Клики, CTR and CPC; Лиды for Лиды, CPL, CR в заявку, Результаты, Цена результата
and the result type columns; Качество · CRM for Q лиды, CPQL and the CRM stage columns; Продажи ·
CRM for Клиенты, CAC, Продажи and ROAS. Выполнение KPI and Расход SHALL belong to no group and
stand before the groups in that order, their names spanning both header rows. The groups SHALL follow in that
order. A group SHALL span only its shown columns, and a group with no shown column SHALL NOT be
drawn. A vertical line SHALL separate the name column from the figures and each group from the
next, in the header, every row and the total row. Grouping SHALL NOT change which columns a
member sees.

#### Scenario: The default table
- **WHEN** a member who never changed the columns opens a project's campaign table with the CRM module on
- **THEN** Расход stands alone after the name, followed by Охват, Клики, Лиды, Качество · CRM and Продажи · CRM, each over its columns

#### Scenario: A hidden column
- **WHEN** a member hides Частота
- **THEN** Охват spans Показы, Охват and CPM

#### Scenario: A whole group hidden
- **WHEN** a member hides Клики, CTR and CPC
- **THEN** no Клики group is drawn and Охват is followed by Лиды

#### Scenario: A saved choice
- **WHEN** a member who had hidden CPM and shown Квал. лид opens the table after the change
- **THEN** CPM is still hidden and Квал. лид is shown under Качество · CRM

### Requirement: The column chooser opens above the table

The column chooser of every performance table SHALL open from a «Колонки» button above the
table, at the right end of the row that holds the table's account tabs and its «Только активные»
switch where the page has them, and not from the table's header. The button SHALL show the
number of figure columns shown. The chooser SHALL list the columns under the names of their
groups, in the groups' order, with the columns that belong to no group first.

#### Scenario: The count
- **WHEN** a table shows 17 figure columns
- **THEN** the button above it reads Колонки 17, and hiding one column makes it read Колонки 16

#### Scenario: The chooser's list
- **WHEN** a member opens the chooser of a project's campaign table
- **THEN** Расход comes first, then the columns of Охват under Охват, of Клики under Клики, and so on

### Requirement: Rows show their KPI and the total counts the rows

In a project's campaign table each campaign's name SHALL carry a coloured stripe on its left with
the campaign's progress against its KPI, in the colours the table used for that progress, and the
campaign's delivery status below the name. The total row SHALL read Итого followed by the number
of campaigns it totals, as «Итого · 3 кампании». A row that opens a page or a preview SHALL end
with a chevron after its last figure.

#### Scenario: A campaign on plan
- **WHEN** a running campaign has met its KPI for the period
- **THEN** its name carries a green stripe and Активна below it

#### Scenario: The total row
- **WHEN** the table lists three campaigns
- **THEN** its total row reads Итого · 3 кампании

## MODIFIED Requirements

### Requirement: Figure columns can be reordered from their header

Hovering or focusing a figure column's header SHALL reveal a control that moves the column
one place to the left and one that moves it one place to the right, among the shown columns of
its group. The name column and the columns that belong to no group SHALL keep their places and
offer neither. The first shown column of a group SHALL offer no move to the left and
the last no move to the right. The order SHALL be remembered per table, and an order saved before
the columns were grouped SHALL apply within each group.

#### Scenario: Moving a column right
- **WHEN** a member chooses move right on the Показы header
- **THEN** Показы swaps places with the column after it in Охват, in the header, every row and
  the totals

#### Scenario: Edges
- **WHEN** a member looks at the controls of CPM, the last shown column of Охват
- **THEN** it offers move left and no move right

#### Scenario: Remembered order
- **WHEN** a member has moved a column and the table is shown again
- **THEN** the columns appear in the order they left them

#### Scenario: A hidden column keeps its place
- **WHEN** a member hides a column and later shows it again
- **THEN** it returns to the place it held in their order

#### Scenario: A column the saved order does not know
- **WHEN** a table gains a column after a member saved their order
- **THEN** the new column appears after the columns of the saved order in its group

#### Scenario: An order saved before groups
- **WHEN** a member had moved CPL before Показы before the columns were grouped
- **THEN** Показы stays in Охват and CPL in Лиды, and their order among the other columns of each group is kept

### Requirement: A wide table scrolls sideways

A performance table SHALL draw every figure column at its chosen width whatever the width of its
container. When the columns together are wider than the container, the table SHALL scroll
sideways, and the name column SHALL stay pinned at its left edge while the figure columns scroll
beneath it. When the columns are narrower than the container, the spare width SHALL be left after
the last column, where the rows' chevrons sit at the right end.

#### Scenario: More columns than room
- **WHEN** a member turns on columns until their chosen widths exceed the container
- **THEN** every column keeps its chosen width and the table scrolls sideways

#### Scenario: Widening past the edge
- **WHEN** the columns fill the container and a member widens the second figure column
- **THEN** the table grows wider and scrolls sideways, and the third column keeps its width

#### Scenario: Spare room
- **WHEN** the chosen widths of the columns are narrower than the container
- **THEN** each column is drawn at its chosen width and the spare room follows the last column
