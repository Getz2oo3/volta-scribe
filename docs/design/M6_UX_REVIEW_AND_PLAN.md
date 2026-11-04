# Simple RolePlay — M6 UX Review and Interface Plan

Date: November 1, 2026  
Baseline: 0.4.8 · M5 commit `f865e992486c9d66ca6f93424cecccca8968a11e`  
Status: **M6-A design direction accepted on November 3, 2026.** [VoltaScribe — Final Design Proposal 2.5](FINAL_DESIGN_PROPOSAL_2_5.md) is the owner-approved visual and interaction baseline in the isolated UX worktree. The baseline findings below describe the original application; broad production restyling has not begun.

## 1. Design direction

SRP should feel like a composed, comfortable writing studio: a manuscript, a writing partner, and a well-organized collection of supporting material. Professional quality means predictable behavior, considered typography, clear decisions and recoverable work. It does not require corporate styling, a dashboard, or flattening the studio's personality.

Keep Midnight and Paper, the literary serif, warm human gold, cool AI blue, and the manuscript's visual priority. Keep optional setup, Roleplay by default, editable AI contributions, and the ability to write without a connected model. The manuscript fills the space between open panels, with adjustable margins. Do not replace that with a mandatory narrow column.

The main improvement is **a coherent interaction system**. Related tools currently work, but too often look, behave and explain themselves as separate additions. Restyling individual buttons will not resolve this.

## 2. Review evidence and limits

This review combines:

- A desktop walkthrough of the existing compiled 0.4.8 app, using the computer-use skill and a separate disposable profile under `.local/ux-review`. The installed profile, user manuscripts and provider connections were not used. The review window was closed afterward.
- Direct inspection of Midnight and Paper, the empty writing surface, Story Notes, reference categories and a new character form, the reference-to-memory return path, Collaboration and Discovery settings, text selection, selected-text tools, Pin a Note, paragraph margin actions, Stories, the native File menu, and Export Manuscript. A short synthetic passage was entered; no model requests were made.
- Source review of navigation, selection, headings, search, reference/memory forms, persistence feedback, responsive styles, native menus and export controls.
- The owner's accumulated usability findings in the project plan, and the original visual brief.
- External research into interaction conventions and accessibility, plus official documentation of established writing tools. These sources support design choices; they do not prove that a proposed SRP design will work for its users.

The walkthrough used an approximately 1264 × 835 content viewport. It was not an exhaustive keyboard, screen-reader, small-window, streaming or 90k-document test. Those remain explicit validation tasks. Findings below distinguish **observed UI**, **source inspection**, and **owner-reported behavior**. No participant study or numerical usability score is claimed.

## 3. What should survive the redesign

- Immediate access to prose without a character-creation wizard.
- A real, viewport-bounded manuscript with independently scrolling supporting areas.
- The owner's paragraph-action layout: clear excerpt, grouped revision actions, a distinct Writing Directions row, and secondary history.
- Pin a Note's source-first layout, editable suggested title and explicit private status.
- Searchable reference categories and the list/detail approach, rather than an endless collection of separate forms.
- Visible saving status, retained revisions, and separate manuscript export and story backup.
- Contextual margin and selection tools, optional X-Ray, and collapsible side panels.
- Existing keyboard handling, theme tokens and reduced-motion support. Build on them; do not replace the editor or storage engine for this redesign.

## 4. Findings and priorities

P1 means resolve in the first relevant M6 delivery because it affects comprehension, control or trust. P2 means part of the broader composition pass. These are UX priorities, not claims of data-loss defects.

