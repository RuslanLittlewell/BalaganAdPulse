## ADDED Requirements

### Requirement: Website and imported leads are linked to the ad their tags name

A lead that arrived from a website, a Marquiz quiz or a table import SHALL be linked to the ad of its board's project whose external ID appears as a whole number in one of the lead's UTM tags: source, medium, campaign, content or term. A lead that names no campaign SHALL also be linked to the campaign that holds that ad. A lead that names a campaign SHALL only be linked to an ad of that campaign. When the tags name several different ads of the project, the lead SHALL be linked to none of them. A lead already linked to an ad SHALL keep it, and an ad of another project SHALL never be linked.

The link SHALL be made when the lead arrives and again after every advertising import of the project, so that a lead whose ad was not imported yet is linked once an import brings the ad in, without member action. Leads created by a member SHALL be left alone.

#### Scenario: The ad ID in utm_term
- **WHEN** a website lead with no campaign arrives with `utm_term=120248687922910485` and the project holds an ad with that external ID in campaign "Весна"
- **THEN** the lead is linked to that ad and to "Весна"

#### Scenario: The ad imported later
- **WHEN** a table import brings a lead whose `utm_content` holds an ad ID the project does not hold yet, and a later advertising import brings that ad
- **THEN** the lead is linked to the ad after that import and its board updates without a reload

#### Scenario: The ad of another campaign
- **WHEN** a quiz lead bound to campaign "Весна" carries the ID of an ad of campaign "Осень"
- **THEN** the lead stays in "Весна" and is linked to no ad

#### Scenario: Several ads named
- **WHEN** a lead's tags hold the IDs of two different ads of the project
- **THEN** the lead is linked to no ad

#### Scenario: A partner's campaign
- **WHEN** a lead with no campaign is linked through its ad to the campaign a partner works on
- **THEN** that partner sees it as a lead of the campaign and partners of other campaigns no longer see it

### Requirement: Website and imported leads show the creative of their ad

The Информация tab of a lead that arrived from a website, a Marquiz quiz or a table import SHALL name the ad the lead is linked to and SHALL offer that ad's creative preview, showing the creatives as the campaign drill-down shows them. A lead linked to no ad SHALL show neither.

#### Scenario: Viewing the creative of a website lead
- **WHEN** a member opens Информация of a website lead linked to an ad and chooses the preview
- **THEN** the ad's creatives are shown

#### Scenario: A lead without an ad
- **WHEN** a member opens Информация of an imported lead whose tags name no ad of the project
- **THEN** the tab shows the tags and offers no creative preview
