## Why

Meta keeps a campaign and its ad set `ACTIVE` after every ad in them is paused, and Ads Manager shows such a campaign as not delivering. AdPulse copies the campaign's own status, so the project page counts campaigns with every ad paused as running: on Арена Авто five campaigns with paused ads show as active, pass the «only running» filter and get coloured KPI indicators.

## What Changes

- A Meta ad set that Meta reports as active or learning is imported as paused when none of its ads is active or learning.
- A Meta campaign that Meta reports as active or learning is imported as paused when none of its ad sets is running after that rule.
- Ads keep the status Meta reports. Google and Yandex imports are unchanged.
- A one-time data migration applies the same rule to the Meta campaigns and ad sets already imported, so they leave the «only running» list without waiting for the next import.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `meta-project-integration`: the import derives whether a campaign and an ad set run from their ads.

## Impact

- API: `integrations` module, the Meta provider's snapshot and a pure rule in the domain.
- Data: migration `20261204120000_meta_ads_off_not_running` updates existing Meta ad sets and campaigns; later imports keep them right.