| ID / priority | Evidence and current friction | Proposed correction |
| --- | --- | --- |
| UX-01 · P1 | **Observed/source:** the blank manuscript already offers Selected Text, Paragraph Actions, AI History, Automatic/Manual and Pause Auto. Large header/title/control areas compete for vertical space. | A compact studio shell; keep continuation and its state near the manuscript, move secondary actions to contextual tools and named menus. Preserve keyboard/menu alternatives. |
| UX-02 · P1 | **Observed/source:** Characters, places & notes opens Story reference; Discovery calls the same destination Reference Sheets. Memory opens another modal over it. | One canonical **Story Reference** workspace, reached directly, with consistent destinations and a clear return path. |
| UX-03 · P1 | **Owner/source:** chapter text is repeated as an unlabeled current-section indicator above the story title; formatting offers Heading and Chapter heading while scene breaks are inserted elsewhere. | Separate story metadata, manuscript structure and current location. Provide explicit Story Title, Chapter Heading, Scene Heading and Scene Break concepts. |
| UX-04 · P1 | **Observed:** the selection toolbar covers the first selected line near the top of the editor. **Source:** placement clamps to the editor's top without resolving collision with the selection. | Position above or below the selected range when space allows; otherwise use a reserved edge area. Never cover the active line or selected excerpt. |
| UX-05 · P1 | **Observed/source:** AI Edit, Revise Selection and Selected Text name one path. Its floating tools differ from the paragraph modal; paragraph actions apply on completion, selections preview first. | Use **Revise Selection** consistently; share action layout, target preview and history components. State each application behavior explicitly and preserve the current contracts. |
| UX-06 · P1 | **Observed/source:** Settings mixes story behavior, connection management, appearance and active Discovery work. Writing Context sits under Discovery, including the route from Ollama. | Separate story preferences, app preferences and operational work. Put model capacity under the connection/model's advanced settings; put Discovery work with Story Reference. |
| UX-07 · P1 | **Observed/source:** Keep in mind, Pinned Notes, Annotations, Writing Directions, reference records and memory have different AI-use rules, explained mostly in paragraphs of help. | Give each surface a short purpose label and an accurate AI-use label next to the material. Distinguish privacy, possible context eligibility and actual use in a past request. |
| UX-08 · P1 | **Observed/source:** large reference forms can hide Source Passage below the fold. Creating a character exposes generic notes/aliases without ownership at the point of use. | Source-first annotation/note forms; character-specific identity, control, knowledge and source sections. Synchronize ownership with Collaboration. |
| UX-09 · P1 | **Source/owner:** X-Ray mixes record identity, summary, match state and actions in one flow. A name match, an occurrence link and a confirmed fact are different things. | A compact record preview with clearly separated actions and plain-language link/evidence status. The full sheet opens the same record. |
| UX-10 · P1 | **Observed/source:** saving is automatic in the manuscript and background notes but explicit in reference/memory forms. Leaving dirty reference forms currently offers discard or returning to save first. | Mandatory local draft preservation across Story Reference record navigation, associated memory views, and app close/reopen. Restore each unfinished edit exactly as a clearly marked draft, separate from committed records and AI context. Offer **Save Changes / Discard Changes / Keep Editing** when a decision is needed. Never let a general saved indicator imply an unsaved form is saved. |
| UX-11 · P1 | **Source/owner:** Find & Replace opens but its own button does not toggle it closed. Several popovers/modals have separately implemented focus and dismissal behavior. | Common toggle, Escape, initial-focus and return-focus rules; preserve search and selection when simply collapsing tools. |
| UX-12 · P1 | **Measured/source:** Paper muted text `#696d69` on surface `#eeeadf` is approximately **4.38:1**. Selection backgrounds differ from the page by only ~1.19:1 in Paper and ~1.26:1 in Midnight. | Adjust semantic text/selection tokens and inspect rendered states in both themes. The text pairing is below the normal-text AA target; selection ratios are visibility findings, not by themselves a blanket WCAG failure claim. |
| UX-13 · P2 | **Observed/source:** Stories separates selection/history from Open, but has no search/sort controls. Backup of the active draft is under Current open draft. Native File only exposes export and close. | A searchable, sortable library with explicit Open and History actions, plus familiar native menu routes for story creation/opening, backup/import and export. Keep the requested delete confirmation and recovery. |
| UX-14 · P2 | **Observed/source:** export already has good format choices and presets, but immediately expands seven page/typography fields. | Lead with format, preset and preview. Keep every formatting option, behind a clear Customize Layout disclosure with a compact summary. |
| UX-15 · P1 | **Source:** selection history, paragraph versions, whole-story saves and AI request records are different stores presented under several history labels. | Explain the scope at entry: **Passage Versions**, **Story History**, and **AI Activity**. Keep local restoration near the affected text; advanced context/request details stay in AI Activity. |
| UX-16 · P2 | **Observed/source:** typography, case, external-link arrows, button emphasis and form spacing vary. Focus Mode fades persistent chrome but still reserves much of its space. | Shared components and tokens; purposeful focus layout; readable metadata and labeled commands; consistent internal chevrons versus external-link indicators. |

