# VoltaScribe 0.5 Beta

## 0.5.3 recovery patch — November 5, 2026

- A failed manuscript save offers **Export Backup and Quit**. It exports the latest open story, including notes and paragraph alternatives, without requiring the local storage service. Canceling or failing export keeps the editor open. Changes during export require another backup before exit. Older saved history is omitted; unfinished reference/memory forms remain in the local profile. The browser unload guard is bypassed only after the desktop save/export handshake succeeds.
- Credential locks publish fully written owner information atomically. Abandoned legacy empty/malformed locks become recoverable after a 30-second initialization grace period; dead owners can be recovered immediately. Recovery preserves encrypted account files and respects live owners.
- The Ollama integration test checks the selected tab rather than an obsolete palette value, allowing writing and Discovery checks to run.
- Package, installer and visible application labels use **0.5.3 Beta**. The window title, badge and About label derive their version from package metadata.
- Regression coverage includes lock contention/recovery and a real offscreen desktop exit test for return, canceled export, failed export, changes during export, and exporting the latest edits before a successful quit. Run `npm.cmd run test:recovery`.

Artifact: `release/VoltaScribe-Beta-Setup-0.5.3.exe`. The original checkpoint installer was unsigned. A separately built and verified signed installer is now available at `release/signed/VoltaScribe-Beta-Setup-0.5.3.exe`; see [Windows signing](../WINDOWS_SIGNING.md) for publisher, hashes and build evidence. This patch does not alter installer identity, production data locations or the story-backup format. Actual clean-machine installation and upgrade are separate human smoke checks.

## Original 0.5.0 integration

November 4, 2026 · accepted Proposal 2.5 production integration

VoltaScribe is the product name; Simple RolePlay remains a historical project and compatibility identifier. The owner designated this stage Beta and authorized integration of the accepted UX branch. This is a public-build candidate, not final release code or a declaration that all M6 polish and human validation is complete.

## Merge and scope

