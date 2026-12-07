# crm-navigation Specification

## Purpose
Give the CRM its own menu column, as Twenty's left menu, so a member moves between leads, organizations and people of the selected board's client without leaving the CRM.

## Requirements

### Requirement: The CRM has its own menu column

Every CRM page SHALL show a menu column on the left of the CRM content, beside the application's main menu. From the top, the column SHALL hold:
- The board picker, as the context. It follows the existing board selection rules: one board per project, with the client's name beside it.
- The sections Лиды, Организации and Люди. Each section shows how many leads the selected board holds, or how many organizations or people the board's client holds.

The section shown SHALL be marked as current. Choosing a section SHALL keep the selected board. On narrow screens the column SHALL collapse into a row of sections above the content.

#### Scenario: Moving to people
- **WHEN** a member on project Сайт's board chooses Люди
- **THEN** the people of Сайт's client are listed, Люди is marked current, and the board picker still names Сайт

#### Scenario: Changing the board from people
- **WHEN** a member viewing Люди picks the board of a project of another client
- **THEN** the list shows that other client's people

### Requirement: Each section has its own address

Лиды SHALL be at `/crm`, Организации at `/crm/companies` and Люди at `/crm/people`. The selected board SHALL be named in the address of each, so a reload or a shared link opens the same section and context. A record open in a side panel SHALL be named in the address as `record` on the organization and people pages, and as `lead` on the leads page. The main menu's CRM entry SHALL stay marked on all three pages.

#### Scenario: Reloading people with a person open
- **WHEN** a member reloads `/crm/people` with a board and a person named in the address
- **THEN** the people of that board's client are listed and the person's panel is open

### Requirement: The CRM can be scoped to campaigns

When the selected board's project has CRM by campaign on, the CRM menu column SHALL show a campaign multi-select directly under the board picker. It SHALL list every campaign of the selected board's project, whatever its status, with running campaigns first and each campaign marked as running or stopped, and an option for all campaigns, which is selected by default. Checking one or more campaigns SHALL limit the leads shown on the board, in the table and in the tasks view, and the lead count of the section Лиды, to leads of the checked campaigns. Picking the all campaigns option SHALL clear the choice. The choice SHALL be kept in the address as one `campaign` parameter per campaign and SHALL be cleared when the board changes. When the project's setting is off, the select SHALL NOT appear and no campaign scope SHALL apply, even if the address names campaigns.

#### Scenario: Choosing a campaign
- **WHEN** a member of a project with CRM by campaign on checks a campaign under the board picker
- **THEN** only that campaign's leads appear in the board, table and tasks views

#### Scenario: Choosing several campaigns
- **WHEN** the member checks a second campaign
- **THEN** the leads of both campaigns appear and the select keeps both checked

#### Scenario: Stopped campaigns are listed
- **WHEN** the board's project has a paused campaign
- **THEN** the campaign select lists it after the running campaigns, marked as stopped, and checking it shows its leads

#### Scenario: Returning to all campaigns
- **WHEN** the member picks the all campaigns option
- **THEN** every lead of the board is shown again

#### Scenario: Campaigns in the address
- **WHEN** a member opens the CRM with two `campaign` parameters in the address
- **THEN** the leads of those two campaigns are shown and both are checked in the select

#### Scenario: Changing the board
- **WHEN** the member chooses another board while campaigns are checked
- **THEN** the campaign select shows all campaigns for the new board

#### Scenario: Preference off
- **WHEN** the project's CRM by campaign setting is off
- **THEN** the CRM menu column has no campaign select

### Requirement: CRM by campaign is a setting of the project

Each project SHALL have a CRM by campaign setting, off by default. The CRM header SHALL show a
switch labelled CRM по кампаниям directly to the right of the Интеграции button, for members who
may manage the selected board's columns, when a board is selected. The switch SHALL show the
setting of the selected board's project and SHALL save a change at once, for every member of that
project. Members who may not manage the board's columns SHALL NOT see the switch, and a request
from them to change the setting SHALL be refused. A change SHALL be recorded in the audit trail
with the project. When saving fails, the switch SHALL return to the stored setting and the member
SHALL be told.

#### Scenario: Turning it on
- **WHEN** a manager turns on CRM по кампаниям while project A's board is selected
- **THEN** the campaign select appears in the CRM menu, and another member who opens project A's board sees it too

#### Scenario: Another project
- **WHEN** CRM by campaign is on for project A and a member selects project B's board
- **THEN** the switch is off and the CRM menu has no campaign select

#### Scenario: A guest
- **WHEN** a guest opens the CRM of a project with CRM by campaign on
- **THEN** the guest sees the campaign select and no switch

#### Scenario: Saving fails
- **WHEN** the server refuses the change
- **THEN** the switch shows the stored setting and an error is shown

### Requirement: The CRM can be scoped to a partner's campaigns

When the selected board's project has CRM by campaign on and at least one partner is bound to a campaign of that project, the CRM menu column SHALL show a partner select directly under the board picker and above the campaign select, to the agency admin, the client admin and managers. It SHALL list, by name, every partner bound to a campaign of the project, and an option Все партнёры. Choosing a partner SHALL check in the campaign select exactly that partner's campaigns of the project, with the same effect on the leads shown as checking them by hand. Picking Все партнёры SHALL clear the campaign choice. The select SHALL show the partner whose campaigns of the project are exactly the checked campaigns, and Все партнёры otherwise. Partners, clients and guests SHALL NOT see the select, and it SHALL NOT appear when the project has no partner or CRM by campaign is off.

#### Scenario: Choosing a partner
- **WHEN** an admin opens the CRM of a project with CRM by campaign on and chooses the partner Дилер Север, who is bound to campaigns Окна Север and Двери Север of the project
- **THEN** the campaign select has exactly Окна Север and Двери Север checked and only their leads are shown

#### Scenario: Back to every partner
- **WHEN** the admin picks Все партнёры
- **THEN** no campaign is checked and every lead of the board is shown

#### Scenario: Checking campaigns by hand
- **WHEN** a partner was chosen and the member checks one more campaign
- **THEN** the partner select shows Все партнёры and the leads of all checked campaigns are shown

#### Scenario: A project without partners
- **WHEN** no partner is bound to a campaign of the project
- **THEN** the CRM menu column has no partner select

#### Scenario: A partner opens the CRM
- **WHEN** a partner opens the CRM of a project with CRM by campaign on
- **THEN** no partner select is shown
