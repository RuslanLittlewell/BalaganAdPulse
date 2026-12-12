## MODIFIED Requirements

### Requirement: Figure columns are grouped by funnel stage

Every performance table SHALL draw its header in two rows and place each figure column in a
group named in the first row above the columns it spans: Охват for Показы, Охват, Частота and
CPM; Клики for Клики, CTR and CPC; Лиды for Лиды, CPL, CR в заявку, Результаты, Цена результата
and the result type columns; Качество · CRM for Q лиды, CPQL and, in the dashboard's project
table, the CRM stage columns; Продажи · CRM for Клиенты, CAC, Продажи and ROAS; Этапы CRM for
the columns of a project's CRM board, as the tables of a project and of a campaign offer them.
Выполнение KPI and Расход SHALL belong to no group and stand before the groups in that order,
their names spanning both header rows. The groups SHALL follow in that order. A group SHALL span
only its shown columns, and a group with no shown column SHALL NOT be drawn. A vertical line
SHALL separate the name column from the figures and each group from the next, in the header,
every row and the total row. Grouping SHALL NOT change which columns a member sees.

#### Scenario: The default table
- **WHEN** a member who never changed the columns opens a project's campaign table with the CRM module on
- **THEN** Расход stands alone after the name, followed by Охват, Клики, Лиды, Качество · CRM and Продажи · CRM, each over its columns, and no Этапы CRM group is drawn

#### Scenario: A hidden column
- **WHEN** a member hides Частота
- **THEN** Охват spans Показы, Охват and CPM

#### Scenario: A whole group hidden
- **WHEN** a member hides Клики, CTR and CPC
- **THEN** no Клики group is drawn and Охват is followed by Лиды

#### Scenario: A saved choice
- **WHEN** a member who had hidden CPM and shown Квал. лид opens the table after the change
- **THEN** CPM is still hidden and Квал. лид is shown under Качество · CRM

#### Scenario: Board columns in their own group
- **WHEN** a member turns on Opportunity and Closed Won in a project's campaign table
- **THEN** a group Этапы CRM follows Продажи · CRM and spans Opportunity and Closed Won

### Requirement: Tables offer a column for each CRM board column

A project's campaign table, and the ad set and ad tables under a campaign, SHALL offer in their column chooser one column for each CRM board column of the project when the CRM module is on: the four fixed stages Новый, Квалифицированный, Целевой and КП, and every custom column of the board, in the board's order. Each column SHALL carry the name the project's board gives it and SHALL belong to Этапы CRM. A cell SHALL show how many leads attributed to the row arrived in the selected period and now sit in that board column, and 0 when there are none; the total row SHALL show the sum of the rows listed. Changing the period SHALL update the counts. These columns SHALL be hidden until a member turns them on, and the choice, order and width SHALL be remembered with the table's other columns. A saved layout that names a board column which no longer exists SHALL be applied without it. Renaming a board column SHALL rename its table column, and a column added to the board SHALL appear in the chooser, hidden. The dashboard's project table SHALL keep its four fixed stage columns.

#### Scenario: A project with its own columns
- **WHEN** a member opens the campaign table of Gealan, whose board holds Opportunity, Quote Sent, Closed Won and Closed Lost beside Новый and Квалифицированный
- **THEN** the column chooser offers Новый, Квалифицированный, Opportunity, Quote Sent, Closed Won and Closed Lost under Этапы CRM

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

## ADDED Requirements

### Requirement: Tables offer a cost for each CRM board column

A project's campaign table, and the ad set and ad tables under a campaign, SHALL offer in their
column chooser, for every CRM board column of the project, a column «Цена: <column name>» in
Этапы CRM beside the column that counts the leads of that board column. Every board column of
the project SHALL be offered, the four fixed stages and every custom column, whether or not its
count column is shown. A cell SHALL show the spend of the row in the selected period divided by
the number of leads the row has in that board column, in the project's currency, and — when that
number is 0 or the spend is not known. The total row SHALL divide the total spend by the total
number of leads it counts. A cost column SHALL be hidden until a member turns it on, and its
choice, order and width SHALL be remembered with the table's other columns. Renaming a board
column SHALL rename its cost column. A saved choice that names the cost of a board column which
no longer exists SHALL be applied without it. The count columns SHALL keep the choice, order and
width a member saved for them, now under Этапы CRM. An order saved before the groups moved
SHALL apply within each group.

#### Scenario: What an event costs
- **WHEN** a campaign spent 300 $ in the period and has 3 leads in Opportunity, and a member turns on Цена: Opportunity
- **THEN** the campaign's row shows 100 $ under that column

#### Scenario: No leads in the column
- **WHEN** a campaign has no lead in Quote Sent and a member turns on Цена: Quote Sent
- **THEN** the campaign's row shows —

#### Scenario: The total row
- **WHEN** two listed campaigns spent 300 $ and 100 $ and hold 3 and 1 leads in Closed Won
- **THEN** the total row shows 100 $ under Цена: Closed Won

#### Scenario: A column that is not shown
- **WHEN** a member has not turned on the count of Closed Lost
- **THEN** the chooser still offers Цена: Closed Lost, and turning it on shows its cost without the count

#### Scenario: Hidden by default
- **WHEN** a member who never changed the table's columns opens a project's campaign table
- **THEN** the chooser lists the cost columns under Этапы CRM and none is shown

#### Scenario: Saved counts keep their place
- **WHEN** a member had turned on Closed Won, made it wide and moved it before this change
- **THEN** Closed Won is shown under Этапы CRM with that width and order within the group

#### Scenario: A renamed board column
- **WHEN** the board renames КП to Quote Sent
- **THEN** its cost column reads Цена: Quote Sent

#### Scenario: A shared project page
- **WHEN** a visitor opens a project's share link and the organization has the CRM module
- **THEN** the tables offer the same count and cost columns as for a member

#### Scenario: The dashboard
- **WHEN** a member opens the dashboard's project table column chooser
- **THEN** it offers the four fixed stage columns as before and no cost column