The accepted design was merged through [PR #1](https://github.com/Getz2oo3/simple-roleplay/pull/1), merge `19fccdf804cce39ad60c3c914b5b860847dce224`. The prototype remains independently runnable for comparison. Production integration uses the real editor, local storage, provider adapters, Discovery and continuity engine; it does not substitute the prototype's fixed responses or sample data.

Implemented in the connected application:

- VoltaScribe branding, Shared Nib, Midnight/Paper palette and 0.5 Beta identification. The tagline and publisher attribution remain in About.
- Compact studio navigation, explicit Story Title / Current Section labels, contextual selection tools below the prose, and grouped Writing Partner controls. Find & Replace toggles closed from its button.
- A dedicated Story Reference workspace, category sidebar, searchable/sortable records, source-first notes, character control on character sheets, and direct Story Memory / Discovery access. Smaller windows use a category selector and separate record-list/detail states with Back to Records.
- Grouped story and connection/appearance settings. Roleplay and Co-Writing both remain available; character assignments survive mode changes.
- Durable local reference and memory drafts, independent of saved records and AI context. Navigating to a related memory, another record, or back to the manuscript retains the edit. Process restart restores drafts. Explicit Save Changes applies the edit; Discard Changes confirms removal. Concurrent saved-record changes offer Save Draft as Copy.
- Failed draft writes retain the open edit and block leaving. The form offers a local recovery download; retry occurs on another edit/navigation attempt. Unreadable stored drafts remain untouched and produce a visible error rather than crashing story loading.
- Story-library search/sort, plus Export Manuscript beside the separate Export Story Backup action for each saved story. PDF, DOCX, Markdown and text share the existing export window.

## Data and installer compatibility

`appId` remains `com.simpleroleplay.studio`; the Windows executable is now `VoltaScribe.exe`, and the uninstaller is `Uninstall VoltaScribe.exe`. The display name, installer artifact and shortcuts use VoltaScribe. The registered old uninstaller is used during upgrades, including its existing running-process check, before new shortcuts are created. The NSIS include independently sets the fresh-install directory to `VoltaScribe`: per-user installs default to `%LOCALAPPDATA%\Programs\VoltaScribe`, and all-user installs to `%ProgramFiles%\VoltaScribe`. Existing installations keep their registered location; the directory-page callback explicitly avoids appending a nested VoltaScribe folder to a legacy path. Production data stays in `%APPDATA%\Simple RolePlay`; existing protocol, backup-format and preference keys remain intact. No production accounts, stories or credentials were migrated or removed during this work.

The UX worktree still uses its own `.local/ux-profile`; automated checks use disposable `.local/beta-profile-*` directories. Form drafts are stored separately under `vs.form-drafts.v1.*` in the application profile. They are not included in Story Backup or AI payloads until explicitly saved as records. A recovery download is a readable form-draft JSON file, not a Story Backup import.

Build with `npm.cmd run desktop:dist`; expected artifact: `release/VoltaScribe-Beta-Setup-0.5.0.exe`. Installer identity continuity is configured, but an actual upgrade over the owner's installed application is not performed by automated UI checks.

## Validation

- TypeScript/build and Windows NSIS packaging checks.
- `scripts/check-installer-paths.ps1`: seven compiled NSIS path checks cover fresh per-user/all-user defaults, legacy/custom registered locations and user-chosen folders. The probe performs no installation or registry writes.
- Full regression suite: 187 tests passed.
- `npm.cmd run test:beta`: real renderer/local service, isolated data; reference → memory → reference draft retention; saved-record/AI-context separation; process-restart recovery; simulated storage failure blocking navigation; Roleplay/Co-Writing assignment retention; Find & Replace toggle; non-overlapping selection controls; selected-story manuscript export; constrained-window record navigation and visible Save Changes.
- Native Help/About and mocked report submission checks; PDF/DOCX/Markdown/text export integration checks passed. No live email sent.
- Unit coverage for story-scoped draft isolation, startup adoption, first-save migration, saved-record conflicts, failed writes/deletes, cursor retention and unreadable storage.
- Midnight/Paper studio, settings, reference and 800×600 record-detail captures inspected. Generated evidence remains ignored under `.local/beta-evidence`.

No live AI generation or email submissions are needed for these interface checks. They do not replace another long-manuscript test, a complete keyboard/screen-reader audit, every zoom/window combination, or human acceptance of the integrated build.

## Remaining Beta refinement

Continue M6 with human review of the connected flows, accessible naming/focus/keyboard behavior, long-document interaction, and continuity observations. Supporting utility dialogs retain their existing functional content; broader information-density refinement remains possible. Do not label this a final release or claim that design-prototype acceptance alone validates the connected application.


## Pre-distribution branding audit

The visible studio, settings, native menus, About, diagnostic/version copy, bug-report subject/sender, provider error copy, OAuth registration hint, exports and installer metadata use VoltaScribe. Removed the remaining SRP wording in Writing Context and the archived design-preview backup dialog. New Story Backup filenames use `.vs.json`; import still accepts old `.srp.json` files and the internal backup format is unchanged. PDF preview temporary names also use VoltaScribe.

The executable and uninstaller now use VoltaScribe rather than the project name. Upgrade detection still uses the same appId and registered uninstall command; the prior uninstaller handles the prior executable. A live upgrade over the owner's installed copy remains a human validation step.

Deliberately retained: `%APPDATA%\Simple RolePlay` (and development/profile paths), already registered legacy install locations, `com.simpleroleplay.studio`, `srp://studio`, internal request headers, storage keys, compressed-record identifiers and the backup format identifier. Renaming these is a data migration, not a branding text edit. Existing external ChatGPT authorizations may retain their original registered app name; new registrations identify VoltaScribe. Historical test records, repository URL and prior installer evidence keep their original names.


## Reference layout and stable Settings correction

Fixed a desktop-only CSS cascade failure: the generic dialog label rule overrode the compact category selector's hidden style. That extra grid item pushed the reference body into the category column. The desktop selector now has an explicit visibility rule, and header/navigation/divider/body have explicit grid positions. Narrow windows still use the compact category selector and Back to Records.

Story Reference has an explicit, labeled X alongside Back to Manuscript; both use the same draft-preserving close action. Category navigation and record/detail boundaries are resizable. Story Memory also has a record/detail divider. Dividers support dragging, Left/Right arrows (Shift for larger steps), Home/End limits and double-click reset. Widths persist locally as UI preferences and clamp to available space, with dividers hidden when the layout switches to its narrow-window arrangement.

Settings uses one viewport-bounded height and width across Collaboration, AI Writing, Story Discovery, AI Connection and Appearance. Its content scrolls internally; close and Done remain available. It responds to resizing the application window, not to selecting a settings section.

Validation: the connected Beta runner now includes `scripts/check-layout.cjs`. It asserts desktop category visibility and pane placement; actual pointer dragging and keyboard resizing; explicit X dismissal with draft retention; resize preference recovery; and unchanged Settings x/y/width/height across all five sections, both themes, and 1920×1080, 1280×900, 800×600 and 600×500 windows. Captures are inspected under `.local/beta-evidence/layout-*`; no user profile is involved.

## Manuscript-first Focus Mode

Focus removes the space occupied by the app header, navigation, title/current-section metadata, side panels, search, reasoning output and secondary writing controls. A small Exit Focus control and Aa Formatting remain at the top; the existing activity, Continue and Stop controls remain below the manuscript. Save status and Retry Save remain accessible, including failures. Authorship markers and their hover actions remain available; revision badges and automatic selection tools stay hidden.

Exit Focus or Ctrl+Shift+F restores the previous panel layout. Escape retains its existing priority: dismiss an open dialog, otherwise stop an active generation, otherwise exit Focus. Ctrl+F leaves Focus and reveals Find & Replace. Switching modes retains the editor selection and anchors the visible text when panels change line wrapping. Automatic handoff and collaboration settings are not changed.

Validation: `scripts/check-focus.cjs` runs within the isolated connected Beta checks, using a synthetic 100-paragraph manuscript. Checks cover expanded editing height, retained caret and reading position on entry/exit, restored panels, visible exit/Continue/Stop/save-retry controls, keyboard exits/search, Midnight/Paper and an 800×600 window. Screenshots are under `.local/beta-evidence/focus-*`. The rest of the Beta layout and durable-draft/restart checks also passed. No live model requests or production story changes were made.

## Reading layout and formatting in Focus

The manuscript defaults to a centered Comfortable reading column (76ch), with Wide (100ch) and Full Width options. The surrounding writing surface still fills the available space. The same Aa Formatting panel is accessible in normal and Focus views. In addition to rich-text actions, it exposes reading width, typeface, text size, line spacing, paragraph spacing and authorship-marker visibility. Gold and blue markers are shown by default in both modes; paragraph actions remain available on hover. Closing formatting returns the space to the prose.

Compact display controls and Settings → Appearance share values and handlers. Width and marker visibility are optional, backward-compatible story preferences; older stories default to Comfortable with markers shown. These display controls do not rewrite prose, change authorship metadata or change export formatting. Layout changes preserve the visible reading anchor; appearance sliders avoid serializing the whole manuscript. Find and Link Selection reveal their corresponding interfaces when invoked from Focus.

Validation adds `scripts/check-reading.cjs` to the connected Beta runner: live width/typography changes, bidirectional Settings synchronization, marker visibility, unchanged prose, and a small-window check for internal horizontal overflow. SQLite save/reopen testing includes the new preferences. Visual captures use synthetic prose and an isolated profile.

## Scrolling title and native window identity

Story Title, scene word count and Current Section now sit at the beginning of the manuscript's scroll container, aligned with the chosen reading width. They scroll away with the prose rather than reserving a fixed header block. The title remains separate metadata outside the editable document; it is not duplicated into manuscript text, word counts or AI prose context. Focus continues to hide this introductory block.

The native application frame now reads `VoltaScribe 0.5 Beta - [Story Title]`. A shared title updater handles direct edits, new/cleared stories and reopened stories; an empty title displays `Untitled story`. Electron follows the document title without an additional IPC interface.

Validation: the isolated connected Beta checks assert that the title scrolls completely above the editor viewport and does not reserve space above it, remains outside ProseMirror, and updates the actual Electron window title on rename, clearing, creating a new story and process restart. Existing Focus/reading-layout, reference/settings and durable-draft checks passed. Visual evidence includes `.local/beta-evidence/manuscript-title-scrolled.png`.
