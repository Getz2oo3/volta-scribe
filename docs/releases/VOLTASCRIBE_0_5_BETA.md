# VoltaScribe 0.5.0 Beta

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

`appId` remains `com.simpleroleplay.studio`; the Windows executable remains `Simple RolePlay.exe`. The display name, installer artifact and shortcuts use VoltaScribe. These internal compatibility names are intentional. The NSIS include independently sets the fresh-install directory to `VoltaScribe`: per-user installs default to `%LOCALAPPDATA%\Programs\VoltaScribe`, and all-user installs to `%ProgramFiles%\VoltaScribe`. Existing installations keep their registered location; the directory-page callback explicitly avoids appending a nested VoltaScribe folder to a legacy path. Production data stays in `%APPDATA%\Simple RolePlay`; existing protocol, backup-format and preference keys remain intact. No production accounts, stories or credentials were migrated or removed during this work.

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
