## Context

`GraphProvider.snapshot` reads three lists (`act_<id>/campaigns`, `/adsets`, `/ads`) and three
levels of daily Insights. The import job then refuses the whole snapshot with `INVALID_DATA` when a
figure row names an object missing from the lists, or when an ad set or ad names a parent missing
from them. Meta leaves archived and deleted objects out of the lists by default, while Insights
keeps reporting their figures. See proposal.md for the incident.

Facts checked against the Graph API on 2026-11-30 with the Арена Авто token:

- `GET /<id>?fields=…` returns an archived ad with `effective_status: ARCHIVED` and its parent ID.
- `GET /?ids=a,b` answers 500 with "The ids query parameter is deprecated in v26.0+", so a batch
  lookup across objects is no longer available.
- A list filtered by ID returns archived objects only when `effective_status` names `ARCHIVED`, and
  answers 400 ("Requests for deleted objects aren't supported on this endpoint") when it names
  `DELETED`.
- An unknown or unreadable ID answers 400 with code 100, which the provider already classifies as
  `INVALID_DATA`.

## Goals / Non-Goals

**Goals:**

- An archived or deleted object with figures in the window no longer blocks the account's import.
- When an import still fails, the server log shows which connection and which row caused it.

**Non-Goals:**

- Refreshing the status of objects imported earlier that were archived later and have no figures
  in the window. They keep their last imported status, as they do today.
- Importing archived objects that have no figures in the window.
- Any change to the Google Ads import, which filters its lists and its figures the same way.

## Decisions

### Read missing objects one by one by ID

After the lists and the figures are fetched, the provider collects the IDs that the figures or the
parent links name but the lists leave out, and reads each with `GET /<id>` using the same fields
as its list. The order is ads, then ad sets, then campaigns, so the parent of a recovered ad is
looked up in the next step. The response goes through the same row check and status map as a list
row, so `ARCHIVED` and `DELETED` become `ENDED`.

Alternatives considered:

- Ask the lists for every status except `DELETED`. This imports every archived object in the
  account, including old ones that never showed up in the project, and still misses deleted
  objects.
- Filter the lists by the missing IDs with `effective_status` naming `ARCHIVED`. One request per
  50 IDs, but it cannot return deleted objects, so the one-by-one read is still needed for them.
- Drop figure rows that name unknown objects. Simple, but the archived ad's spend would vanish
  from its ad set and ad views while still counted at campaign level.

The one-by-one read costs one request per missing object. Accounts archive a handful of objects
with recent delivery, and the import already runs within a 15-minute limit with a 30-second limit
per request.

### Leave out what Meta refuses to describe

A lookup that fails with `INVALID_DATA` (Meta's code 100 for an unreadable object, or a response
that fails the row check) marks that ID as refused. `TOKEN`, `PROVIDER` and `CONFIGURATION` errors
still fail the import, so a lapsed token or a Meta outage keeps its current retry and
re-authorization behavior. After the lookups, the provider removes ad sets whose campaign is still
unknown, ads whose ad set is still unknown and figure rows whose object is still unknown, then
logs the account and the IDs it removed.

Failing the import instead would freeze the account until the day leaves the window, which is the
behavior this change removes. The import job keeps its own checks, so a snapshot that still names
an unknown object fails as before.

### Name the connection and the cause in failure logs

The import worker's failure line gains the connection ID. The import job's checks and the
provider's row checks pass a short detail naming the level and the external ID, such as
`ad metrics name unknown ad 52542554380317`. `lastError` keeps storing only the code, so nothing
new reaches the interface.

## Risks / Trade-offs

- [An account with many recently archived objects makes many lookups] → Each lookup is one small
  request with the import's timeout and abort signal. If it ever matters, the archived-only
  filtered list can serve archived objects in batches of 50.
- [A refused object's figures are missing from the project] → Only objects Meta will not return
  by ID are affected. The log line names them so a member can be told.
- [An error code that the classifier maps to `INVALID_DATA` could hide a broader fault] → A broad
  fault also shows in the list and Insights requests, which still fail the import.

## Migration Plan

No schema change. Deploy the API. The next daily run of Арена Авто, or a manual refresh, reimports
2026-10-31 to the day before, which covers the days it missed since 2026-11-16. Rolling back
restores the previous behavior, and the imported archived objects stay as ended.
