## ADDED Requirements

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
