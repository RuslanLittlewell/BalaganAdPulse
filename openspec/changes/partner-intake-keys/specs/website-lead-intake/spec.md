## MODIFIED Requirements

### Requirement: A project has one website key

An administrator or manager who can manage a project SHALL be able to create, rotate and remove the project's website key and edit the list of sites allowed to use it. A project SHALL have at most one project key. Partners of the project MAY have keys of their own, which belong to the partner and not to the project key. The key SHALL be visible to members who may manage it, together with a ready script tag. Rotating SHALL stop the previous key at once. Each change SHALL be recorded in the audit log. Members without the right SHALL NOT see the key.

#### Scenario: Creating the key
- **WHEN** a manager creates the key for a project without one
- **THEN** the project shows the key, the script tag and an empty list of allowed sites

#### Scenario: Rotating the key
- **WHEN** a manager rotates the key
- **THEN** leads sent with the old key are refused and the new key works

#### Scenario: A member without the right
- **WHEN** a member who may not manage the project opens it
- **THEN** no key or script tag is shown

#### Scenario: A partner key beside the project key
- **WHEN** a project has its key and a partner of the project has a key
- **THEN** rotating the project key leaves the partner's key working

### Requirement: A Marquiz integration belongs to the project

A Marquiz webhook SHALL have one address per key, and the address SHALL carry the key and no campaign. The project's key identifies the project, and a partner's key identifies the partner and its campaigns. A request to an address that names a campaign after the key SHALL be answered 404 and SHALL NOT create a lead. A lead from the project's address SHALL reach a campaign only through its UTM tags, by the rules that link every website lead to a campaign and to an ad, and SHALL have no campaign when the tags name none. A lead from a partner's address SHALL name a campaign of the partner.

The Marquiz tab of the CRM integrations window SHALL show the project address and nothing
else to choose from, whether or not the project is worked by campaign, followed by the partners' addresses for a reader who may manage them.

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
