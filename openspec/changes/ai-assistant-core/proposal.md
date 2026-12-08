## Why

A media buyer opens the dashboard to learn which campaigns are going badly and why. Today they read the tables themselves: they compare periods by eye, check whether a campaign that shows as active still delivers, and check whether leads reach the CRM with the right UTM tags. An assistant that does this reading and states the result in plain words saves that time, and it gives the product a base to grow on. Later changes add help with the service and actions on the user's behalf. This change builds the base and the read-only part.

## What Changes

- Add an assistant module to the API with a streaming chat endpoint. The endpoint runs a Claude tool-use loop and answers from the organization's own data.
- Give the assistant read-only tools that call the existing use cases with the signed-in member's actor. It reaches exactly what that member reaches, and it never writes.
- Open the assistant to agency members and to client members. A client member sees a narrower tool set: no integration status and no integration findings, because the permission matrix keeps integrations from clients. Partners stay out.
- Compute the campaign analysis in code. A set of rules compares each campaign with its previous period and its KPI and returns findings with evidence figures. The model explains and orders the findings and does not calculate them.
- Add CRM diagnostics as tools: lead intake counts, UTM tag coverage, and the status of the ad and website integrations. Tools return aggregates, never names, phones or emails of leads.
- Store conversations and messages per member, and store token usage per organization and day.
- Limit use: a message rate per member and a daily token budget per organization.
- Add a chat panel to the web app, opened from the header, with streaming text and a conversation list.
- Add `ANTHROPIC_API_KEY` and related settings. Without the key the assistant is off and the panel is hidden.
- Update the README line that says AI analysis is out of scope.

Out of scope, each as its own later change: actions on the user's behalf (tasks, members, projects, integrations), the help base with RAG, and Playwright-generated screenshots.

## Capabilities

### New Capabilities

- `assistant-chat`: the chat endpoint, tool-use loop, conversations, limits, privacy rules, availability and the chat panel.
- `assistant-campaign-analysis`: the read tools over campaigns, KPIs and projects, and the rules that turn them into findings.
- `assistant-crm-diagnostics`: the read tools over lead intake, UTM coverage and integration status.

### Modified Capabilities

None. No existing requirement changes.

## Impact

- `apps/api`: new module `assistant` (domain, application, infrastructure, presentation), new Prisma models and one migration, new route mounts and wiring, new config keys, one new dependency (`@anthropic-ai/sdk`). Read-only query methods added to the `leads` and `integrations` modules, exported through their `index.ts`.
- `packages/access-policy`: a new `assistant` resource in the permission matrix.
- `apps/web`: new feature `assistant` and widget `assistant-panel`, header entry point, new keys in `ru.ts` and `en.ts`.
- Deployment: the new dependency needs `docker compose up -d --build --renew-anon-volumes api`. Production needs `ANTHROPIC_API_KEY` in its environment.
- Privacy: the text of a member's question, and figures from their organization, go to the Anthropic API. The privacy policy needs a matching line before release.
- Cost: every message spends tokens. The daily organization budget caps the spend.
