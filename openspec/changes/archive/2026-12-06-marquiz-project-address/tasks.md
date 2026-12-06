## 1. API

- [x] 1.1 Remove `POST /api/intake/marquiz/:key/:campaignId`, its OpenAPI entry, the `campaignId` field through the intake and `campaignInProject` from the port and the Prisma repository
- [x] 1.2 Update the tests: the campaign-address cases become a 404 with no lead, and a submission with `utm_campaign` at the project address still links to its campaign

## 2. Web

- [x] 2.1 Reduce the Marquiz panel to the project address and stop passing it the CRM by campaign setting and the menu's campaign from the integrations window
- [x] 2.2 Remove the campaign copy from `ru.ts` and `en.ts`
- [x] 2.3 Update or remove the panel tests that cover the campaign mode

## 3. Close

- [x] 3.1 Run `npm test`, the web tests and the type-checks until green
- [x] 3.2 Remove `openspec/changes/marquiz-campaign-webhooks` and run `openspec validate marquiz-project-address --strict`
