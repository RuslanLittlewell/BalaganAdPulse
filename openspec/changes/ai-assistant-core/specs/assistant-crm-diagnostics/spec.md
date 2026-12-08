## Purpose

The assistant checks whether leads reach the CRM and whether they can be tied to an ad campaign, and reports the state of a project's integrations. This capability covers the read tools over lead intake, UTM coverage and integration status, and the findings they add to the project analysis.

## ADDED Requirements

### Requirement: Lead intake is counted by origin

A tool SHALL return, for one project the member reaches and a period, the number of leads created by each origin (Meta, website, import, manual) and the same counts for the previous period of equal length.

#### Scenario: Counting by origin
- **WHEN** a project received 12 Meta leads and 7 website leads this week and 9 and 10 last week
- **THEN** the result holds those four counts with their origins and periods

#### Scenario: A project the member does not reach
- **WHEN** the tool is asked about a project outside the member's access
- **THEN** it answers not found

#### Scenario: A client counts their leads
- **WHEN** a `CLIENT` member asks how many leads their project received this week
- **THEN** the tool answers with the counts for their own client's project

### Requirement: UTM coverage is measured on website leads

A tool SHALL return, for a project and period, how many website leads arrived, how many carry both `utm_term` and `utm_content`, and how many are linked to a campaign. A website lead SHALL count as tagged only when both tags are non-empty.

#### Scenario: Partly tagged leads
- **WHEN** 20 website leads arrived, 15 with both tags and 5 with none, and 12 are linked to a campaign
- **THEN** the result holds 20 leads, 15 tagged, 12 linked

#### Scenario: No website leads
- **WHEN** a project received no website leads in the period
- **THEN** the result holds zero leads and no coverage share

### Requirement: Integration status is reported without secrets

A tool available only to roles that may read integrations SHALL return, for a project, each ad integration's provider, account id, status, last successful import time, last import error text, whether lead import is on, lead import status, last lead import time and last lead import error text, and whether the project has a website key and how many sites it allows. The status SHALL be the one the project page shows. The result SHALL NOT hold a token, an encrypted credential or the website key itself.

#### Scenario: A failing integration
- **WHEN** a Meta integration's last import failed with a token error
- **THEN** the result holds the status, the time of the last success and the error text, and no token

#### Scenario: A project with a website key
- **WHEN** a project has a website key allowing two sites
- **THEN** the result says a key exists and that it allows two sites, and does not hold the key

#### Scenario: A project with no integration
- **WHEN** a project has no integration
- **THEN** the result lists none and says so

### Requirement: The project analysis adds CRM findings

For a member whose role may read integrations, the analysis of a project SHALL add these findings to those of its campaigns:

- A project whose lead import the project page's source health shows as failed (red) or stale (yellow) gives `LEAD_IMPORT_FAILING`, severity high.
- A project whose ads report results in the period while no Meta lead reached the CRM gives `LEADS_NOT_ARRIVING`, severity high, when lead import is on.
- A project whose website leads in the period are less than 80 percent tagged, with at least 10 website leads, gives `UNTAGGED_WEBSITE_LEADS`, severity medium.
- A project whose ad import the project page's source health shows as failed (red) or stale (yellow) gives `AD_IMPORT_FAILING`, severity high.

Each finding SHALL carry its evidence figures, as the campaign findings do.

#### Scenario: Leads stop arriving
- **WHEN** a project's Meta campaigns report 14 results this week, lead import is on and the CRM received no Meta lead
- **THEN** the analysis holds a `LEADS_NOT_ARRIVING` finding with 14 results and 0 leads

#### Scenario: Poorly tagged leads
- **WHEN** 30 website leads arrived and 18 carry both tags
- **THEN** the analysis holds an `UNTAGGED_WEBSITE_LEADS` finding showing 60 percent tagged

#### Scenario: Too few website leads
- **WHEN** 6 website leads arrived and none is tagged
- **THEN** no `UNTAGGED_WEBSITE_LEADS` finding is made

#### Scenario: A stale import
- **WHEN** an integration's last successful import is older than the staleness window the project page uses, so the page shows it yellow
- **THEN** the analysis holds an `AD_IMPORT_FAILING` finding with the time of that import and the reason the page gives

#### Scenario: A failed lead import
- **WHEN** a project's lead import ended with an error and the page shows it red
- **THEN** the analysis holds a `LEAD_IMPORT_FAILING` finding with the error text

#### Scenario: A healthy project
- **WHEN** the page shows both imports green or flags only missing leads
- **THEN** the analysis holds no import finding for the project

#### Scenario: A client's analysis
- **WHEN** a `CLIENT` member asks for the analysis of their project while its import is failing
- **THEN** the analysis holds no import or tagging finding
