# VoltaScribe — Final Design Proposal 2.5

November 3, 2026 · M6-A interaction prototype · `ux/m6-redesign`

Implementation update, November 4: the accepted proposal was merged through PR #1. Connected-app integration is documented in [VoltaScribe 0.5 Beta](../releases/VOLTASCRIBE_0_5_BETA.md). The following describes the accepted prototype at its acceptance checkpoint.

Status: **Accepted by the owner on November 3, 2026.** Final Design Proposal 2.5 is the approved visual and interaction direction for VoltaScribe, including the Shared Nib icon, Midnight/Paper themes, and About-only tagline and publisher attribution. Acceptance establishes the design baseline for subsequent production integration; it does not mark M6 complete. The authoritative application and its data have not been migrated or restyled.

## Shared Nib revision

This revision adopts **VoltaScribe** as the product name. The studio header and preview window use that name, with the selected **Shared Nib** icon. The vector preserves the two curved facets and nib opening from concept 07. It uses the existing theme accents: Midnight gold `#cfad76` / blue `#8cb7c2`, and Paper bronze `#84612c` / teal `#386b7b`. A narrow background-colored seam separates the facets. The icon appears in the studio header, About, browser favicon and isolated desktop window. The tagline **A collaborative writing studio** and **HyperDoughnut Labs** appear only in About, accessible from the footer or Help menu. No publisher credit or tagline is added to the writing surface.

Proposals 1 and 2 remain historical design records. Proposal 2.5 retains its interactions and preview data: the original storage key, Electron profile, protocol, repository/package identity and production installation paths intentionally remain unchanged. This is a UX-branch branding revision, not an installer migration or production rename.

## Open the proposal

From `C:\Users\Admin\.codex\worktrees\srp-m6-ux\Simple RolePlay`:

```powershell
npm.cmd run design:preview
```

For development with reload: `npm.cmd run design:dev`.

Both require the checkout's `.local/workspace.json` and launch the separate Electron profile. The title bar identifies **Final Design Proposal 2.5**. Normal `npm.cmd run dev` still opens the working application UI. Close one checkout preview before launching another: they share this worktree's Electron profile/single-instance lock. No installer is needed or produced.

The proposal has its own local storage key (`srp.final-design-proposal-1.v1`), separate from the working app's stories and accounts. Its data is illustrative and is not a production story-backup format. No models are called. Nothing is sent to an external service.

## Accepted design decisions

- **Writing Studio:** compact header, one tool row, full-width manuscript between optional panels, named Story Title and Current Section, chapter/scene blocks in the prose, and a short handoff strip. Side panels start closed. Gold/blue attribution stays at the margin, with contextual paragraph actions.
- **Selected text:** a reserved strip below the prose replaces the overlapping floating toolbar. It gives the same Revise Selection, Pin Note, Link Reference and Writing Directions entry points without obscuring the target. The tradeoff is a little vertical space while a selection is active.
- **Story Reference:** a dedicated workspace with grouped category navigation, searchable/sortable records, and a separate editing pane. Story Memory and Discovery have a home alongside reference sheets. Back to Manuscript restores the writing position. A docked reference pane is deferred until this full-workspace flow is reviewed.
- **Reference forms:** name and character ownership share a row; biography and linked Knowledge & Secrets follow. Character source evidence is a disclosure; note, annotation and memory evidence stays above the editable content. Supporting characters can remain unassigned. Private material is labeled separately from saved material available as AI context.
- **Drafts:** unfinished reference and memory edits remain independent, locally persisted drafts. Moving between a character and memory does not confirm either record or discard its edits. New records also retain drafts. Save Changes commits explicitly; Discard Changes requires confirmation. A changed saved version offers keeping the draft as a copy. A write failure blocks leaving the form and offers retry or a local data download.
- **Smaller windows:** categories become a compact selector, and reference list/detail views alternate with Back to Records. This avoids a cramped three-column form. Primary form actions stay visible.
- **Settings:** story behavior and device preferences are visually separated. Collaboration offers **Roleplay / Co-Writing**, saved per preview story, with Roleplay as the default. Switching to Co-Writing retains character assignments for switching back; the fixed demo response does not change. The demo-partner control exposes AI Writing, AI Activity and Change Connection. History is named by scope: passage versions, story history, and AI activity.
- **Stories and sharing:** searchable/sortable stories, clear Open and story actions, and separate Export Manuscript / Story Backup destinations. Both themes retain the original literary serif, restrained sans-serif and warm/cool accents.