## 5. Research comparison: principles to adopt

**Task-centered commands.** Microsoft's Windows guidance recommends choosing command surfaces according to the user's task and keeping only frequently needed commands on the main canvas. Apply this to continuation, editing and reference lookup; put provider administration and detailed request records elsewhere. This is an interaction convention, not a requirement to adopt Fluent's visual style. [Microsoft: Commanding basics](https://learn.microsoft.com/en-us/windows/apps/design/basics/commanding-basics)

**Recognition, feedback and escape routes.** Nielsen's heuristics support consistent vocabulary, visible state, user control and recoverable errors. SRP's labels should tell the writer what will change, where they are and how to get back. [NN/g: Usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)

**Progressive disclosure.** Show essential decisions first and advanced options on request. This supports a simple export window and compact connection settings. It does not justify hiding core context such as the selected passage, save state or selected character. [NN/g: Progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)

**Writing-app precedents.** iA Writer's Windows library provides document actions, sorting and a heading outline that locates the current section. Scrivener's optional Inspector keeps notes and metadata associated with the selected writing. Borrow orientation, contextual relevance and reversible panel visibility; do not import either application's entire organization model or visual density. [iA: Navigation](https://ia.net/writer/support/library/navigation?tab=navigation-windows), [Literature & Latte: Inspector](https://www.literatureandlatte.com/blog/get-to-know-the-scrivener-inspector)

**Accessible interaction contracts.** Use the WAI patterns for modal focus, return focus, tabs and toolbars. SRP already implements parts of these; the goal is consistency across all surfaces, including floating tools. [WAI: Dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), [Toolbars](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/)

**Visual accessibility.** Use WCAG 2.2 AA as a design/validation target for the web-rendered interface, without claiming conformance from this review. Normal text should reach 4.5:1; meaningful non-text indicators generally need 3:1, with the standard's exceptions. Pointer targets need at least 24 × 24 CSS pixels or qualifying spacing; aim for comfortable 32–40 px desktop controls rather than treating the minimum as ideal. Focus must remain visible and not be entirely obscured by app content. Decorative dividers do not all need 3:1. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html), [Target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [Focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)

## 6. Proposed application structure

Use three comprehensible places, with Settings supporting them:

| Place | Writer's question | Contents |
| --- | --- | --- |
| **Writing Studio** | What am I writing, and what happens next? | Manuscript, structure navigation, selection/margin actions, compact AI handoff, optional Story Notes. |
| **Story Reference** | Who/what is in this story, and what do I know about it? | Characters, Locations, Lore, Plot Threads, private notes, directions, Story Memory and Discovery review. |
| **Stories** | Which project do I want to open, recover or share? | Search/sort, open, copy, history, delete/recover, export and backup/import. |
| **Settings** | How should my studio and writing partner behave? | Clearly scoped story preferences and device/app preferences. Operational review does not live here. |

