# Help, About, and Bug Reporting

Implemented for 0.4.5, October 31, 2026. This is an application-level feature, independent of stories and M5. Existing continuity work remains in this build. No story migration is required.

## Entry points and behavior

- Native **Help → About Simple RolePlay**: HyperDoughnut Labs identity, tagline, developer contact, runtime version, build identifier/date and Copy Version Information. Privacy and Terms & Support are available offline in expandable sections.
- Native **Help → Submit Bug Report…**: required title and description; category; optional reproduction steps, expected behavior and reply email. Optional fields are grouped under More Detail.
- Separate, initially unchecked controls share an application diagnostic report and the selected provider/model. The preview lists the exact diagnostic fields included. Connection names, account identifiers, endpoints and credentials are excluded.
- Opening Help preserves the manuscript and returns focus to the previously active control on close. Dialog bodies scroll within the viewport; footer actions remain accessible. Midnight and Paper use the existing design tokens.
- Failed submissions keep the form intact. Closing and reopening keeps the draft in memory for the current app session. Closing the app discards that report draft. A successful report cannot be resent accidentally; **New Report** explicitly clears it.

## Delivery service and configuration

Recipient: **hyperdoughnutlabs@protonmail.com**. The owner supplied a public Web3Forms submission key associated with this destination. Public form configuration is centralized in `src/bug-report.ts`; change that configuration and rebuild to rotate the key. The recipient is configured in the Web3Forms account, not supplied by the submitter. Changing the visible contact string alone does not redirect delivery.

