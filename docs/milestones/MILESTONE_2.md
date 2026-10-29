# Milestone 2 — Editor and local data foundation

Started October 28, 2026 from owner checkpoint `2e933009b36ec690be762e23fa2272cdf3fd4efa`. This October 29 progress checkpoint includes the editor/data foundation, usability refinements and [desktop conversion](DESKTOP.md), with commit and push explicitly authorized by the owner. The Windows installer remains an unsigned development release. This is a progress checkpoint, not a claim that every milestone acceptance check is complete.

## October 29 checkpoint status

**Owner acceptance:** After reviewing the application, the owner reported, “Everything appears to be functioning correctly after review.” Milestone 2's editor and local data foundation is accepted as complete. The implementation checkpoint is `915c0377adbd450af325ecb8933d74da799a7d05`. The owner also confirmed installation and ChatGPT operation on a second Windows machine. Remaining release/development checks below are follow-up work, not outstanding owner acceptance of M2.

- Implemented: SQLite autosave and recovery, Stories with copy/export/recoverable deletion, category-based searchable references, manuscript organization, find/replace, annotations and typography controls.
- Desktop conversion: installed Windows application, bundled local runtime, independent per-user storage, protected credentials, native backup dialogs and save-on-close behavior. The owner confirmed ChatGPT plan sign-in and generation in the desktop application.
- Verification: 93 automated tests, TypeScript and production build passed. Desktop save/reopen, replacement-build persistence, native backup export/import, installation and undo were checked. Detailed evidence and installer checksum are in the desktop checkpoint.
- Separately tracked follow-up validation: visual development hot reload, later-version installer upgrade, and packaged LM Studio/API UI checks. Code signing and automatic updates are later release work. Long-story context retrieval and continuity remain later milestones; generation still accepts 16,000 manuscript characters.
- Git scope: source, tests, documentation, lockfile, installer configuration and icon assets. Generated installers, dependencies, local credentials, databases and test manuscripts remain ignored.

## What changed

- Local SQLite stories with schema-versioned migration, automatic saves, last-story reopening, a story library, recovery snapshots and portable JSON backups. New Story still goes straight to the manuscript. Failed saves retain the open draft; a stale tab cannot overwrite newer work and can save a separate copy.
- Persistence includes rich text, human/AI paragraph identities, timestamps and alternatives, notes, optional character ownership, AI writing preferences and appearance. Active generation and thinking output do not resume after reopening. Provider credentials remain separate.
- Full-manuscript find/replace, limited headings, optional named scene dividers, chapter navigation, bookmarks, selected/document/section counts, annotations, additional typography controls and optional typewriter scrolling. Existing formatting, spellcheck, Focus Mode and human/AI undo separation remain available.
- A separate Story reference dialog keeps the sidebar small. Characters, locations, plot threads, pinned notes, bookmarks and annotations are editable. Stable paragraph links and retained source quotes make changed/missing sources inspectable. SQLite stores entities and source links separately as well as in recovery snapshots.

## Storage and recovery behavior

Browser-development database: `.local/stories/stories.sqlite`, ignored by Git and denied direct browser access. The installed desktop uses `%APPDATA%\Simple RolePlay\stories\stories.sqlite`; desktop development uses `%APPDATA%\Simple RolePlay Development`. SQLite WAL, full synchronous writes and transactional updates protect acknowledged saves. Schema version 2 adds recoverable story deletion, migrating version 1 without removing existing writing or history; a newer unsupported schema is refused. This is local plaintext story storage, distinct from encrypted API/ChatGPT credentials.

Autosave uses a 700 ms debounce, capped at two seconds while edits continue, with one request in flight. Edits arriving during a save are saved afterward. The footer reports success only after acknowledgement. Unsaved changes retain an unload warning; Ctrl+S/Retry saves again. New Story, opening another story and recovery flush the current draft first. Conflicts require preserving the draft as a copy before switching. No automatic background overwrite or provider request occurs when a story opens.

The newest 100 saved snapshots are retained, including notes/settings changes. This is a rolling recovery window, not an unlimited archive. Restoring adds a version; paragraph AI alternatives also persist independently. The keystroke undo stack restarts on reopen. A full backup contains the current structured story and newest retained snapshots up to 128 MB; the UI reports any omitted older snapshots. Imports validate before a single atomic transaction and create a separate story. Save requests are limited to 32 MB. Failed database exports fall back to the open draft and explicitly report the absence of older snapshots.