Story Reference is one expandable workspace with stable navigation, not another permanent panel full of everything. On wide windows it can provide a docked reference view while prose remains usable, with an expanded view for managing records. At constrained widths, use a dedicated view with **Back to Manuscript** that restores the exact writing position. Do not run a large reference modal over a large memory modal over Settings as the normal navigation model.

Keep categories individually accessible, honoring the original request. Replace the widening eight-plus-tab strip with grouped category navigation when needed: **World** (characters, locations, lore, plot), **Notes & Directions** (pinned notes, annotations, bookmarks, directions), and **Memory & Discovery**. These are visual groups with visible category labels, not three mandatory extra clicks. Preserve search, sort and the selected record when moving to a related sheet and back. Add all-reference search with category filters; keep scoped search available.

Each destination has one canonical label. Shortcuts from X-Ray, notes, menus and character sheets open the same destination and state. A changing count/status must not silently change a button's destination; separate **Open Discovery** from **Review Suggestions**.

```mermaid
flowchart LR
    Stories[Stories] --> Studio[Writing Studio]
    Studio --> Edit[Selection / Paragraph Tools]
    Edit --> Studio
    Studio --> Reference[Story Reference]
    Reference --> Studio
    Reference --> Sheet[Character / Location / Lore / Plot Sheet]
    Reference --> Notes[Private Notes / Writing Directions]
    Reference --> Memory[Story Memory / Discovery]
    Sheet --> Reference
    Notes --> Reference
    Memory --> Reference
    Studio --> Settings[Scoped Settings]
    Settings --> Studio
```

These are navigation relationships, not a prescription to open a new window for every box. Related reference views share one workspace; contextual tools preserve the manuscript target.

## 7. Writing Studio composition

The first visual prototype should demonstrate this hierarchy in both themes:

1. **Compact studio header:** Stories/New Story, current story identity and a restrained story menu. Retain accessible theme switching and Settings without devoting a tall branding band to them.
2. **Grouped writing tools:** manuscript navigation and structure; formatting/search; reference/view controls. Use labeled groups or predictable menus, not an undifferentiated ribbon or unexplained icons. Common commands remain one obvious action away.
3. **Manuscript:** the dominant surface. Title at the document opening, optional chapter/scene headings inside the prose flow, and a compact location indicator when useful. Avoid keeping a large title and its duplicated chapter label permanently above every scroll position.
4. **Compact handoff strip:** selected writing partner/readiness, continuation mode, Continue/Stop and a small activity/details entry. Advanced model settings and history are not permanent peers of Continue.
5. **Quiet footer:** word/selection counts and actual persistence status. Errors remain available until resolved; routine success does not become a notification feed.

Keep Automatic as the default and preserve the current Enter/Shift+Enter/Ctrl+Enter behavior for this pass. Show **Automatic · Paused** as a state, not merely two contradictory-looking controls. Keep **Stop Writing** distinct from **Pause Automatic**. While generating, Stop must remain immediately accessible in Focus Mode too. Move the long handoff explanation into a discoverable help affordance after a brief first-use explanation.

Connection setup appears when needed, without blocking ordinary writing. A small **Choose Writing Partner** state explains why continuation is unavailable; once connected, the same area names the model and opens its controls. Do not silently send a pending contribution immediately after connection setup; let the writer deliberately continue.

Focus Mode should reclaim space, reveal controls on intentional pointer movement or keyboard access, and return to the previous layout. It must not conceal errors, a running generation's Stop control or the route out of focus. A deliberately opened panel stays open until dismissed; typing must not close it automatically.

## 8. Manuscript structure and editing

### Titles, headings and navigation

- **Story Title** is project metadata, edited through a clearly identified title action or the title presentation. Hiding its display does not delete or rename the story.
- **Chapter Heading** is a manuscript block with a chapter position in the navigator.
- **Scene Heading** is an optional named scene marker with explicitly defined manuscript/export behavior. Resolve the current generic Heading versus named scene-break ambiguity before changing the schema.
- **Scene Break** is a structural divider; it may have a navigation name without printing that name as prose.
- **Current Location** is navigation context, such as `Chapter 2 › The Station`, never another editable title.

