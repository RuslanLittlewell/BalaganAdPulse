# meta-project-integration Specification

## Purpose

Connect a project's Meta advertising account so its campaign hierarchy and daily performance stay current through server-side imports.

## Requirements

### Requirement: Project connection and credential protection

The system SHALL let an agency member whose role may manage integrations connect one or more Meta accounts to a reachable project, each as its own connection, using a numeric Account ID with an optional `act_` prefix and an access token. Customers SHALL NOT manage integrations, even on projects they may edit. Credentials MUST be validated against Meta before replacing an existing connection, encrypted at rest, and excluded from read responses, logs, audit events and browser persistent storage. Connection reads SHALL require the integration permission and project reach. Unknown or unreachable projects SHALL return 404. An account SHALL be connected to a project at most once; connecting it again SHALL be refused with 409. Every connection of a project SHALL bill in the same currency: an account billed in another currency than an existing connection of the project SHALL be refused. Connecting an account SHALL give the project the account's currency. When the project already holds imported figures in a different currency, the connection SHALL be refused and the existing connection, currency and figures SHALL remain unchanged.

#### Scenario: Connect an account
- **WHEN** an authorized member submits a valid account and token
- **THEN** the connection is saved and an initial import is queued
- **AND** the response contains connection metadata but no token

#### Scenario: Reject invalid credentials
- **WHEN** Meta rejects replacement credentials
- **THEN** the existing connection remains unchanged and the user receives a safe error

#### Scenario: Restricted access
- **WHEN** a member without the integration permission, including a client who may edit the project, requests integration settings on a reachable project
- **THEN** the server returns 403 without credentials or configuration details

#### Scenario: The project takes the account's currency
- **WHEN** an account billed in USD is connected to a project with no figures
- **THEN** the project's currency becomes USD, whatever it was before

#### Scenario: Figures in another currency
- **WHEN** an account billed in USD is connected to a project holding figures imported in EUR
- **THEN** the connection is refused with a currency error and nothing changes

#### Scenario: A second account
- **WHEN** an authorized member connects a second Meta account billed in the project's currency
- **THEN** both connections are listed for the project and each imports its own campaigns into it

#### Scenario: The same account twice
- **WHEN** a member connects an account the project is already connected to
- **THEN** the API responds 409 and the existing connection is unchanged

#### Scenario: A second account in another currency
- **WHEN** a member connects an account billed in EUR to a project whose existing connection bills in USD
- **THEN** the connection is refused with a currency error and nothing changes

### Requirement: Idempotent advertising import

The server SHALL import campaigns, ad sets, ads and daily spend, impressions, reach, clicks, conversions, results and revenue into the connected project using all result pages. The initial and subsequent imports SHALL refresh the last 30 completed days in the account's timezone. Daily metrics SHALL be requested separately at each hierarchy level to preserve non-additive reach. Conversions SHALL use Meta's aggregate `lead` action, and revenue SHALL use aggregate `purchase` action values, with missing values zero and no summation of overlapping aliases. Results SHALL use Meta's `results` field — the figure Ads Manager shows as Results, counted towards the goal each ad set is optimised for — summing the default-attribution value of every indicator the row reports, with a missing field zero and a fractional value rounded to the nearest whole result. Imported data MUST retain external identifiers. When Meta reports figures for a campaign, ad set or ad that the account's campaign, ad set or ad list leaves out, such as an archived or deleted one, the import SHALL read that object and every parent the lists leave out from Meta by identifier and import them with their figures, an archived or deleted object as ended. When Meta refuses to describe such an object, the import SHALL leave out that object, the objects under it and their figures, SHALL import the rest of the account, and SHALL record the left-out identifiers in the server log. Currency mismatch with the project SHALL prevent import and be explained without silently converting amounts. The import SHALL NOT read or copy creatives; those are fetched when an ad's preview is first opened.

#### Scenario: Repeat import
- **WHEN** the same account is synchronized twice
- **THEN** existing imported entities and daily metrics are updated without duplicates
- **AND** unrelated manual data and older history remain intact

#### Scenario: Incomplete provider response
- **WHEN** any required page fails or contains invalid data
- **THEN** no partial import is published and the previous successful data remains readable

#### Scenario: Existing external identifier belongs elsewhere
- **WHEN** a campaign external identifier already belongs to a different project
- **THEN** the import fails with a generic conflict without moving data or disclosing the other project

#### Scenario: Creatives stay out of the import
- **WHEN** an account is synchronized
- **THEN** no creative is read or copied, and the hierarchy and metrics are imported on their own

#### Scenario: Results follow the optimisation goal
- **WHEN** a campaign optimised for replies reports 56 started conversations as its results and 2 `lead` actions for a day
- **THEN** that day is imported with 56 results and 2 conversions

#### Scenario: A day with no results
- **WHEN** a row carries no `results` field
- **THEN** the day is imported with zero results

#### Scenario: An ad archived after it delivered
- **WHEN** an ad showed impressions on a day inside the refreshed window and was archived afterwards, so the account's ad list leaves it out
- **THEN** the import succeeds, the ad is imported as ended under its ad set, and its figures for that day are imported

