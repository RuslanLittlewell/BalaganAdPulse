## ADDED Requirements

### Requirement: A Marquiz integration belongs to the project

A Marquiz webhook SHALL have one address per project, which carries the project's website
key and no campaign. A request to an address that names a campaign after the key SHALL be
answered 404 and SHALL NOT create a lead. A lead from the webhook SHALL reach a campaign only
through its UTM tags, by the rules that link every website lead to a campaign and to an ad, and
SHALL have no campaign when the tags name none.

The Marquiz tab of the CRM integrations window SHALL show the project address and nothing
else to choose from, whether or not the project is worked by campaign.

#### Scenario: The project address
- **WHEN** Marquiz posts a submission with `utm_campaign=spring` to the project address
- **THEN** the lead is linked to the project's campaign Spring and carries `utm_campaign=spring`

#### Scenario: A submission without tags
- **WHEN** Marquiz posts a submission without UTM tags to the project address
- **THEN** the lead is created without a campaign

#### Scenario: A campaign address
- **WHEN** a request arrives at the Marquiz address followed by a campaign id
- **THEN** it is answered 404 and no lead is created

#### Scenario: The Marquiz tab with CRM by campaign on
- **WHEN** a manager opens the Marquiz tab of a project with CRM by campaign on
- **THEN** the tab shows the project address and a copy button, with no campaign select
