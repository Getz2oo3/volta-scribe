# Milestone 3 — Cooperative writing and manuscript interaction

Scope approved in `e83065c3c4a17442c9a82e58b20c7c30b89256be`, following owner acceptance of M2 at `9fe2ddaede69218bb4ee8f097438d2b3d3f805a4`. Implemented October 29, 2026, version 0.2.4. Accepted and committed by the owner on October 30, 2026 at `156cacc126f452dcc97540e8f5d14d4dfbaa1508` (Milestone 3 Completed).

## Implementation checkpoint

October 30 readiness review: the agreed M3 feature scope is implemented in 0.2.4; the owner subsequently confirmed the completion commit recorded above. No remaining M3 feature blocker was identified. The newly reported control naming/toggle, annotation source placement, X-Ray grouping, character-sheet ownership and heading-hierarchy refinements are recorded under M6 in the project plan. Broad provider/interaction and installer-upgrade verification remains deferred as agreed. This is feature-scope completion, not a claim that final polish or every integration check is complete.

Pinned notes (0.2.4): highlight prose and choose Pin Note from the contextual toolbar or Selected Text panel. The compact theme-aware dialog shows the original selection, note text, and an editable title suggested locally from its opening words. Story Notes shows the five most recently saved notes with truncated previews and timestamps; selecting a card opens that record in Pinned Notes. View All opens the category. Notes retain independent exact-range anchors, original quotes, and creation/update timestamps through SQLite, copies and backup import/export. Unrelated edits move links; overlapping edits mark the source changed and disable jumping until relinked. Legacy notes retain their existing paragraph links and display no invented date. Personal notes remain outside AI context. Unsaved note drafts have discard/close protection.

Note verification: 108 tests pass, including duplicate-quote anchoring, source changes, cross-paragraph evidence, independent AI-revision anchors, titles/recent ordering, and SQLite restart/copy/backup retention. The actual studio was checked against isolated local data: both Pin Note entry points, editable title, sidebar → record → source navigation, reopening, six notes capped at five previews, Midnight/Paper and the 600×500 minimum window. The Paper composer fits without horizontal overflow and keeps its actions visible while the body scrolls. No live AI requests or installed-profile changes were needed.

UI refinement (0.2.3): paragraph controls follow the owner's supplied layout: compact sans-serif typography, a two-column revision grid, full-width Custom Instruction, and a Writing Directions navigation row with a gold icon and right chevron between dividers. History & Details stays collapsed with a right-aligned disclosure chevron; explanatory revision copy lives inside it. Named collaboration tools use consistent capitalization, including AI History. Isolated previews of the actual components were checked in Midnight/Paper and at the 600×500 minimum window size, including keyboard expansion of history. The compact dialog scrolls internally without horizontal overflow. Direction/source-link navigation was checked in 0.2.2 and remains unchanged. The visual brief preserves the owner's reference and requires this integration check for each new feature.

- Selected words/sentences expose an on-selection action bar. **AI edit**, **Selected text**, or **Ctrl+Shift+E** opens Redo/Expand/Grammar/Polish/Custom controls. Alternatives require Accept/Discard. The nonmodal panel leaves the manuscript editable; overlapping prose or formatting edits invalidate the request, while unrelated edits map the target. Accepted revisions and formatted originals survive restart/export/import; history restores only an unchanged target range. Inactive alternatives remain readable when a conflict prevents automatic restoration.
- **X-Ray** toggles local name/alias decorations. Dotted matches are suggestions, gold indicates shared-name ambiguity, and solid underlines indicate confirmed occurrence links. Click a highlight, choose **Link reference** on a selection, or use **Ctrl+Shift+X** to inspect/link/open a sheet. Creating a sheet from a selection also links that occurrence. Existing references remain the single record source. Find mentions includes both confirmed and suggested occurrences; changed/deleted links appear in the unresolved list. Focus hides X-Ray and floating inspectors without discarding the mode.
- References now include aliases and **Lore**. **Writing directions** (formerly AI instructions) is a separate category with explicit activation and whole-story/linked-passage scope. Margin controls open a direction linked to the clicked paragraph independently of cursor position; formatting and selection controls retain access. Continuation includes enabled instructions whose source is present; revisions include whole-story instructions and instructions attached to the edited passage(s). Changed/missing source quotes disable passage applicability. Private annotations and ordinary reference records remain outside requests. Active instructions are limited to 8,000 characters with an actionable error rather than silent truncation.
- **AI history** records provider adapter/model, editor source revision, request preferences, completion status, stale-source flag and retained output. Paragraphs/revision ranges link to their generation ID; paragraph menus expose request details. Interrupted revision output remains in history without entering the manuscript. Reopening an in-flight record shows it as interrupted. Source revision is an editor revision identifier, not a promise that an exact historical source snapshot is retained indefinitely.
- Human/AI paragraph merges display mixed origins. Selection revisions retain paragraph origin and a revision label; exact per-word authorship remains outside scope.
- SQLite schema 3 adds indexed aliases, text-range evidence, occurrence links and generation records. Existing schema 1/2 databases migrate transactionally. Portable format 1 remains backward compatible with older backups; validation bounds and checks new fields.

