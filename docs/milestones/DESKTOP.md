# Windows desktop delivery

October 29, 2026. Electron is the primary development and delivery path. The shared editor, story schema and provider adapters remain reusable for a future hosted application. The owner authorized this desktop conversion to be committed and pushed together with the current Milestone 2 progress. Generated installers remain local build artifacts rather than Git source files.

## Implementation

- Electron 45.1.0 bundles Chromium and Node, including SQLite. The renderer has sandboxing and context isolation enabled, with Node integration disabled. A narrow preload bridge exposes native file dialogs, approved browser links, editor history commands and the save-on-close handshake.
- The editor loads at the stable private address `srp://studio`. A separate utility process owns SQLite, provider connections and credentials. Its loopback server binds an ephemeral port and requires a per-launch secret, expected Host/Origin and studio request header. The secret is injected by the main process and never exposed to the renderer.
- Navigation and popups cannot replace the editor with remote content. ChatGPT sign-in opens the system browser using the existing one-time loopback launch ticket. Provider credentials remain server-side and DPAPI-encrypted on Windows.
- Stories live at `%APPDATA%\Simple RolePlay\stories\stories.sqlite`, independent of installed files. Credentials use sibling `chatgpt` and `api-connections` folders. Chromium stores non-secret UI preferences in the same application-data root. No old development data is migrated, per owner instruction.
- Normal close cancels active writing, saves retained prose and flushes pending edits before stopping the local service. Save failure or unfinished reference edits keep the window open. Unexpected OS/process termination can still lose unacknowledged changes. Only one instance per data directory may write at a time.
- Windows Save/Open dialogs handle text exports and portable story backups. Native menu Undo/Redo routes manuscript edits through ProseMirror history; ordinary form fields use native history. Right-click spelling suggestions and remembered spellings are available without automatic replacement of names.
- The NSIS installer targets Windows x64, installs per user, offers an installation location and desktop/Start menu shortcuts, and retains application data on uninstall. Builds are unsigned; distribution signing and automatic updates are deferred.

## Development

`npm.cmd run dev` builds the Electron shell and starts a Vite frontend on loopback port 5174, opened through the desktop's private origin. Frontend changes hot-reload; desktop and backend changes require a restart. Development uses `%APPDATA%\Simple RolePlay Development`, separate from the packaged app.

`npm.cmd run dev:web` retains the Vite browser workflow on port 5173 using `.local` storage. `npm.cmd run desktop:pack` produces `release/win-unpacked`; `npm.cmd run desktop:dist` produces the NSIS installer. Generated builds are ignored by Git. The icon source recipe is `scripts/build-icon.ps1`; generated icons are committed source assets.

## Verification

- All 93 automated tests pass, including the existing editor/provider/storage suite and desktop runtime persistence, streaming, shutdown cancellation, request authentication and asset/navigation boundaries. TypeScript, production build and whitespace checks pass. No paid generation is used by the automated fixtures.
- Packaged app launched with its own window and no development server. Typed a synthetic manuscript, changed its title, closed immediately, then reopened: title, prose and saved status persisted.
- Owner confirmed **ChatGPT Plan is reconnected and working** in the desktop app. The writing surface showed the completed AI contribution. Opening the replacement build preserved the story and its human/AI attribution.

- Windows x64 NSIS installer built successfully (approximately 116 MiB). Its packaged app contains only frontend assets, the three desktop/service bundles and package metadata; no test stories, credentials, source maps or development dependency folders were included. It is unsigned.

- Native Windows Save/Open dialogs exported a story backup and imported it as a separate story with its saved history. The open original was unchanged. The test backup is in ignored `.local/desktop-backup-check.srp.json`.
- The installer completed with exit code 0 and created Desktop/Start menu shortcuts. The installed executable at `%LOCALAPPDATA%\Programs\Simple RolePlay\Simple RolePlay.exe` reopened the existing 458-word story with attribution intact. A synthetic edit followed by Ctrl+Z returned to the original word count and saved state. The installed app was left open for the owner.
- A second launch restored the existing minimized window instead of opening a competing editor. The development command started Vite and an Electron window in its separate data directory. Visual hot-reload inspection remains unverified because the computer-use approval for the separate Electron development executable timed out; that test process was stopped. The installed app and packaged renderer were inspected successfully.

## Remaining release work

Owner review update, October 29: installation and ChatGPT operation succeeded on the owner's work laptop, providing a second-machine check. The owner subsequently reported that everything appears to function correctly after review. This supports M2 acceptance; the specific checks below remain unverified unless separately recorded.

Code signing, automatic updates, a later-version installer upgrade test and a visual development hot-reload check remain. LM Studio and native/compatible API adapters retain their existing live and automated evidence; they were not individually re-run through this packaged UI. The owner confirmed live ChatGPT desktop generation. Broader OS, input-method and long-manuscript coverage remain in the original plan.

Installer SHA-256: `8444F313764C350210B07EE7EF1B03D1A5070F656210B5345C5A676A6D548274`.

## M3 profile recovery investigation — October 29

The owner reported an empty library and missing connections after installing 0.2.0 and opening its Start-menu shortcut. The shortcut targeted the expected installed executable; the installer recognized the existing per-user installation. A tool-launched check had appeared to retain the old data, but that check did not reproduce the owner's launch context.

Read-only process/file-handle inspection confirmed two different files behind the same reported `%APPDATA%\Simple RolePlay\stories\stories.sqlite` pathname: the Explorer-launched app held a 69,632-byte database, while the diagnostic environment opened an 856,064-byte database with a different Windows file ID. The populated database contained two active stories and 200 retained revisions and passed SQLite integrity checking. This establishes a filesystem-view mismatch; it does not establish that the installer erased the original profile or identify the underlying redirection mechanism.

Recovery preserved the populated SQLite database using SQLite backup, copied the existing encrypted SRP account files and Chromium preferences/local storage without decrypting secrets, and retained the empty Windows profile under a separate backup name. File Explorer copied the recovered profile into the normal Windows app-data location. Opening the installed Start-menu shortcut through Explorer then restored the 732-word open story and the saved Anthropic connection / Claude Sonnet 5.5 selection. Recovery artifacts are local and Git-ignored; they must not be committed or shared.

A second clean close and Explorer-shortcut launch retained the 732-word open story and saved status. The normal app's library showed both recovered stories (732 and 458 words). Saved Anthropic connection/model selection was verified in Settings; no paid generation or fresh ChatGPT authentication was performed during recovery.

Future installed-app persistence and upgrade checks must use the owner's normal Windows shortcut/Explorer launch context. A matching executable path or printed data-directory path alone is insufficient evidence that an automation-launched app is using the same profile. Retain separate development/test profiles. The earlier replacement-build observations above remain observations of their test context, not proof of a successful normal-user installer upgrade.
