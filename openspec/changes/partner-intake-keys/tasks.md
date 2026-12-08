## 1. Data and key lookup

- [x] 1.1 Add the `partner_intake_key` model and its migration, with the relation to `Membership`
- [x] 1.2 Resolve a key to a project key or a partner key in `findLive`, returning the partner membership id for the second kind
- [x] 1.3 Add the partner key repository: find, create, rotate, set sites, remove, list by project

## 2. Intake and management

- [x] 2.1 Pass the partner's campaign ids to lead intake and link by `utm_campaign` inside that list, falling back to the first campaign by name
- [x] 2.2 Add partner key use cases with reach, the `partner` right and audit entries
- [x] 2.3 Add the HTTP routes under `/projects/:id` and their OpenAPI description
- [x] 2.4 Refuse a key whose partner is inactive or holds no campaign

## 3. Interface

- [x] 3.1 Add the partner key queries and mutations to the website-leads API module
- [x] 3.2 Show a block per partner on the Marquiz tab and the website tab, with the Russian and English copy in `ru.ts` and `en.ts`

## 4. Tests

- [x] 4.1 Integration tests of intake with a partner key: campaign by tag, fallback, other partner's tag, refused after rotate and after removal
- [x] 4.2 Integration tests of the management routes: roles, reach, audit, the end of access
- [x] 4.3 Logic tests of the web query and mutation hooks