Web3Forms was selected over Formspree for its larger free allowance: 250 submissions/month versus 50 at research time. The free plan has no guarantee that pricing, availability, or capacity will remain unchanged. See [Web3Forms pricing](https://web3forms.com/pricing) and [Formspree plans](https://formspree.io/plans/).

The public submission key can be distributed in the client. It is not a private mailbox credential and cannot read reports. See [public-key guidance](https://docs.web3forms.com/getting-started/faq). No SMTP password, private reporting token, or developer email login is embedded in SRP.

Reports use renderer/browser `fetch` directly to the fixed HTTPS endpoint `https://api.web3forms.com/submit`. Web3Forms recommends browser-side use; its server-side option requires a paid plan and IP whitelisting. SRP does not relay submissions through the local Node service. See the [API reference](https://docs.web3forms.com/getting-started/api-reference).

Screenshot/file attachments are not offered in this free implementation: Web3Forms requires its paid plan for attachments. The owner requested attachments only if free. Diagnostic reports are formatted text in the email body, not paid file uploads. No image hosting service or additional account was introduced.

### Application diagnostic report

The report contains runtime versions (Electron, Chromium, Node), packaged/development flag, app uptime, main-process memory usage, local service state, save readiness/error flag, pending changes, connection/model readiness, catalog loading/count, active generation, Automatic/Manual and Discovery flags, manuscript character/block counts, theme/focus state, viewport dimensions and scale. Names, text and IDs are excluded. Provider/model identifiers require the separate sharing checkbox.

Recent errors use bounded in-memory buffers (30 records each for main and renderer), fixed operation/error enums, timestamps, repetition counts and HTTP status codes. Local request paths are classified into storage/connection/writing/discovery/context; paths and query parameters are never retained. Raw exception messages, stack traces and payloads are not collected. This is troubleshooting state, not a complete log or an active connectivity/storage-integrity test. Reports describe observed app state; they do not issue model requests or scan user files.

The diagnostic snapshot is frozen when its preview is populated and the same snapshot is submitted. Nothing is uploaded until the writer submits the report. Buffers disappear on app exit. `src/diagnostics.ts` explicitly reconstructs approved fields rather than serializing application objects.

Requests omit cookies and referrers, reject redirects, and time out after 20 seconds. Success requires both an HTTP success response and explicit `success: true`. The UI acknowledges service acceptance, not verified inbox delivery. Failure messages preserve uncertainty because a network interruption can occur after a report is accepted. There is no automatic retry.

Controls against accidental/abusive submissions include bounded fields, required-field validation, a honeypot, a concurrent-request guard and a 30-second per-session attempt interval. Web3Forms supplies service-side spam filtering. Client-side throttling can be bypassed and does not protect the public endpoint by itself. Monitor quota and spam in the owner dashboard; do not solve abuse by embedding private credentials or disabling browser security. No remote captcha scripts are injected into the writing surface.

## Privacy/data-flow audit

Reviewed sources: desktop main/preload/policy, server runtime, story store, credential store, ChatGPT authentication, API connection storage, provider adapters, context budget/retrieval, report payload builder and renderer.

| Flow | Data and destination |
| --- | --- |
| Story persistence | Local SQLite story store and history, with local preferences. Structured user exports include story data; plain text exports include prose. These are not encrypted by SRP. |
| Credentials | Stored separately from stories. Windows credential store uses DPAPI scoped to the OS account. Other-platform fallback is file storage; the current desktop delivery target is Windows. |
| Writing/revisions | Selected manuscript context, instructions and relevant permitted references/memory go to the selected writing provider. |
| Discovery | Excerpts go to the separately configured analysis provider. Automatic discovery can send these requests while enabled. |
| Context measurement | Supported providers can receive prepared context for token counting before generation. |
| Provider/account management | Model discovery, ChatGPT sign-in and token refresh make appropriate provider/authentication requests. Local inference can remain local; a configured remote endpoint receives its requests remotely. |
| Analytics/crash reports | No automatic usage-analytics or crash-report upload integration found in application code. |
| Bug reports | Only enumerated, user-entered report fields and opted-in diagnostics go to Web3Forms, which forwards reports to the developer. No app-state serialization, automatic story extraction, screenshots, tokens, keys, account/profile labels, or logs. |

Web3Forms also processes network metadata and uses infrastructure/spam-screening subprocessors. Its current policy allows submission retention for up to three years, with shorter retention possible. The app links to the [Web3Forms privacy policy](https://web3forms.com/privacy) and makes third-party processing visible. Do not replace this with the older FAQ's claim that submissions are never stored.

The About wording follows the owner's decisions: HyperDoughnut Labs branding only; free use; private source; redistribution permissions reserved unless expressly granted; original writing remains the writer's; best-effort support without promised responses, fixes or timelines. It does not impose an invitation-only or public-download distribution model.

## Validation

- TypeScript/build checks and all 149 unit/regression tests passed. Coverage includes report payload allowlisting, opt-ins, invalid fields, acknowledgement checking, HTTP errors, network errors, timeouts, duplicate prevention, diagnostic field filtering/bounded buffers and external-link restrictions.
- `npm run test:help` runs a hidden Electron window with an isolated temporary profile and intercepts external HTTPS before the renderer starts. It verifies native menu entries, runtime version, clipboard confirmation, focus restoration, diagnostic preview/payload equality, retained drafts, mocked success/failure, manuscript preservation and narrow-window layout. It writes screenshots and results under `.local/help-check/`. It sends no email.
- Midnight/Paper screenshots visually reviewed. The Help disclosures are bundled locally and require no service connection to read.
- One live synthetic report was explicitly approved by the owner and submitted from the real renderer dialog. Title: `SRP 0.4.5 delivery check`. Description: `Synthetic delivery check only. No story or account data attached.` Optional fields/diagnostics omitted. Exactly one POST; browser preflight and POST returned HTTP 200, with explicit success acknowledgement. Inbox arrival remains owner-verifiable.
- A raw Node OPTIONS probe encountered a Cloudflare challenge; the actual Electron browser request succeeded normally. No security settings were weakened or challenge bypass added.
- An early UI test exposed an unbound browser fetch invocation, which rejected before transmission. The binding was corrected; the harness now intercepts HTTPS before startup regardless of fetch capture timing.

The installer still needs the owner's ordinary installation/inbox acceptance check. Automated checks use the production renderer and desktop shell in an isolated profile; they do not overwrite the installed app or user stories. The large-manuscript continuity test remains suspended.

Final package: `release/Simple-RolePlay-Setup-0.4.5.exe` (121,815,507 bytes). SHA-256: `6515dfca4d64a38124c44b7274e5556b8f7c574c9f065bbc1821278cd7aca4b3`. Packaged archive inspection confirms version 0.4.5, HyperDoughnut Labs metadata, native Help entries, runtime version lookup, and the diagnostic-report renderer. Built but not installed or committed by the agent.