Provide one Insert menu and matching navigator actions. Distinguish **Change This Paragraph to Chapter Heading** from **Insert Chapter Heading Here**. Removing formatting converts the heading to ordinary prose and preserves its words; deleting a structural separator must explain that surrounding prose remains. Reflect changes consistently in navigation, word-count scopes and all exports. Existing manuscripts need an explicit migration/mapping check, not a blanket reinterpretation of heading levels.

### Selection and margin actions

Use the approved paragraph-action composition as the shared starting point. Every revision surface identifies **Selected Text** or **This Paragraph**, shows the exact target excerpt, and separates rewriting from notes/directions.

- Use **Revise Selection** for the same selection action everywhere. Keep **Paragraph Actions** as the margin destination.
- Recommend **Rewrite** for the AI action currently called Redo, to distinguish it from the editor's Undo/Redo. Keep Expand, Correct Grammar, Polish Wording and Custom Instruction.
- Preserve direct paragraph replacement after completion, as previously requested, with a visible promise that the old version is retained. Preserve the selection tool's review-before-accept behavior. Shared visual design must not silently alter either contract.
- Offer **Previous / Current** versions near revised prose. Keep model/request information in a secondary Details area. Show why restoration is unavailable if the target has since changed.
- Keep the range highlighted while its tools are open. Editing the target invalidates an unsafe replacement; editing elsewhere remains possible.
- Place the selection toolbar without obscuring the target, including reversed selections, selections at either viewport edge, multi-paragraph selections and enlarged UI text. Dismissal restores selection/caret rather than manufacturing a new selection.
- Gold/blue margin markers remain recognizable, with a larger invisible hit area, a vertically centered action button, keyboard access and textual attribution. Color is not the only means of identifying authorship.

Formatting reflects the selection's actual style, including mixed states. Find & Replace is a true toggle; collapsing it retains query/options for reopening. Enter/Shift+Enter navigate matches while the search input has focus and do not trigger AI handoff. Keep a visible match index and clearly scoped Replace All with undo.

## 9. Reference, notes and knowledge workflows

**Fast note flow:** select text → Pin Note → source excerpt and note → save → resume writing. Recent notes stay compact in Story Notes; View All opens that category with the same note selected. Keep the existing editable generated title and timestamp.

**Reference flow:** select a name or activate X-Ray → record preview → Open Character/Location/etc. → edit → return to the same passage. Show the selected record's name, category and contents together; place Open, Find Mentions and link actions outside that content group. Treat ambiguous matches as choices. Do not imply an occurrence link confirms every statement in a sheet.

**Character flow:** identity and descriptive notes first; optional **Controlled By: You / AI / Shared or Unassigned** near the name. Unassigned supporting characters follow the existing roleplay behavior. Establish the precise shared-versus-unassigned wording in the prototype; do not invent a second ownership system. Character knowledge and secrets appear as linked records with character-specific states, while AI access remains a separate decision. Ownership does not set first/third-person narration.

**Memory/Discovery flow:** configure once, see running/paused/off status, review suggestions in Story Reference, inspect supporting prose, confirm/edit/dismiss or merge, and return. Keep detailed failed-excerpt diagnostics behind Details. Review is optional and must not look like an unlock gate for automatic scanning. Show changes to automatic scanning state explicitly, including pause-on-reopen. This changes presentation, not extraction/retrieval algorithms.

Use accurate, concise material labels:

| Material | Proposed explanatory label |
| --- | --- |
| Pinned notes / annotations | **Private Note · Not sent to the AI** |
| Keep in mind | **Story Background · Included in writing requests**; display actual limit/omission behavior where relevant. |
| Writing Directions | **AI Guidance · This passage / Whole story** and enabled/disabled status. |
| Reference or memory eligible for retrieval | **Available as AI Context**; this is not a promise of inclusion in every request. |
| Author-only memory | **Author Only** with a concise explanation of the record-level limit. |
| Past request details | **Used in This Contribution**, showing actual included material and omissions. |