#### Scenario: An archived ad set with its ad
- **WHEN** an archived ad set and its archived ad both have figures inside the refreshed window and the lists leave both out
- **THEN** both are imported as ended with their figures, the ad under the ad set and the ad set under its campaign

#### Scenario: An object Meta refuses to describe
- **WHEN** Meta reports figures for an ad but refuses to return that ad by its identifier
- **THEN** the rest of the account is imported, and that ad and its figures are left out

### Requirement: Manual refresh and visible status

The project interface SHALL provide Russian-language connection controls, a manual refresh action, last successful synchronization time and safe failure feedback. While an import is queued or running, the refresh control SHALL show activity and SHALL NOT accept another request. When nothing has failed, the panel SHALL show its heading but SHALL NOT show schedule text or a status line naming the synchronization state, account or currency; failure feedback SHALL appear only while the failure applies. Manual refresh SHALL require the integration permission and reach. Each connection SHALL have its own panel, refresh control and status. Concurrent requests SHALL result in at most one active import per connection. Successful completion SHALL refresh the displayed campaign data and summaries.

#### Scenario: Request refresh
- **WHEN** an authorized member clicks refresh on a connected project
- **THEN** a server-side import is queued and the refresh control shows activity, followed by updated data and a new last successful synchronization time or an actionable error

#### Scenario: Expired token
- **WHEN** Meta rejects a saved token during import
- **THEN** the interface requests token replacement while retaining previously imported data

#### Scenario: Healthy connection
- **WHEN** a member opens a project whose last import succeeded
- **THEN** the panel shows its heading and the last successful synchronization time, and no schedule, status, account or currency text

### Requirement: Daily morning synchronization

Connected projects SHALL synchronize every day at 08:00 Europe/Warsaw, respecting daylight saving time. Scheduling SHALL persist across process restarts, recover overdue work after downtime, and avoid concurrent imports across server instances. Transient failures SHALL receive bounded retries; credential failures SHALL wait for token replacement or explicit manual retry.

#### Scenario: Daily run after a restart
- **WHEN** the server starts after a connected project's daily run became due
- **THEN** it claims and processes the overdue import once, with the next daily run scheduled for the next local morning

#### Scenario: Competing workers
- **WHEN** two server instances see the same due project
- **THEN** only one owns the import and only its current ownership permits committing results

### Requirement: Disconnect without data loss

An authorized member SHALL be able to disconnect one account, delete its saved credential and stop its future imports while retaining previously imported data and leaving the project's other connections untouched. In-flight work MUST NOT commit after disconnect or credential replacement.

#### Scenario: Disconnect during import
- **WHEN** a member disconnects while a provider request is pending
- **THEN** its eventual response cannot update project data or recreate the connection

#### Scenario: Disconnecting one of two accounts
- **WHEN** a member disconnects one of a project's two connections
- **THEN** the other connection keeps importing, and the campaigns of both remain

### Requirement: Adding an integration offers the providers

Next to a project's integration panels, a member who may manage integrations SHALL find an
add control drawn with a dashed border. Choosing it SHALL open a window listing Meta,
Google, Search Console, Yandex, TikTok and GPT. Meta, Google, Search Console and Yandex SHALL be
selectable; the others SHALL be shown as not yet available. Choosing Meta SHALL open the Meta
connection form for a new connection; choosing Google SHALL start connecting a Google Ads
account; choosing Search Console SHALL start connecting a Search Console site; choosing Yandex
SHALL start connecting a Yandex Direct account.
A member who may not manage integrations SHALL see no add control.

#### Scenario: Choosing a provider
- **WHEN** an authorized member activates the add control
- **THEN** a window lists Meta, Google, Search Console, Yandex, TikTok and GPT, and Meta, Google, Search Console and Yandex can be chosen

#### Scenario: Connecting Meta from the window
- **WHEN** the member chooses Meta
- **THEN** an empty Meta connection form opens, and submitting it adds a new connection beside the existing ones

#### Scenario: Connecting Google from the window
- **WHEN** the member chooses Google
- **THEN** Google sign-in starts for a new connection on this project

#### Scenario: Connecting Search Console from the window
- **WHEN** the member chooses Search Console
- **THEN** Google sign-in for Search Console starts, and after it the member chooses one of the sites it reaches

#### Scenario: Connecting Yandex from the window
- **WHEN** the member chooses Yandex
- **THEN** Yandex sign-in starts for a new connection on this project

#### Scenario: No add control without the permission
- **WHEN** a member without the integration permission opens a project
- **THEN** no add control is shown

### Requirement: Campaigns are switched by connection in tabs

