## Context

The block Интеграции (`MetaIntegration`) lists `GET /api/projects/:id/integrations` connections as
cards, plus the Search Console and Analytics sites from the SEO list, and owns the flows for adding
and editing a connection. A connection carries `status` (QUEUED, RUNNING, SUCCESS, ERROR,
AUTH_REQUIRED), `lastSuccessAt`, `lastError`, and for Meta leads `leads.status`
(WAITING, OK, ACCESS_REQUIRED, ERROR) and `leads.lastSuccessAt`. The ad import runs once a day.
See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- Show the freshness and health of every source in one row, and raise failures above the metrics.

**Non-Goals:**

- TikTok: the application has no TikTok connection, so no chip exists for it. It gets a chip when
  its integration is built.
- Changing how imports are scheduled or retried.

## Decisions

- The API returns `health: { state: "GREEN" | "YELLOW" | "RED", reason: string | null }` on every
  connection and site. The thresholds live in one domain function, so the web only draws it.
  Deriving it in the web was rejected because the spend and lead comparison needs project data.
- One threshold of 6 hours applies to ad data and to leads, so a member sees that the numbers may
  be out of date. Ads import once a day, so a source is yellow for most of the day until the
  import runs more often or the member presses Обновить. The yellow dot is meant to say exactly
  that, and it never raises the warning strip.
- Spend without leads looks at the last three whole days: the source spent in each of them, and
  neither its Meta lead rows nor CRM leads attributed to its campaigns arrived. Projects that
  never receive leads from the source are therefore yellow only while they spend, which is the
  warning the brief asks for.
- The reason is a code (`TOKEN`, `ACCESS`, `STALE`, `LEADS_STALE`, `NO_LEADS`, `ERROR`) that the web
  maps to Russian and English copy.
- The chip, popup and strip are new components. The popup reuses the existing Обновить call, the
  connection forms behind API and Переподключить, and the add flow behind + Источник, so no
  connection logic is rewritten. Переподключить opens the form of the same source, as the answer
  to the open question settled.
- The old block's cards, hint and provider dialog are removed once the row replaces them.

## Risks / Trade-offs

- [Yellow from spend without leads on projects that quietly have no leads] → It names its reason
  in the popup, and it never raises the strip, which is reserved for red.
- [A source updates while its popup is open] → The popup reads the same cached list as the chip, so
  both change together.