Focused evidence: **108 tests pass**, TypeScript/production build passes, and the Windows 0.2.4 installer builds successfully. Coverage includes range replacement/restoration and formatting/conflicts; X-Ray whole-phrase/alias/ambiguity/Unicode resolution; instruction applicability and request validation; mixed-origin merges; SQLite restart, migration and backups. Local browser checks confirmed saved-record discovery, explicit occurrence linking, sheet navigation, precise selected-text capture, Focus hiding/restoration and Midnight/Paper layouts without model calls. Packaging exposed unnecessary Vite reloads from generated release files; development watchers now ignore release/build/data output directories. The full live-provider matrix and packaged installer upgrade run remain final-polish checks.

Use `npm.cmd run dev` for the desktop development build. The packaged checkpoint is `release/Simple-RolePlay-Setup-0.2.4.exe`. Packaging does not update an existing installation automatically.

## Existing foundation

M1 already delivered continuation from opening prose without setup, optional role ownership and co-writing, handoff/stream/stop/pause controls, AI Writing preferences, paragraph actions with alternatives, concurrent editing, active-range interruption and authorship indicators. M2 persists the document, settings, alternatives, references and recovery history. Do not rebuild these features merely because they appeared on the original M3 checklist.

The owner deferred the broad interaction/provider verification tasks to final polish because later features may affect behavior. Retain existing evidence and run focused correctness checks for new changes; the full repeated manual integration pass is not a prerequisite for continued feature development.

## Selected-text AI actions

The writer highlights words, a sentence or a longer range and invokes Redo, Expand, Correct grammar, Polish wording or Custom instruction. A compact contextual control and keyboard access reuse the paragraph tool's vocabulary without requiring a whole-paragraph rewrite.

- Capture the exact selection and source revision. Supply surrounding prose as context while constraining the replacement to the selected text.
- Preview the alternative with Accept/Discard. Acceptance changes only the target range, marks the revision and retains the previous version. Cancel, failure or incomplete generation leaves the original untouched.
- Preserve all text and formatting outside the range, including other text in the same paragraph. Preserve appropriate formatting within the accepted replacement where possible; do not replace the entire paragraph just to edit one sentence.
- Map target anchors through unrelated edits. Overlapping edits or deletion invalidate the pending replacement; late model output must not overwrite newer writing. Restore an earlier alternative with the same conflict protections rather than replacing unrelated later edits.
- Store range revisions and their source relationship with the story, including export/import. Existing paragraph actions remain available; neither path silently triggers a continuation.

## X-Ray and story sheets

An optional writing-surface mode exposes manuscript connections to the local story database. Known names, aliases, places, lore terms and explicitly linked passages become highlighted, selectable and interactive. Characters, locations, lore and other record categories should share the interaction pattern so categories can grow without adding permanent panels.

Activating a highlight opens a small popover with a record summary and actions: Open character/location/lore sheet, Edit record, Find mentions, and correct/unlink this occurrence. Opening the sheet edits the existing reference record, with stable identity and no duplicated data. Record names, aliases, notes and linked source passages form the initial sheet; elaborate mandatory templates and RPG mechanics remain excluded.

Initial resolution is local: known names/aliases and explicit occurrence links. Prefer longest whole-name/phrase matches and handle overlaps and shared aliases explicitly. A textual match is not proof of identity: distinguish suggested/ambiguous matches from confirmed links and allow correction. Manual links identify a specific occurrence; changing a record name does not silently rewrite manuscript prose. Unrecognized selected text can be linked to an existing record or used to create one. Automated entity discovery and fact extraction remain M4 work.

Highlights are derived editor decorations, not manuscript marks. X-Ray does not change export text, steal the caret, block ordinary selection or automatically invoke a model. It remains responsive as prose changes. Focus Mode hides the decorations and restores the prior X-Ray state afterward.

Persist entity IDs, aliases, manual occurrence links and source revision/quote information. Rebuild derived matches from current text; edits/deletions invalidate affected links or expose them as unresolved. Database schema migration and backup validation must include the added records. X-Ray browsing does not itself make reference records part of an AI prompt; M4 will use the shared records and links for retrieval.

## Additional M3 scope — completed

- Writing Directions provide persistent passage-attached or whole-story guidance with explicit scope/activation, separate from personal notes and fictional facts.
- Durable generation records link contributions to source revision, provider/model and relevant settings, without credentials, and retain completed/interrupted/failed status, partial output and the stale-source flag.
- Mixed-authorship scope is resolved: cross-origin paragraph merges display mixed origins; paragraph origin, human-edit/revision labels and selected-text history remain available. Full word-by-word authorship is outside this milestone.

## Implementation sequence followed

1. Establish stable range anchors and recoverable selected-text actions on top of current paragraph history.
2. Extend manual references with aliases, lore records and occurrence links; add X-Ray and record-sheet navigation using those anchors.
3. Complete scoped passage instructions and durable generation provenance, sharing the range and revision infrastructure.

Keep the start-writing flow unchanged. None of this requires mandatory story setup, unsolicited prose suggestions or a persistent AI sidebar.

## Deferred verification and boundaries

The broad streaming/editing/undo/stop/continue/provider matrix moves to M6 final polish. Large-manuscript rendering remains M5. Focused tests for newly added replacement conflicts, persistence/migrations and record resolution belong with their implementation.

Model-aware context budgeting, summaries, semantic retrieval and automatic entity extraction remain M4. The current 16,000-character generation ceiling remains until that work or an explicitly reprioritized context increment replaces it. Signing, updates and desktop upgrade/development checks are tracked separately.