## Working interactions versus placement previews

| Working in this preview | Deliberately staged or deferred |
| --- | --- |
| Existing ProseMirror document engine, editable text, basic rich formatting, undo/redo, insertion and paragraph styles | Production schema/migration and complete heading/export consistency audit |
| Automatic/manual handoff, Ctrl+Enter, Shift+Enter, streamed sample response and Stop | Real AI requests, provider setup, adaptive generation and retrieval |
| Selection replacement, paragraph replacement and retained version restoration through the existing document engine | Model rewrites: fixture prose gets a hand-written alternative; other text offers an editable replacement for trying the flow |
| Pin Note, editable suggested title, recent notes, reference search/sort/edit, character ownership, related memory navigation | Full production character knowledge matrix, Discovery diagnostics and model configuration |
| Local reference drafts, explicit commit/discard, conflict-copy handling, persistence-failure handling | Replacing the production form/storage system; multi-window draft reconciliation requires additional integration checks |
| X-Ray name previews, reference links, source jumps for newly linked selections | Full production alias/occurrence resolution; demo name matching is intentionally simple |
| New/open/copy/delete preview stories, plain-text and basic Markdown downloads, preview-data download | Production Recently Deleted recovery, Story History snapshots, importing preview data, complete rich Markdown export, PDF/DOCX output |
| Viewport-contained layouts, focus mode, theme switching, Find & Replace toggle, Escape/native-dialog focus | Full keyboard/screen-reader conformance review and all long-manuscript/streaming edge cases |

The revision demo has an extra editable replacement stage so arbitrary text can exercise application without a model. This is not a decision to replace the approved production contract: completed paragraph actions apply directly and preserve versions; selection revisions preview before acceptance. Each demo surface explains its behavior.

## Suggested review walk-through

1. Switch between Midnight and Paper. Toggle Manuscript and Story Notes. Adjust text/margins in Settings → Appearance, then try Focus.
2. Write in the sample story or create a blank story. Try a normal paragraph break, Shift+Enter, Ctrl+Enter, then Stop. Demo output is fixed, not responsive fiction.
3. Select a sentence. Try Revise Selection or Pin Note. Compare the source-first action layout to the margin's Paragraph Actions.
4. Enable X-Ray and click Elias. Open his reference sheet, edit his biography without saving, then open **Elias recognizes the seal** under Knowledge & Secrets. Edit that memory too; return with Back to Character. Both drafts should remain distinct.
5. Close and reopen the preview. Return to the character or memory: its unfinished draft is restored. Use Save Changes only when ready to commit it.
6. Return to the manuscript. Explore Stories, export/backup destinations and the demo-partner menu to judge whether each feature's home is clear.

## Icon sources

The editable source is `src/proposal/shared-nib.svg`. The UI inherits theme colors and uses unique mask identifiers for each placement. `scripts/build-proposal-icon.cjs` renders a Midnight app tile into `desktop/assets/proposal/` with SVG, PNG and an ICO containing 16, 24, 32, 48, 64, 128 and 256 pixel representations. Run this script with Electron through a disposable runner whose `main` resolves to the script; it uses its own `.local/proposal-icon-renderer` profile. These assets are used only when the isolated design-proposal route is selected.

## Validation

The focused checks are `node --test tests/proposal-drafts.test.ts` and `npm.cmd run test:design`. The latter builds both entries, runs the proposal in a disposable Electron profile, exercises real DOM/document behavior, captures screens, and relaunches Electron to verify draft recovery. It does not use a configured provider or production data.

Covered: reference → related memory → reference draft retention; committed-record separation; explicit save; simulated storage-write failure and blocked navigation; reload and process-restart recovery; selection revision; non-overlapping selection tools; Find & Replace collapse; stream interruption; direct typing in a new story; viewport containment at 1280×720, 800×600, 600×500 and 200% zoom. Unit checks additionally cover saved-record conflict and persistence exceptions.

Midnight's studio/reference flow was inspected in the visible Electron app using computer use. Rendered Paper, selection actions and constrained-window screens were inspected from the test capture output. These are implementation checks, **not human acceptance or a claim of accessibility conformance**.

Generated evidence is ignored under `.local/design-evidence/`. No test stories or screenshot binaries need to be committed. Owner review is complete. The next phase is to apply this accepted interaction system throughout the production UI, retaining the documented distinction between working prototype interactions and deferred production integration.
