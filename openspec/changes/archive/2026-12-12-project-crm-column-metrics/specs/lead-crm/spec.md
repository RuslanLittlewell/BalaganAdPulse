## MODIFIED Requirements

### Requirement: The dashboard project table offers CRM stage columns
The dashboard's project table column chooser SHALL offer the columns Лид (Новый), Квал. лид, Целевой лид and КП, counting the fixed stages `NEW`, `QUALIFIED`, `TARGET` and `PROPOSAL` in that order, after the advertising figures. They SHALL be hidden until a member turns them on, and the member's choice SHALL be remembered with the table's other visible columns. A choice saved while the columns were named Лид (Квалифицированный), Лид (Целевой) and Лид (КП) SHALL keep applying to Квал. лид, Целевой лид and КП. Each cell SHALL show the period lead count of that project and stage for the dashboard's selected period, and 0 when there are none. Changing the period SHALL update the counts.

#### Scenario: Turning a stage column on
- **WHEN** a member turns on Целевой лид in the dashboard project table
- **THEN** each project row shows how many of its leads that arrived in the selected period are now in Целевой

#### Scenario: Hidden by default
- **WHEN** a member who never changed the dashboard project table's columns opens the dashboard
- **THEN** the four CRM stage columns are offered in the column chooser but not shown

#### Scenario: Remembered choice
- **WHEN** a member turns on КП and later returns to the dashboard
- **THEN** the КП column is still shown

#### Scenario: A choice saved under the earlier names
- **WHEN** a member turned on Лид (Целевой) before the columns were renamed and opens the dashboard afterwards
- **THEN** the Целевой лид column is shown

#### Scenario: Other tables
- **WHEN** a member opens the column chooser of a project's campaign table
- **THEN** it offers the project's own CRM board columns, as the performance table columns describe, and not these four

## ADDED Requirements

### Requirement: Period lead counts per campaign, ad set and ad include custom columns

The API's board stage counts SHALL report, for an inclusive `from`/`to` range of calendar days, how many leads of one project arrived within the range and now sit in each fixed stage and in each custom column of that project, for every campaign, ad set and ad the leads are attributed to. A lead SHALL be counted in the one stage or column that holds it. Arrival, UTC days, reachability and the refusal of a missing, malformed or reversed range SHALL follow the project counts. A response SHALL carry campaign, ad set and ad ids, stage names, column ids and counts only, never lead contact data. A custom column without leads in the range SHALL report no entry, and a reader SHALL take that as zero.

#### Scenario: A lead in a custom column
- **WHEN** a lead of one campaign, created in the range, sits in the custom column Closed Won
- **THEN** that campaign's counts show one lead for the id of Closed Won, and no fixed stage counts it

#### Scenario: Fixed stages as before
- **WHEN** a lead of one campaign, created in the range, sits in КП
- **THEN** that campaign's counts show one lead for `PROPOSAL`, as before

#### Scenario: Counts roll up
- **WHEN** two ads of one ad set each hold one lead in Closed Won
- **THEN** the ad set's counts show two leads for Closed Won and each ad's counts show one

#### Scenario: A lead without a campaign
- **WHEN** a lead of the project has no campaign and no ad
- **THEN** no campaign, ad set or ad counts it

#### Scenario: Unreachable boards
- **WHEN** a member whose grant does not cover the project requests its board stage counts
- **THEN** the API answers as it does for any board the member cannot reach
