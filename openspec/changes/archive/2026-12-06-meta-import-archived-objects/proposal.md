## Why

Meta's campaign, ad set and ad lists leave out archived and deleted objects, but Insights still
reports their figures. When a member archives an ad that delivered within the last 30 days, the
import finds figures for an ad it does not know, rejects the whole snapshot and stops updating the
account until that day leaves the 30-day window. Арена Авто stopped receiving figures on
2026-11-16 this way, over one ad that showed 5 impressions and spent $0.01 before it was archived.

## What Changes

- When Insights reports figures for a campaign, ad set or ad that the account lists leave out, the
  import reads that object from Meta by its ID and imports it with its figures. An archived or
  deleted object is imported as ended.
- The import also reads the parent ad set and campaign of such an object when the lists leave
  them out.
- When Meta refuses to describe such an object, the import leaves out that object, the objects
  under it and their figures, imports the rest of the account, and logs the account and the IDs it
  left out.
- A failed import logs the connection it belongs to and what was wrong with the data, so the
  failing connection can be found from the server log.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `meta-project-integration`: the advertising import keeps figures of archived and deleted
  objects that delivered inside the refreshed window, instead of failing the account over them.

## Impact

- API: `GraphProvider.snapshot` in the integrations module, the import job's data checks and the
  import worker's failure log. No schema, endpoint or interface change.
- Google Ads imports are unaffected: their lists and figures use the same status filter, so the
  figures never name an object the lists leave out.
- After deployment, the next daily or manual import of an affected account fills in the whole
  30-day window, so Арена Авто gets its figures back from 2026-10-31 on.
