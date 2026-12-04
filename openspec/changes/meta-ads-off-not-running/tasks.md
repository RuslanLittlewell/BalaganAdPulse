## 1. Derived delivery in the Meta import

- [x] 1.1 Add a pure rule in the integrations domain that pauses running ad sets without a running ad and running campaigns without a running ad set, and apply it to the Meta snapshot
- [x] 1.2 Add a data migration that applies the rule to the Meta ad sets and campaigns already imported
- [x] 1.3 Cover the rule and the Meta provider snapshot with tests: every ad paused, one ad running, a campaign without ads, a rejected ad set
- [x] 1.4 Run `npm test` and `npm run test:web` green
- [ ] 1.5 Deploy and refresh the Арена Авто import on prod, then check that only campaigns with running ads count as running
