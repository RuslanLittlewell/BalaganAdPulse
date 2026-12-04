## ADDED Requirements

### Requirement: A Meta campaign runs only while one of its ads runs

The Meta import SHALL store an ad set that Meta reports as active or learning as paused when none of its imported ads is active or learning. It SHALL store a campaign that Meta reports as active or learning as paused when none of its ad sets is active or learning after that rule. Every other status SHALL be stored as Meta reports it, and every ad SHALL keep the status Meta reports.

#### Scenario: Every ad paused
- **WHEN** Meta reports a campaign and its ad set as active and the ad set's only ad as paused
- **THEN** the import stores the ad set and the campaign as paused, and the ad as paused

#### Scenario: One ad still running
- **WHEN** an active ad set holds one paused ad and one active ad
- **THEN** the import stores the ad set and its campaign as active

#### Scenario: A campaign without ads
- **WHEN** Meta reports a campaign as active and none of its ad sets holds an ad
- **THEN** the import stores the campaign as paused

#### Scenario: A rejected ad set stays rejected
- **WHEN** Meta reports an ad set as rejected and its ads as paused
- **THEN** the import stores the ad set as rejected
