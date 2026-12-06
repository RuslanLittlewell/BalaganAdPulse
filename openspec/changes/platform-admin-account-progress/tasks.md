## 1. Data and presence

- [x] 1.1 Add `lastActiveAt` to `User` and its migration
- [x] 1.2 Store the moment from the presence service on join, on leave and sweep with the exact last-seen time, and on graceful stop for everyone still online; wire the store in the composition root
- [x] 1.3 Expose the registry's current last-seen time for an online person to the platform list
- [x] 1.4 Test the arrival write, no write during a session, the expiry and sign-out moments, the graceful stop, a failed write that leaves the request intact, the unauthenticated request, and that storing the moment leaves the person's `Membership.updatedAt` unchanged

## 2. Platform API

- [x] 2.1 Export an organization-level step function from the onboarding domain and reuse it for the member view
- [x] 2.2 Load the organization facts and the maximum stored moment in grouped queries in the platform registry
- [x] 2.3 Add `onboarding` and `lastActiveAt` to the list record, response schema and OpenAPI entry
- [x] 2.4 Test that `GET /api/auth/me`, the member list and a non-platform caller of the platform list never expose the last activity or the progress
- [x] 2.5 Test progress for a fresh, a started and a single-user organization, the Telegram rule, the maximum across members, a person in two organizations and an online member and the never-active case

## 3. Web

- [x] 3.1 Add the types and dictionary keys to `ru.ts` and `en.ts`
- [x] 3.2 Add the progress and last-activity columns to the organization table
- [x] 3.3 Test the date and progress formatting helpers

## 4. Verify

- [x] 4.1 Run `npm test`
- [ ] 4.2 Open the platform list in a browser and check both columns