Do not collapse Pinned Notes and Annotations into one data type just to simplify labels. Group private material visually and clarify its purpose; any later consolidation needs a lossless migration decision. Never represent an author-only record as guaranteeing that the AI cannot learn the same fact from prose or other instructions.

## 10. Settings, saving and recovery

Settings should distinguish **This Story** (collaboration, writing preferences, directions/boundaries) from **This Device** (accounts/connections, appearance defaults and shortcuts). Show which scope is being edited. Existing saved preferences need explicit mapping: moving a control must not quietly change its persistence scope. A default for new stories should be a deliberate choice rather than a hidden side effect of editing one story.

Connection setup follows a plain sequence: choose service → connect/configure → choose model → show Ready or a specific recovery action. Keep custom endpoints, context capacity and output reserve available under Advanced. Preserve separate writing and Discovery model choices and show both clearly. The UI should not require the writer to understand a token budget to begin.

For content forms, preserve current committed values until Save succeeds. **Draft preservation is mandatory**, including navigation between Story Reference records and associated memory records, and closing/reopening the app. A writer must be able to leave a detailed character biography, inspect a related memory, and return to exactly the unfinished biography without a save/discard interruption just for navigating. Maintain independent local drafts per story and record (including new, unsaved records); restore their field values and meaningful editing position. Mark recovered work as a draft. Draft persistence is not record confirmation: unfinished content must not enter committed reference records, Discovery confirmation or AI context until the writer deliberately saves it.

Persist drafts locally as they change and flush pending draft writes on normal close. If draft persistence fails, show an actionable error and protect the open edits instead of silently navigating away or claiming recovery is available. If the saved record changed while a draft was retained, preserve both and ask the writer how to reconcile them; never overwrite either automatically. Explicit discard may remove a draft only through a clear deliberate action. Offer Save Changes, Discard Changes and Keep Editing where a real decision is necessary, not on every record switch. Do not silently save an incomplete Discovery suggestion as confirmed. Put source/evidence before annotation fields, and keep the form action area visible without nested scroll traps.

Stories gains title search, recent/name sorting and an identifiable current story. Keep an explicit Open action; give History its own named entry and selected-story title. Copy, Export Manuscript, Export Story Backup and Delete remain distinct actions. Retain the subdued delete control requested by the owner, with an accessible name, confirmation and Recently Deleted recovery. Add clear native File/Edit/View routes so desktop familiarity does useful work.

Export opens with format and layout preset, optional title/author, preview and export. Customize Layout exposes the complete existing options. Keep DOCX preview's pagination qualification. Story Backup continues to preserve project material and history; a readable export is never presented as a substitute for that backup.

## 11. Shared interaction and visual rules

- Create reusable studio header, panel header, command group, source excerpt, list/detail workspace, form footer, status, confirmation and empty-state components. Consolidate recurring CSS instead of adding another one-off dialog style.
- Retain the current palette relationships. Give text, muted text, selection, focus, control borders, destructive actions and author markers separate semantic tokens. A decorative divider color is not automatically a suitable input boundary or selection color.
- Keep literary serif for prose and major editorial headings; use readable sans-serif for tools and forms. Target roughly 14 px for ordinary control text and 12–13 px for secondary metadata, then validate scaling rather than shrinking labels to fit.
- Use a consistent spacing scale and restrained corner radii. Group by alignment and whitespace; use boxes when they clarify a selected record, source or editable region. Avoid card grids, decorative gradients, excess shadows and badges on every item.
- Named tools use consistent Title Case; explanatory prose uses sentence case. Internal navigation uses a chevron, external destinations use an external-link indicator, disclosures show expanded state, and ellipses indicate a further decision.
- Distinguish a toggle, immediate action and navigation row visually and semantically. A disabled action explains the missing prerequisite near its context; it does not fail only after a click.
- Modal dialogs: appropriate initial focus, contained tab order, Escape, and focus returned to their opener. Floating tools: explicit keyboard entry/exit and no hidden focus trap. Opening a related record preserves the prior category/filter/scroll position.
- Support keyboard-only operation, visible focus, zoom/text scaling, reduced motion and non-color state indicators. Aim for no page-level overflow and no concealed primary actions at constrained supported window sizes.
- Save, writing and Discovery are separate states. A short writing status must not overwrite an unresolved save failure. Routine scan detail stays secondary; an actionable failure names what failed, whether writing is safe, and how to retry.

