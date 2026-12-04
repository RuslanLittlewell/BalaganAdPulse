## 1. Policy

- [x] 1.1 Add `'wasm-unsafe-eval'` to the `script-src` of the policy `createProtectiveHeaders` sends, leaving the documentation page policy as it is
- [x] 1.2 Update the protective headers test: the app's `script-src` carries `'wasm-unsafe-eval'` and neither `'unsafe-inline'` nor `'unsafe-eval'`
- [x] 1.3 Run `npm test` green
- [ ] 1.4 Deploy and download a report PDF on prod