When a project has a connection, campaigns imported from an advertising account, a KPI naming
an account, or a connected site, tabs SHALL appear above the campaign table: one per account,
named by its provider and account, and then one per connected site, named SEO · and the site.
Tabs SHALL be sized to their names rather than the table's width. There SHALL be no tab
combining the accounts. The first tab SHALL be chosen when the project opens for the first
time, and afterwards the tab the member last chose on that project SHALL be chosen, also after
the member returns from a campaign, as long as it is still one of the project's tabs. With more
than one account, the chosen account's tab SHALL switch the project's one summary above to the
figures of the campaigns imported from its account and to its KPIs, and the campaign table to
only its campaigns, with a totals row of those campaigns; no other summary SHALL be added. With
a single account its one tab SHALL be shown, the summary SHALL show the project, and the table
SHALL list every campaign with their totals. Site tabs SHALL NOT count as accounts for these
rules. Choosing a site's tab SHALL switch the summary above to the site's search tiles and
replace the KPI strip, the running-only switch and the campaign table with the site's SEO view.
With no account and no site, no tabs SHALL be shown.

#### Scenario: Two accounts
- **WHEN** a member opens a project whose campaigns come from two Meta accounts
- **THEN** tabs Meta · first account and Meta · second account appear above the table, the first is chosen, and no Все tab is offered

#### Scenario: Switching to an account
- **WHEN** the member chooses an account's tab
- **THEN** the summary above shows that account's figures and KPIs, and the table lists only its campaigns with a totals row of those campaigns

#### Scenario: Coming back from a campaign
- **WHEN** the member chooses the second account, opens one of its campaigns and returns to the project
- **THEN** the second account's tab is chosen and its campaigns are listed

#### Scenario: Another project
- **WHEN** the member chose the second account on one project and opens a different project
- **THEN** that project's first account is chosen

#### Scenario: A remembered account that is gone
- **WHEN** the account the member chose is no longer among the project's accounts
- **THEN** the first account is chosen

#### Scenario: One account
- **WHEN** a project has a single connection and its campaigns come from it
- **THEN** its one tab is shown, the summary shows the project, and the table lists every campaign with their totals

#### Scenario: An account named only by a KPI
- **WHEN** a project's campaigns come from one account and a KPI names another
- **THEN** a tab is shown for each of the two accounts

#### Scenario: No account
- **WHEN** a project has no connection, no imported campaigns and no KPI naming an account
- **THEN** no tabs are shown

#### Scenario: An account and a site
- **WHEN** a project has one Meta account and the connected site site.ru
- **THEN** tabs Meta · account and SEO · site.ru are shown, and the Meta tab's summary shows the project

#### Scenario: Choosing the site
- **WHEN** the member chooses SEO · site.ru
- **THEN** the summary shows the site's search tiles, the campaign table gives way to the site's SEO view, and the tab is still chosen when the member comes back to the project

### Requirement: Providers are shown as tiles with their logos
The window that adds an integration SHALL show each provider as a square tile holding the
provider's logo above its name, laid out in a grid. Meta SHALL carry the Meta logo, Google the
Google Ads logo, Search Console the Search Console logo, TikTok the TikTok logo; Yandex SHALL
carry a Я mark and GPT a neutral icon until official marks are added. A tile's accessible name
SHALL be the provider's name, the logo SHALL be hidden from assistive technology, and a provider
not yet available SHALL keep its tile, disabled and marked Скоро. Logos SHALL be part of the
application, so opening the window makes no request to another host.

#### Scenario: Recognising a provider
- **WHEN** an authorized member opens the window for adding an integration
- **THEN** Meta, Google, Search Console, Yandex, TikTok and GPT appear as square tiles, each with its logo above its name

#### Scenario: A provider not yet available
- **WHEN** the window is open
- **THEN** the TikTok tile shows its logo, says Скоро and cannot be chosen

### Requirement: Connection panels are titled by logo and product
Each connection's panel SHALL be titled by its provider's logo followed by the product's
name: the Meta logo and Facebook Ads for a Meta connection, the Google Ads logo and
Google Ads for a Google connection, the Search Console logo and Google Search Console for a
site connection, the Я mark and Яндекс Директ for a Yandex connection. The logo SHALL be hidden
from assistive technology, so the panel and its heading are named by the product alone.

#### Scenario: A Meta connection
- **WHEN** a member who manages integrations opens a project with a Meta connection
- **THEN** its panel is titled by the Meta logo and Facebook Ads, and is named Facebook Ads

#### Scenario: A Google connection
- **WHEN** the project also has a Google connection
- **THEN** that panel is titled by the Google Ads logo and Google Ads

#### Scenario: A site connection
- **WHEN** the project also has a connected site
- **THEN** that panel is titled by the Search Console logo and Google Search Console

#### Scenario: A Yandex connection
- **WHEN** the project also has a Yandex connection
- **THEN** that panel is titled by the Я mark and Яндекс Директ, and is named Яндекс Директ

### Requirement: The connections block is titled
A project page's block of advertising connections SHALL open with a second-level heading,
Интеграции, styled like the other section titles of the page. The heading SHALL be shown
exactly when the block is: a member who may not manage integrations sees neither.

#### Scenario: A member who manages integrations
- **WHEN** a manager opens a project page
- **THEN** the connections and the control to add one sit under the heading Интеграции

#### Scenario: A guest
- **WHEN** a guest opens a project page
- **THEN** no Интеграции heading is shown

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
