## ADDED Requirements

### Requirement: Performance tables show the click to lead rate

Every performance table SHALL offer a CR в заявку column with the row's leads as a percentage of
its clicks, derived from the row's sums as the CR card derives it, and a dash when the row has no
clicks. The total row SHALL derive it from the totals. It SHALL be shown by default, and a member
who chose columns before it existed SHALL see it once and may then hide it.

#### Scenario: A campaign's rate
- **WHEN** a campaign has 1302 clicks and 44 leads in the period
- **THEN** its CR в заявку cell shows 3,38%

#### Scenario: No clicks
- **WHEN** a campaign has no clicks in the period
- **THEN** its CR в заявку cell shows a dash

### Requirement: Campaign and project tables show CRM figures

When the organization's CRM module is on, a project's campaign table SHALL offer the columns Q
лиды, CPQL, Клиенты, CAC, Продажи and ROAS for each campaign, and the dashboard's project table
SHALL offer them for each project, for the selected period. They SHALL be computed as the summary
cards compute them: Q лиды from the project's Q column, CPQL as spend per Q лид, Клиенты and
Продажи from the project's success column, CAC as spend per client and ROAS as sales divided by
spend. A cell SHALL show a dash when its figure cannot be computed: CPQL without a Q лид, CAC
without a client, ROAS without spend, and Клиенты, CAC, Продажи and ROAS when the project's board
has no success column. Money SHALL be shown in the row's currency. The total row of a project's
campaign table SHALL sum the CRM figures of the campaigns it lists and derive CPQL, CAC and ROAS
from those sums. The columns SHALL be shown by default, and a member who chose columns before they
existed SHALL see them once and may then hide them. With the CRM module off, no table SHALL offer
them, and no performance table SHALL offer ROAS.

#### Scenario: A campaign's CRM figures
- **WHEN** a campaign spent 2410 $ and brought 21 Q лиды, 6 clients and 9300 $ of sales in the period
- **THEN** its row shows Q лиды 21, CPQL 114,76 $, Клиенты 6, CAC 401,67 $, Продажи 9 300 $ and ROAS 3,86

#### Scenario: A board without a success column
- **WHEN** a project's board has no success column
- **THEN** its campaign table shows Q лиды and CPQL, and dashes under Клиенты, CAC, Продажи and ROAS

#### Scenario: The CRM module off
- **WHEN** an organization without the CRM module opens a project's campaign table
- **THEN** the table offers no Качество · CRM or Продажи · CRM columns and no ROAS

#### Scenario: A campaign page
- **WHEN** a member opens a campaign's ad set table
- **THEN** it offers no ROAS column

## MODIFIED Requirements

### Requirement: A project's campaign table shows running campaigns first or alone

A project's campaign table SHALL offer a «Только активные» switch, which SHALL be on
whenever a project is opened and SHALL NOT be remembered between projects or visits.
A campaign SHALL count as running when it is active or learning, as its indicator
counts it.

While the switch is on, the table SHALL list only running campaigns. While it is off, the
table SHALL list every campaign, running ones above the rest. In either case campaigns
SHALL keep their existing order among themselves. The switch SHALL narrow the campaigns
of the chosen advertising account when they are split by account.

The table's total row SHALL total the campaigns the table lists: their measured figures
summed, and every ratio derived from those sums as a project's total derives it. A
project with campaigns of which none is running SHALL, with the switch on, say that no
campaign is running rather than that the project has none.

#### Scenario: Opening a project

- **WHEN** a member opens a project whose campaigns are partly running
- **THEN** the switch is on and the table lists only the running campaigns, in their
  existing order, with a total row of those campaigns

#### Scenario: Turning the switch off

- **WHEN** a member turns the switch off
- **THEN** every campaign is listed, running ones first, and the total row totals them all

#### Scenario: Opening another project

- **WHEN** a member who turned the switch off opens another project
- **THEN** the switch is on again

#### Scenario: A learning campaign

- **WHEN** a campaign is learning
- **THEN** it is listed with the switch on

#### Scenario: Nothing running

- **WHEN** a project's campaigns are all paused or ended and the switch is on
- **THEN** the table says no campaign is running

#### Scenario: A total of the listed campaigns

- **WHEN** the table lists campaigns that spent 200 with 10 leads and 800 with 10 leads
- **THEN** the total row shows a spend of 1000 and a CPL of 50, not the average of the
  campaigns' CPL