## 12. Implementation order and review checkpoints

| Delivery | Scope and dependencies | Reviewable exit condition |
| --- | --- | --- |
| **M6-A · Design foundation and prototype** | Agree canonical labels, command locations, story/app scope, overlay rules and shared components. Produce representative Midnight/Paper studio, selection and reference screens with normal/short-window states. | Owner can walk through writing → selected-text action → reference sheet → return and see where all existing features will live. Prototype is reviewed before broad production restyling. |
| **M6-B · Daily writing surface** | Compact shell, continuation states, title/chapter/scene distinction, Insert/format/search, selection placement and names, consistent revision tools, Focus Mode. Depends on A. | New story through writing/revision/undo/search is clear and keyboard-usable; headings round-trip without lost text; selected text stays visible. Covers UX-01, 03–05, 11 and the writing parts of 15–16. |
| **M6-C · Story Reference and return navigation** | Unified reference workspace, X-Ray preview, source-first forms, notes/directions, ownership, memory/discovery navigation and AI-use labels. Depends on shared navigation from A/B. | A writer can find/edit a character, attach a note, inspect a secret and return to the original sentence without losing state. Covers UX-02, 07–10 and reference parts of 15. |
| **M6-D · Settings and project lifecycle** | Scoped preferences, connection setup, context settings placement, Stories search/history, backup/import/export, desktop menus and concise help/shortcuts. | Open/copy/recover/export a story and change model without hunting through unrelated panels. Covers UX-06, 10, 13–14. |
| **M6-E · Integrated human validation and final fit** | Both themes, accessibility, zoom/small windows, long structured manuscripts, saving/recovery and ongoing-generation interactions. Complete relevant deferred M3–M5 checks. | Owner accepts daily workflows; blocking usability findings are resolved; remaining limitations have explicit disposition. Covers UX-12, remaining 16 and cross-cutting validation. |

Accessibility and narrow-window checks happen in every delivery, not only E. No new model tuning, retrieval engine rewrite, hosting system, multiplayer feature or elaborate dashboard is required by this plan. Engineering fixes directly needed for these interactions remain in scope.

## 13. Human validation protocol

Use short task sessions before another throughput run. Start with the owner; when available, include first-time testers who have not been coached through SRP. Vary models/configurations as real users would, but use a deterministic local fixture when isolating UI behavior. Do not confuse a provider failure with a navigation failure.

For each session record build, window size/display scaling, theme, input method, relevant settings, starting state, task, outcome, assistance needed, wrong turns and recovery. Record completion time as comparative evidence, not as a score without a baseline. Do not automatically upload manuscript or usage data.

