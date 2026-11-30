## 1. Recover objects the Meta lists leave out

- [x] 1.1 In `GraphProvider.snapshot`, read each ad, ad set and campaign that the figures or parent links name but the lists leave out by `GET /<id>`, in the order ads, ad sets, campaigns, through the same row check and status map as a list row
- [x] 1.2 Treat an `INVALID_DATA` lookup as refused, propagate other errors, remove ad sets, ads and figure rows that still name unknown objects, and log the account and the removed IDs
- [x] 1.3 Cover it in `apps/api/test/integrations/provider.test.ts`: an archived ad with figures is imported as ended, an archived ad set is looked up as the parent of an archived ad, a refused ad is left out with its figures, a token error during a lookup fails the snapshot, and an account with nothing missing makes no lookups
- [x] 1.4 Cover the job in `apps/api/test/integrations/jobs.test.ts`: a snapshot with an archived ad and its figures completes and stores the ad as ended with its figures
- [ ] 1.5 Run `npm test` and `npm run test:web` and see them pass

## 2. Make import failures traceable

- [x] 2.1 Pass a detail naming the level and external ID from the import job's data checks and from the provider's row checks
- [x] 2.2 Log the connection ID in the import worker's failure lines
- [x] 2.3 Cover the detail of an unknown object in `jobs.test.ts` and the connection ID in the worker's failure log in `worker.test.ts`
- [ ] 2.4 Run `npm test` and `npm run test:web` and see them pass