Source references currently anchor to a paragraph, with the original selected quote retained. Splitting keeps the existing identity on one part; deleting or joining away a source can leave a recoverable orphan. The UI indicates changed/removed sources and allows relinking. Exact character-range annotations and automatic continuity extraction/retrieval remain later work.

## Verification

- 87 automated tests pass; TypeScript and production build pass. New coverage includes disk restart persistence of formatting/history/references, atomic imports, rolling retention, stale revision rejection, restore history, overlapping saves, save failures/copies, search/replace/undo and HTTP origin/host validation.
- Browser checks with synthetic stories: saved/reloaded prose, notes, annotation and named scene; replaced text and undid it; created a chapter and bookmark; opened a new empty story without setup; restored an older snapshot and then recovered the later one; downloaded and imported a backup as a separate story.
- Two-tab check: first tab saved, second tab received a conflict without losing its draft, and Save as a copy preserved both stories.
- Paper and Midnight desktop layout checks; typewriter scrolling and appearance controls checked. Browser page stays bounded while prose scrolls independently. The library also fit a 390×844 viewport without horizontal page overflow; temporary sizing was reset.
- Early 80,000-word / 1,000-paragraph headless check: approximately 0.66 ms median / 1.46 ms p95 combined edit-and-stream transactions, 28 ms SQLite save, 6 ms reopen, 2 ms search with 8,000 hits. These machine-specific observations exclude browser rendering and are not a long-document UX guarantee.

## Owner test pass

1. Create a story, write and format a few paragraphs, add notes and wait for **Saved on this device**. Reload and reopen it through **Stories**.
2. Insert a named scene/chapter under **Manuscript → Organize manuscript**. Add a bookmark and an annotation; follow their passage links.
3. Use Ctrl+F to find/replace, then undo. Try Paper/Midnight and typewriter scrolling.
4. Make a visible change, wait for save, then select the story in **Stories** to reveal its named history and restore an earlier version. Verify the later version remains available.
5. Download a story backup and import it. The imported story must be a separate copy with notes and paragraph history intact.

## Remaining boundaries

No automatic extraction of characters/facts, semantic retrieval or long-story model memory yet. The reference dialog is local writing material; Keep in mind still supplies immediate model background. Generation input remains limited to 16,000 manuscript characters. No cloud sync, multiplayer, permanent trash purge or full mixed-span authorship. Broad browser/IME/accessibility and large-manuscript rendering coverage remain later hardening work. The desktop utility process now supplies storage and provider APIs, with the browser development server retained as an alternative; `dist` alone is not a distributable app.

## October 28 usability refinement

The redundant Manuscript sidebar Stories/recovery link is removed; the header entry and dialog are both **Stories**. Each row has explicit Open, a Copy to New / Export / Delete dropdown, and a subdued red × with named confirmation. Selection reveals history directly underneath the corresponding row, with its story title repeated above the version selector. No history appears before selection. Copy/import select the new story without replacing the open manuscript.

Delete moves a story, its references and saved versions into Recently deleted. Restore preserves those records and advances the revision so stale tabs cannot overwrite it. Deleting the open story resets to a clean, unsaved writing surface without immediately creating an empty replacement. The selected story version is checked before delete/restore/copy. Recently deleted has no automatic expiry or permanent purge yet.

References now use separate category tabs with counts, text search, alphabetical indexing and natural name sorting. The edit form inherits its category, keeps source links, and guards unsaved edits. Search and category navigation remain visible while browsing/editing; desktop save controls remain visible beside the editor. The narrower layout stacks the list and editor in an internal scroller.

Verification: the 89-test suite passed, followed by the additional version-1-to-2 migration test (90 total tests passing across these runs); build passed. Browser tests used a separately named synthetic story: Copy to New, cancel/delete/restore, deletion of the open story, reference creation across categories, search within notes, both sort directions, letter filtering, arrow-key tab navigation, unsaved-change cancellation and reload persistence. Midnight desktop and Paper 390×844 reference layouts were inspected without page overflow; temporary viewport sizing was reset. No paid model calls were made.
