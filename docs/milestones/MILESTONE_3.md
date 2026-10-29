# Milestone 3 — Cooperative writing and manuscript interaction

Scope revised October 29, 2026 after owner acceptance of M2 at `9fe2ddaede69218bb4ee8f097438d2b3d3f805a4`. This is a planning update; the new features below are not implemented yet.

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

## Other remaining M3 work

- Persistent passage-attached out-of-character instructions with explicit scope/activation, separate from personal notes and fictional facts.
- Durable generation records linking contributions to source revision, provider/model and relevant settings, without credentials; record completed/interrupted/failed status and retained partial output. Today's older-context warning is transient.
- Explicit mixed-authorship scope decision. Paragraph origin plus human-edit/revision labels already exist. Selection edit history can identify the changed range without requiring a full word-by-word authorship system. Cross-origin paragraph merges still need an honest representation.

## Implementation order

1. Establish stable range anchors and recoverable selected-text actions on top of current paragraph history.
2. Extend manual references with aliases, lore records and occurrence links; add X-Ray and record-sheet navigation using those anchors.
3. Complete scoped passage instructions and durable generation provenance, sharing the range and revision infrastructure.

Keep the start-writing flow unchanged. None of this requires mandatory story setup, unsolicited prose suggestions or a persistent AI sidebar.

## Deferred verification and boundaries

The broad streaming/editing/undo/stop/continue/provider matrix moves to M6 final polish. Large-manuscript rendering remains M5. Focused tests for newly added replacement conflicts, persistence/migrations and record resolution belong with their implementation.

Model-aware context budgeting, summaries, semantic retrieval and automatic entity extraction remain M4. The current 16,000-character generation ceiling remains until that work or an explicitly reprioritized context increment replaces it. Signing, updates and desktop upgrade/development checks are tracked separately.
