# performance-table-columns Specification

## Purpose
TBD - created by archiving change table-column-resize-and-reorder. Update Purpose after archive.

## Requirements

### Requirement: Every column can be resized

Every column of a performance table SHALL offer a resize handle on its header, operable by
dragging and by the arrow keys, and SHALL NOT shrink below a minimum width. Resizing SHALL move
only the column's right edge: its left edge and the columns to its left SHALL stay where they are,
and the columns to its right SHALL keep their widths. The chosen width SHALL be remembered per
table and per column.

#### Scenario: Widening a figure column
- **WHEN** a member drags the handle of the Расход column to the right
- **THEN** the column widens and keeps that width the next time the table is shown

#### Scenario: Resizing by keyboard
- **WHEN** a member focuses a column's resize handle and presses the right arrow
- **THEN** the column widens by a step, and the left arrow narrows it by a step

#### Scenario: The minimum width
- **WHEN** a member narrows a column past its minimum
- **THEN** the column stays at its minimum width

#### Scenario: Another table
- **WHEN** a member has widened a column in one table
- **THEN** the same column in a different table keeps its own width

#### Scenario: One edge moves
- **WHEN** a member drags the handle of the CPL column to the right
- **THEN** CPL widens by the distance dragged and no other column changes width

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

### Requirement: The name column is always shown

Every performance table SHALL always show its name column — campaign, project, ad set or
ad — pinned first. The column chooser SHALL NOT offer it, and a choice saved before this
rule that hid it SHALL be shown with the name column restored. At least one figure column
SHALL remain beside it.

#### Scenario: The chooser
- **WHEN** a member opens a table's column chooser
- **THEN** it lists the figure columns only, and not the name column

#### Scenario: A choice that hid the name
- **WHEN** a member's saved column choice left out the name column
- **THEN** the table shows the name column with the rest of that choice

#### Scenario: Keeping a figure
- **WHEN** a member turns off every figure column but one
- **THEN** the last one cannot be turned off

### Requirement: Each advertising account keeps its own column layout

A project's campaign table SHALL remember its visible columns, their order and their widths for
each advertising account apart, under the account chosen in its account tabs, and a campaign's ad
set table SHALL remember them for the campaign's account. A table without an account SHALL keep one
layout as before. The first time an account's table is shown, its layout SHALL start as a copy of
the layout the table had before layouts were kept per account; later changes SHALL apply to that
account alone.

#### Scenario: Two accounts
- **WHEN** a member hides the CPL column on the first account's tab and opens the second account's tab
- **THEN** the second account's table still shows CPL

#### Scenario: Coming back
- **WHEN** the member returns to the first account's tab
- **THEN** CPL is still hidden there

#### Scenario: An account seen for the first time
- **WHEN** a member who had narrowed the Показы column before opens an account's tab for the first time
- **THEN** Показы has the narrowed width there too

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

### Requirement: The column chooser can be searched

The column chooser of every performance table SHALL open with a search field at its top, and
the field SHALL hold the focus. Typing SHALL narrow the listed columns to those whose name
contains the typed text, ignoring letter case and surrounding spaces; an empty field SHALL list
every column the chooser offers. When no column matches, the chooser SHALL say Ничего не
найдено and list no column. Typing SHALL keep the focus in the field and SHALL NOT move it to a
column whose name starts with the typed letter. The down arrow SHALL move the focus from the
field to the first listed column that can be changed. Turning a listed column on or off SHALL
keep the chooser open with the same text. Closing the chooser SHALL clear the text. The rule
that at least one figure column stays shown SHALL apply to the narrowed list as to the full one.

#### Scenario: Narrowing the list
- **WHEN** a member opens a table's column chooser and types cp
- **THEN** CPC, CPM and CPL are listed and Расход and Показы are not

#### Scenario: Letter case and spaces
- **WHEN** a member types " РАС " into the search field
- **THEN** Расход is listed

#### Scenario: Nothing matches
- **WHEN** a member types a text no column name contains
- **THEN** no column is listed and the chooser says Ничего не найдено

#### Scenario: Typing stays in the field
- **WHEN** a member opens the chooser and types Р
- **THEN** the search field holds Р and keeps the focus

#### Scenario: Turning a found column on
- **WHEN** a member types квал and turns on Квал. лид
- **THEN** the Квал. лид column is shown, and the chooser stays open with квал in the field

#### Scenario: Moving to the list by keyboard
- **WHEN** a member types cp and presses the down arrow
- **THEN** CPC receives the focus

#### Scenario: Opening again
- **WHEN** a member types cp, closes the chooser and opens it again
- **THEN** the search field is empty and every column is listed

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

### Requirement: Tables offer a column for each CRM board column

A project's campaign table, and the ad set and ad tables under a campaign, SHALL offer in their column chooser one column for each CRM board column of the project when the CRM module is on: the four fixed stages Новый, Квалифицированный, Целевой and КП, and every custom column of the board, in the board's order. Each column SHALL carry the name the project's board gives it and SHALL belong to Качество · CRM. A cell SHALL show how many leads attributed to the row arrived in the selected period and now sit in that board column, and 0 when there are none; the total row SHALL show the sum of the rows listed. Changing the period SHALL update the counts. These columns SHALL be hidden until a member turns them on, and the choice, order and width SHALL be remembered with the table's other columns. A saved layout that names a board column which no longer exists SHALL be applied without it. Renaming a board column SHALL rename its table column, and a column added to the board SHALL appear in the chooser, hidden. The dashboard's project table SHALL keep its four fixed stage columns.

#### Scenario: A project with its own columns
- **WHEN** a member opens the campaign table of Gealan, whose board holds Opportunity, Quote Sent, Closed Won and Closed Lost beside Новый and Квалифицированный
- **THEN** the column chooser offers Новый, Квалифицированный, Opportunity, Quote Sent, Closed Won and Closed Lost under Качество · CRM

#### Scenario: Counting leads of a campaign
- **WHEN** a member turns on Closed Won and a campaign has three leads from the period in that column
- **THEN** the campaign's row shows 3 under Closed Won and the total row shows the sum of the listed campaigns

#### Scenario: Hidden by default
- **WHEN** a member who never changed the table's columns opens a project's campaign table
- **THEN** the board's columns are offered in the chooser and none is shown

#### Scenario: A column removed from the board
- **WHEN** a member had turned on Closed Lost and the board's owner then deletes that column
- **THEN** the table opens without it and shows the rest of the member's choice

#### Scenario: A renamed stage
- **WHEN** the board renames КП to Quote Sent
- **THEN** the table's chooser and header read Quote Sent for that column

#### Scenario: The CRM module is off
- **WHEN** a project's organization has the CRM module off
- **THEN** the tables offer no board column

#### Scenario: Ad set and ad tables
- **WHEN** a member opens a campaign and turns on Closed Won in its ad set table
- **THEN** each ad set row shows the leads from the period attributed to its ads that now sit in Closed Won

#### Scenario: A shared project page
- **WHEN** a visitor opens a project's share link and the organization has the CRM module
- **THEN** the campaign, ad set and ad tables offer the same board columns under the same names as for a member
