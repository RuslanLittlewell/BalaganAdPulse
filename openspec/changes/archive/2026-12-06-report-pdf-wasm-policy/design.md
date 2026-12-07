## Context

`createProtectiveHeaders` sets one policy on every response, built by `contentSecurityPolicy(appUrl, scriptSources)`. The documentation page replaces it with the same policy plus the hash of its inline script, and the landing sends its own nonce policy. The web app renders the report PDF with `@react-pdf/renderer` 4.9, whose layout comes from `yoga-layout` 3.2. That package ships only a WebAssembly build, embedded as base64 and compiled with `WebAssembly.instantiate` when the first PDF is rendered. Under `script-src 'self'` the browser refuses the compilation with `CompileError: WebAssembly.instantiate(): ... violates ... "script-src 'self'"`, and `ReportDownload` reports it as a failed download.

## Goals / Non-Goals

**Goals:**
- The report PDF renders again on pages served by the API.

**Non-Goals:**
- Changing the documentation page or landing policies; neither runs WebAssembly.
- Rendering PDFs on the server.

## Decisions

### Allow WebAssembly with `'wasm-unsafe-eval'`

`'wasm-unsafe-eval'` permits compiling and instantiating WebAssembly and nothing else: `eval`, `new Function` and string timers stay blocked. A script that injects WebAssembly still has to run first, and inline and foreign scripts remain forbidden, so the protection against injected scripts does not change.

Alternative: `'unsafe-eval'`. Rejected: it also allows JavaScript `eval`, which the requirement forbids.

Alternative: replace the layout engine or pin an older `@react-pdf` that lays out without WebAssembly. Rejected: the 3.x `yoga-layout` line has no JavaScript build, and pinning would freeze the renderer on an unmaintained version.

Alternative: render the PDF on the server. Rejected for this fix: it moves fonts, pictures and the template into the API and is far larger than a policy change.

### Only the app's policy gains the source

`createProtectiveHeaders` passes `'wasm-unsafe-eval'` to `contentSecurityPolicy`. The documentation page keeps calling it with its own hash and does not gain the source.

## Risks / Trade-offs

- [A browser without `'wasm-unsafe-eval'` support] → It treats the source as unknown and still refuses WebAssembly, as it does today; all current browsers support it.
- [A future dependency could also use WebAssembly] → That is allowed without review; the same scripts-from-own-origin rule still decides which code may load it.

## Migration Plan

Deploy the API. No data change. Rollback is a redeploy of the previous image, which brings the broken download back.
