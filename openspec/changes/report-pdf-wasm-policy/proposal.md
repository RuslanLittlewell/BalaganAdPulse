## Why

Since the 2FA release on 22 November, «Скачать PDF» on a report fails in production with only a generic error. The PDF is built in the browser by a layout engine compiled to WebAssembly, and the content security policy added in that release (`script-src 'self'`) forbids the browser to compile WebAssembly. Local development serves pages through Vite, which sends no policy, so the download works there and the regression went unnoticed.

## What Changes

- The content security policy of the app's responses allows WebAssembly compilation (`'wasm-unsafe-eval'` in `script-src`). JavaScript `eval`, inline scripts and scripts from other origins stay forbidden.
- The documentation page and the landing keep their own policies unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `input-safety`: the protective headers requirement allows WebAssembly compilation while still forbidding inline scripts and `eval`.

## Impact

- API: `shared/presentation/protective-headers.ts` and the protective headers test.
- Web: no code change; the report PDF download works again once the API is deployed.
- Browsers: `'wasm-unsafe-eval'` is understood by Chrome 97+, Firefox 102+ and Safari 16+.