| Task | Acceptance / evidence |
| --- | --- |
| Start a story without setup | New Story leaves the writer able to type; AI setup is optional until requested. No unexplained disabled writing surface. |
| Hand off and interrupt | Writer can explain Continue, Stop and Pause Automatic; Enter/Shift+Enter/Ctrl+Enter behave according to the displayed mode. |
| Revise a sentence and a paragraph | Exact scope is visible; preview versus direct replacement is clear; previous text is recoverable; unrelated edits survive. |
| Select at viewport edges | Toolbar never covers the active selected line; works for forward/reverse and multi-block selections, mouse and keyboard. |
| Organize the manuscript | Writer can identify/edit story title, insert/name/remove a chapter or scene marker, convert a heading back to prose, and locate the current section. Export agrees with structure. |
| Attach and retrieve a note | Source appears first; private status is understood; saved note is reachable from sidebar and reference workspace. |
| Use X-Ray and a character sheet | Correct record is identifiable; ownership and knowledge are distinct; closing returns to the original selection/location. |
| Change guidance or a model | Writer can distinguish next reply, whole-story direction and app preferences; knows which provider will receive the next request. |
| Save and recover | Story/form save states are distinguishable. Edit a lengthy character biography, navigate to an associated memory and other records, then return: every unfinished field is retained. Close/reopen the app and recover the same clearly marked drafts, including new records. Verify that draft text is absent from committed records and AI requests until Save. Exercise draft-write failure and a saved-record conflict without losing either version. A previous committed version can be inspected before restoration. |
| Export versus backup | Tester can choose a readable document or restorable project without explanation; canceling retains useful export choices. |
| Small-window/keyboard access | Test 1280×720 and a constrained window within the app's supported minimum, plus 100/125/150/200% scaling or zoom. Verify focus, overlays, labels and reachable actions, not just lack of horizontal overflow. |
| Long manuscript while working | Use both the archived 90k single-scene manuscript and a structured multi-chapter fixture. Check selection/search, reference round trips, undo, typing/scrolling during generation, and return-position stability. |

Suggested task budgets for prototype review: common sheet/note lookup within two deliberate actions after choosing its visible entry; closing a contextual task returns to writing with one explicit action; no settings detour to inspect a source. These are design targets to test, not externally mandated standards or measured current results.

Track findings by the UX IDs above with **Open → Designed → Implemented → Human Validated**, plus Deferred with a reason. A passed unit test is useful but does not change an interaction finding to Human Validated. Report recurring problems and new regressions using the existing living test methodology where they overlap continuity tests.

## 14. First proposed build slice

Start with M6-A and prototype three linked surfaces: **Writing Studio, Revise Selection, and Story Reference**. Include the title/location hierarchy and a compact handoff strip so the hardest relationships are visible together. Review Midnight and Paper side by side, then implement the accepted flow in small slices with the current editor and data intact.

This establishes the pattern every later feature must follow: an obvious purpose, an appropriate home, a clear target, accurate state, and a reliable way back to the writing.

## Source audit map

Paths below identify the reviewed baseline implementation, not instructions to replace entire modules.

| Findings | Main source locations |
| --- | --- |
| UX-01, 03–06, 11, 16 | `src/main.ts`: studio markup, `updateSelectionQuick`, settings routing, `updateOutline`, handoff and focus controls; `src/style.css`: shell, theme and responsive rules. |
| UX-02, 07–10 | `src/references.ts`, `src/continuity-controls.ts`, `src/discovery-controls.ts`, `src/xray-controls.ts`, `src/pinned-notes.ts`, `src/writing-controls.ts`. |
| UX-05, 15 | `src/paragraph-tools.ts`, `src/selection-tools.ts`, `src/main.ts` generation-history presentation. |
| UX-11 | `src/editor/search.ts` open/close behavior; individual dialog and floating-tool lifecycle handlers. |
| UX-12 | `src/style.css`: Paper `--muted`/`--surface`, `.ProseMirror ::selection`, focus/author markers and target sizes. Contrast calculations use source color values, not antialiased screenshot samples. |
| UX-13–14 | `src/library.ts`, `src/export-controls.ts`, `src/manuscript-export.ts`, `desktop/main.ts` application menu. |

The task did not change these application files, run AI generation or repeat the engineering test suite. Documentation was checked for whitespace errors and internal file-link targets. Production behavior and existing user data remain unchanged.
