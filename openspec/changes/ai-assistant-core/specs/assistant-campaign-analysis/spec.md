## Purpose

The assistant tells a member which campaigns go badly and why. The API computes the findings with fixed rules over real figures, and the model only explains and orders them. This capability covers the read tools over projects, campaigns and KPIs and the rules that produce findings.

## ADDED Requirements

### Requirement: The assistant lists the member's projects

A tool SHALL list the projects the member reaches, each with its id, name, client name, channels connected and whether a KPI is set for the current month.

#### Scenario: Listing projects
- **WHEN** the assistant lists projects for a manager who reaches two clients with three projects in all
- **THEN** the result holds the three projects and no other

### Requirement: Campaign figures cover a period and the one before it

A tool SHALL return, for one project the member reaches, each campaign's channel, status, spend, impressions, clicks, results, cost per result, CTR and frequency for a period, and the same figures for the previous period of equal length. The default period SHALL be the last 7 days ending yesterday. A period SHALL be at most 92 days. Money SHALL cross as a string with four decimals together with its currency code. Figures in different currencies SHALL NOT be added together.

#### Scenario: The default period
- **WHEN** the assistant asks for a project's campaigns with no period on 2026-12-06
- **THEN** the period is 2026-11-29 to 2026-12-05 and the previous period is 2026-11-22 to 2026-11-28

#### Scenario: A period that is too long
- **WHEN** the assistant asks for a 120-day period
- **THEN** the tool answers a validation error naming the 92-day limit

#### Scenario: Two currencies
- **WHEN** a project's campaigns spend in two currencies
- **THEN** the result keeps each campaign's currency and offers no combined spend

### Requirement: Findings come from fixed rules

An analysis tool SHALL return findings from these rules, each applied per campaign over the period:

- A campaign that is active and has spent nothing in the last 3 days of the period gives a finding of kind `NOT_SPENDING`, severity high.
- A campaign that spent in at least 3 days of the period and produced no results gives `SPEND_WITHOUT_RESULTS`, severity high.
- A campaign whose cost per result is more than 30 percent above the previous period, with at least 5 results in each period, gives `COST_RISING`, severity medium, or high when the rise is more than 60 percent.
- A campaign whose CTR is more than 30 percent below the previous period, with at least 1,000 impressions in each period, gives `CTR_FALLING`, severity medium.
- A campaign whose frequency is above 3 gives `FREQUENCY_HIGH`, severity low.
- A campaign whose project KPI is behind its target by the same standing the dashboard shows gives `KPI_BEHIND`, severity high when the standing is behind and medium when it is close.

A rule that needs a previous period SHALL be skipped when the previous period has no figures, and the result SHALL say which comparison was skipped.

#### Scenario: Cost per result rises
- **WHEN** a campaign's cost per result goes from 10.00 to 14.00 with 8 results in each period
- **THEN** the analysis holds a `COST_RISING` finding of medium severity for it

#### Scenario: Cost per result rises sharply
- **WHEN** a campaign's cost per result goes from 10.00 to 17.00 with 8 results in each period
- **THEN** the finding is high severity

#### Scenario: Too few results to compare
- **WHEN** cost per result goes from 10.00 to 20.00 but the previous period has 3 results
- **THEN** no `COST_RISING` finding is made

#### Scenario: An active campaign that spends nothing
- **WHEN** an active campaign has no spend on the last 3 days of the period
- **THEN** the analysis holds a `NOT_SPENDING` finding of high severity

#### Scenario: A campaign with no previous period
- **WHEN** a campaign started inside the period
- **THEN** its comparison rules are skipped and the result says the comparison was skipped

#### Scenario: A healthy campaign
- **WHEN** no rule matches a campaign
- **THEN** the analysis holds no finding for it

### Requirement: Every finding carries its evidence

A finding SHALL hold its kind, severity, the campaign's id and name, the project id, and the figures the rule used: the value in the period, the value in the previous period where the rule compares, and the threshold crossed. The model SHALL receive these figures with the finding.

#### Scenario: A finding's evidence
- **WHEN** the analysis returns a `CTR_FALLING` finding
- **THEN** it holds the CTR of both periods, the percentage change and the 30 percent threshold

### Requirement: Findings are ordered and capped

An analysis SHALL order findings by severity, high first, and within a severity by the campaign's spend in the period, largest first. A result SHALL hold at most 25 findings and SHALL state how many more matched.

#### Scenario: Ordering
- **WHEN** a high finding on a small campaign and a medium finding on a large one match
- **THEN** the high finding comes first

#### Scenario: The cap
- **WHEN** 40 findings match
- **THEN** the result holds 25 and says that 15 more matched

### Requirement: A summary covers every project the member reaches

A tool SHALL return the findings of every project the member reaches, grouped by project, with the project's spend and result count for the period. A project with no findings SHALL be counted and not listed.

#### Scenario: A weekly summary
- **WHEN** a member asks what is going badly this week across their projects
- **THEN** the assistant receives the findings of each reached project and the number of projects with none

### Requirement: A client's analysis holds campaign findings only

When the member is a client, the analysis SHALL hold the campaign findings of the projects the member reaches and SHALL NOT hold any finding that comes from an integration or the CRM setup.

#### Scenario: A client's weekly summary
- **WHEN** a `CLIENT_ADMIN` member asks what is going badly this week
- **THEN** the assistant receives the campaign findings of their own client's projects and no import or tagging finding

### Requirement: The assistant states only causes the findings support

The assistant SHALL name a cause of a problem only when a finding or a figure it received supports it. Any other explanation SHALL be marked as a guess. The assistant SHALL quote the figures from the findings and SHALL NOT calculate new ones. When it received no findings for a question, it SHALL say what it checked and that nothing matched.

#### Scenario: A supported cause
- **WHEN** the findings show CTR falling and frequency above 3 on one campaign
- **THEN** the answer ties the CTR drop to the high frequency and quotes both figures

#### Scenario: An unsupported cause
- **WHEN** a member asks why leads fell and no finding explains it
- **THEN** the assistant says no finding explains it and offers possible causes marked as guesses

#### Scenario: A quiet week
- **WHEN** no rule matches in any project
- **THEN** the assistant lists the checks it ran and says nothing needs attention
