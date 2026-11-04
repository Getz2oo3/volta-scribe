# VoltaScribe Project Plan

Updated: November 4, 2026

VoltaScribe (VS), formerly the Simple RolePlay project, is a cooperative storytelling editor. One human writer and one AI writer contribute paragraph-form prose to the same editable document. Its default experience is New Story, start writing, and let the AI continue from the prose. Character assignments and worldbuilding are optional configuration that can come later. Either writer may introduce supporting characters through prose. The product serves the owner's preferred writing workflow; competitor feature lists do not define its scope.

This plan records the agreed first version and its implementation checkpoints. Milestone 1's baseline commit is the owner-supplied SHA `2e933009b36ec690be762e23fa2272cdf3fd4efa`. The [Milestone 1 checkpoint](docs/milestones/MILESTONE_1.md) records its provider and editor evidence. The [Milestone 2 checkpoint](docs/milestones/MILESTONE_2.md) captures local story storage, writing tools and the [Windows desktop conversion](docs/milestones/DESKTOP.md). The owner authorized committing and pushing this progress checkpoint on October 29 while away from the PC; this records current progress without declaring all validation complete. The owner otherwise handles checkpoint commits and pushes through GitHub Desktop; the earlier separately authorized planning/design commit is `b0f2f0f`.

The owner expanded Milestone 0 on October 27 to include AI handoff and restraint: when the AI contributes, how much narrative initiative it takes, and how response preferences constrain its presence. These implemented controls are included in the committed Milestone 1 checkpoint. Existing provider evidence remains valid; the later milestones retain their numbering.

## Beta transition — November 4, 2026

The owner approved beginning production integration of Final Design Proposal 2.5 and designated version **0.5.0 Beta**, preparing the first public build. Feature development is complete for the current scope; integration, testing, usability refinement and bug fixes continue. Beta does not mean final release or completion of every M6 acceptance check. The accepted design branch was merged through PR #1; the connected-app integration is recorded in [the Beta checkpoint](docs/releases/VOLTASCRIBE_0_5_BETA.md).

Use **VoltaScribe** or **VS** in current product copy. Keep the existing installer identity, application-data directories, protocol and backup identifiers for compatibility. Historical milestone records retain their original project name.

## Product principles

- Desktop first. The owner selected a Windows desktop application as the primary delivery path on October 29. Use Electron with the existing web-based editor and local services. A publicly hosted version is deferred; reusable editor, storage and provider boundaries should keep that option practical without making it a current release requirement.
- Writing comes first. This is an editor, not a game. Do not add RPG statistics, combat, dice, inventory management, quests, progression, or game rules.
- Simple means a low barrier to writing. New Story opens the editor immediately without requiring a title, premise, character sheet, world description, or setup wizard.
- Form and function are first-version requirements. Deliver an elegant, cohesive writing environment; visual design is part of the work from the beginning.
- The manuscript is authoritative. The writer can revise it freely; AI prose remains ordinary editable text.
- Authorship is invisible metadata, available on demand with timestamps and revision provenance. It never restricts who may edit prose.
- Do not add persistent AI suggestions that continually offer to improve or rewrite the writer's prose. Assistance is deliberately invoked; cooperative continuation is a separate behavior.
- The human and AI take narrative turns, while the human can continue editing during AI generation.
- Main characters may be assigned through optional setup or established as the prose develops. Respect established control of dialogue, actions, reactions, and internal thoughts. Missing character assignments must not block writing or generation.
- Roleplay is the default collaboration mode, with optional I write / AI writes character names or descriptions in Story Notes. Co-writing explicitly permits the AI to author the whole cast. This choice is independent of Automatic/Manual handoff. Both modes use the same manuscript; switching to Co-writing keeps assignments available for returning to Roleplay. A new story starts in Roleplay with blank assignments.
- Both writers can introduce NPCs. Supporting characters do not require forms before appearing in prose.
- Store manuscripts, revisions, memory, continuity records, summaries, and search indexes locally.
- Keep story state independent of any AI provider or its conversation history. Switching models must not require restarting the story.
- Design and validate for manuscripts of 80,000 words and beyond. Continuity assistance should be inspectable and correctable; it cannot guarantee perfect recall or eliminate all contradictions.
- Give the manuscript 80 to 90 percent of visual attention. Use a literary serif, generous margins and a comfortable reading column, with restrained sans-serif controls.
- Keep the everyday interface quiet: manuscript, two collapsible panels and discreet contribution controls. The AI has an inline presence without chat bubbles or a permanent avatar.

## First version scope

| Area | Included in version one | Deferred |
| --- | --- | --- |
| Delivery | Windows desktop application, Electron shell, automatic local-service startup, installer and persistent application data | Public web hosting, cloud accounts/sync, macOS/Linux release validation and automatic updates |
| Design | Modern writing studio, literary serif, Midnight and Paper themes, collapsible panels, Focus Mode, typography controls, optional typewriter scrolling and polished accessible interactions | Themes beyond Midnight and Paper and custom theme authoring |
| Writing | Bold, italics, underline, strikethrough, limited headings, inline spellcheck, manuscript find and replace with match navigation, human-aware undo and redo, document/scene/selection word counts, scene breaks, optional scene names and bookmarks | Publication layouts and advanced editorial analysis |
| Writing assistance | Editable reference notes with source links, passage annotations and out-of-character instructions, selection-based AI alternatives, manuscript X-Ray with interactive database references | Full passage revision comparison and automatic entity discovery |
| Local projects | Create and reopen stories, story library, autosave, recovery, recoverable revisions | Cloud sync and shared libraries |
| Cooperative contributions | Manual and automatic continuation controls with trigger behavior settled during design, Brief/Balanced/Detailed contribution lengths, streaming, stop/edit/continue, retry, paragraph and selected-text revisions with previous versions retained, invisible authorship | Multiple AI writers |
| Story setup | Immediate New Story plus an optional configurable path for plot, characters, world, ownership rules and writing preferences; editable later | Elaborate character templates and worldbuilding management suites |
| AI connections | ChatGPT plan sign-in where supported, LM Studio, configurable OpenAI-compatible API connection | Other provider-specific adapters and Ollama-specific setup |
| Continuity database | Characters, locations, key events, plot threads, knowledge and beliefs, source references, manual corrections and pinned notes | Relationship visualizations and comprehensive automatic NPC tracking |
| Context | Recent verbatim prose, scene summaries, exact and semantic retrieval, capability-dependent retrieval tools, context inspection | Advanced autonomous memory maintenance and extensive literary analysis |
| Portability | Plain-text and Markdown exports, complete project backup and restore | DOCX and PDF publishing |

## Design and first use

The visual direction is a contemporary, sophisticated, comfortable writing studio with restrained atmosphere. The detailed [visual design brief](docs/design/VISUAL_DESIGN.md) preserves the owner's requirements and supplied reference images. Its theme directions, panel layout, AI presence, everyday writing tools and Focus Mode are first-version requirements.

The default path is New Story, an immediately focused writing surface, and an AI continuation based on the writer's prose. Create an untitled local document automatically and save it without requiring naming or organizational decisions. Reuse the selected AI connection and writing defaults across stories. If no connection is available, keep writing usable and offer a compact connection action when AI is needed; do not force a story-setup wizard.

Offer an optional Configure Story path for writers who want to establish a plot or premise, characters, world context and style before starting. All fields are optional and the same configuration remains available from an existing story. Both paths create the same kind of document; moving from a spontaneous start to a planned story needs no conversion or restart. World context in version one is editable notes, not a separate worldbuilding subsystem.

Quick start must not demand character registration before the AI responds. The AI uses the prose to pick up voice, perspective, tone and the immediate situation, treating uncertain interpretations as provisional. Preserve apparent human-character agency and avoid imposing an elaborate premise or definitive ownership where the text leaves them open. Explicit configuration and later corrections take precedence over inferred preferences. Continuity records can begin empty and grow as the story develops.

Use a literary serif in the Baskerville direction for prose and a restrained sans-serif for controls. Explore Midnight and Paper palettes from the references. The manuscript fills the available center area between panels, with adjustable margins rather than a fixed narrow reading column. Character records, context inspection and model settings remain secondary to the manuscript.

Provide a left manuscript navigator for chapters, scenes and bookmarks, and a right Story Notes panel for story reference, character summaries, setting and pinned facts. Keep configuration in a Settings dialog organized into Collaboration, AI connection and Appearance; Story Notes provides a shortcut to it. Both side panels are collapsible, hidden by default during active writing, and accessible through a click or shortcut. Contribution-history placement is optional and remains to be designed. Focus Mode gently fades nonessential controls and reveals them through pointer or keyboard interaction without shifting the prose.

Design the empty document, active writing, AI streaming, stop, failure and recovery states together. AI generation uses a subdued margin line and compact activity indication; details appear on demand through hover or keyboard focus. Preserve readable contrast, visible keyboard focus and reduced-motion behavior. Evaluate appearance and interaction quality at the editor milestone, not only in final cleanup. Exact fonts, color values and dimensions remain open within the agreed direction.

Keep the generation stop control discreet. Clearly distinguish ending the current contribution from pausing future automatic continuation; do not imply that a stopped provider stream can resume. Preserve partial prose, cursor position and reading position without forced scrolling during generation. Optional typewriter scrolling follows the human's active writing line, not the AI stream, and yields to deliberate browsing of earlier prose.

The owner requested Automatic handoff from the initial prototype, with a Manual toggle/override, on October 27, 2026. Automatic is the starting default. The first trigger to evaluate is Enter on an empty final paragraph after human prose changes: the first Enter creates a normal paragraph, and a second Enter yields one AI turn. Continue/Ctrl+Enter remains an explicit override in either mode. Pause auto affects future handoffs only; Stop ends current output and pauses automatic handoffs until Resume auto or a deliberate mode selection. Resuming or switching modes does not itself generate. Automatic continuation must not chain AI turns or queue a new turn merely because the writer edited during generation. A typing pause alone never counts as a completed turn. Refine the trigger through actual use while retaining these controls from the outset. Brief/Balanced/Detailed remain contribution-length preferences.

## Everyday writing and assistance

Keep everyday tools accessible through standard shortcuts and discreet contextual controls. Include bold, italics, underline, strikethrough and a small set of heading styles. Provide inline spelling suggestions without unsolicited autocorrection of character names. Support ignoring or accepting story-specific names; choose the spelling implementation during editor evaluation.

Find and replace covers the full manuscript with next and previous match navigation, single replacement and replace all as reversible edits. Show document, current-scene and selected-text word counts unobtrusively. Scene breaks use a tasteful divider such as `* * *`, with optional names. Include font family, size, line spacing, margins and paragraph spacing controls as reading and writing preferences; comfortable defaults require no setup.

Distinguish human edit transactions from incoming AI text in undo history. Standard undo should undo the writer's last edit even while AI text arrives, without forcing them to undo streamed tokens first. Generated contributions and their revisions need coherent recoverable history and deliberate removal or replacement controls. An undo must not restart a canceled generation or erase unrelated human edits.

Version one includes lightweight passage-attached annotations and out-of-character instructions, such as a reminder about a character's knowledge. These are local metadata, excluded from manuscript prose and ordinary fiction exports, and available to relevant generation requests as instructions rather than story events. They do not automatically rewrite the selected passage. Preserve their anchors across nearby edits and show when deleted or replaced source text leaves an annotation unanchored, instead of silently attaching it to unrelated prose.

Story Notes and source-linked reference records are implemented. On October 29 the owner brought selection-based AI editing and manuscript X-Ray into Milestone 3. Selected-text actions reuse paragraph action capabilities, operate only on the chosen range and preserve recoverable prior text; proposals receive explicit acceptance. X-Ray exposes connections to local character, location, lore and other story records through selectable highlights and context actions. It opens the existing record editor as a sheet rather than creating duplicate records. Automatic entity discovery, extracted facts and model-context retrieval remain in the continuity milestone. A full passage-by-passage comparison interface remains deferred.

## Writing workflow

1. Select New Story to begin writing immediately, or choose optional story configuration before entering the same editor. No story metadata or character assignment is required.
2. Write directly in the manuscript. A contribution may contain several paragraphs. Store authorship and contribution boundaries without presenting the manuscript as chat bubbles.
3. Hand off for an AI continuation through the interaction selected during experience design. Capture a document revision and assemble context from the prose, defaults and any optional story configuration.
4. Stream the contribution into a stable document location without moving the human's cursor or replacing their edits elsewhere.
5. Allow editing elsewhere during generation. Editing the active AI contribution stops generation before applying the edit.
6. Stop retains partial prose for editing or deletion. Mark incomplete contributions as drafts until retained; they do not silently establish continuity facts.
   After stopping, the writer can edit the partial sentence and Continue from the revised manuscript through a new generation request. Cancel late text from the old request. Automatic handoffs remain paused until explicitly resumed; Continue is a single-turn override and does not resume automatic starts.
7. Regenerate retains the previous version until a replacement is selected. Discarded alternatives must not enter canonical memory.
8. If relevant source prose changes during generation, indicate that the output used an earlier revision. The next turn uses the edited story, not stale provider history.

The normal retained AI contribution becomes part of the manuscript without a separate fact-approval step after every turn. Out-of-character instructions stay separate from narrative prose. Basic writing and saving continue when no model is connected.

## Application architecture

The primary deployment is a Windows desktop application built with Electron, as selected by the owner on October 29. Reuse the existing writing surface, TypeScript services, SQLite story data and provider adapters. Browser access remains useful for development, but maintaining a separate browser release is not a version-one requirement. Public hosting is deferred and would require its own account, storage and local-model-access design.

| Component | Responsibilities |
| --- | --- |
| Shared editor in a desktop window | Prose editing, formatting, selection, stable contribution positions, generation controls, story notes and context inspection |
| Electron application shell | Window lifecycle, local runtime startup/shutdown, native file dialogs, application-data paths and desktop packaging |
| Local service | Persistence, document revisions, generation lifecycle, context assembly, retrieval, provider connections and summary scheduling |
| Local SQLite database | Manuscript structure and revisions, contribution metadata, continuity records, sources, summaries and search metadata |
| Provider adapters | Authentication, supported settings, model discovery where available, request conversion, streamed text, completion, cancellation and errors |

The implementation uses TypeScript, ProseMirror and SQLite. Electron is the selected desktop path; no C# or C++ rewrite is planned. Separate the local runtime from Vite's development middleware before packaging. Keep privileged filesystem/credential access outside the editor renderer and expose a narrow, validated application boundary. Verify the bundled runtime's SQLite support, provider connections and authentication callback handling rather than assuming the development configuration can be shipped unchanged.

One human editing while one AI contribution streams does not require a full multi-user synchronization service. Preserve stable document identities and revisions so future collaboration remains possible, but defer full multi-human synchronization.

## AI provider strategy

The writing layer issues one provider-independent request: produce the next contribution from these instructions and this story context. Provider adapters handle protocol differences. Supported controls must reflect the selected provider and model; do not assume every model supports temperature, the same context size, structured output, or reliable tool calls.

- ChatGPT plan sign-in is the preferred account-backed connection. Validate the supported local-project integration, account access, available models, streaming and cancellation before committing to its implementation. Plan eligibility and usage limits apply; sign-in does not import existing ChatGPT conversations or memory.
- LM Studio is the user's existing local model host. Integrate its local server; do not require installing Ollama.
- Include a configurable OpenAI-compatible API connection, with additional provider-specific adapters possible later.
- Direct ChatGPT plan-backed text generation is the first route to investigate. Codex App Server is an optional integration alternative if its capabilities justify the added lifecycle management; it is not a required separate first-version feature.
- Keep credentials outside manuscripts and the repository. The local service handles connections; do not expose secrets in document exports or logs.
- Display which connection is active. Never silently switch local generation to a remote provider or change billing routes after a failure.
- Preserve partial output on failures and distinguish completed, interrupted, and failed generations.

Local storage does not imply local inference. Selecting ChatGPT or another remote service sends the selected context to that service for the request. Selecting a locally hosted LM Studio model provides local inference. Summary generation should also have an explicit provider choice and should not cause an unexpected remote transfer.

## Local continuity database

The database is included in version one. It stores the manuscript and an inspectable record of what the story establishes. Derived continuity records never silently override the prose.

| Record | First-version information |
| --- | --- |
| Story and structure | Identity, lightweight chapters and ordered scenes, bookmarks, manuscript content, document revisions and scene boundaries |
| Contribution and revision provenance | Original contributor, contributing actors and timestamps, stable document locations, human edits to AI prose, generation status, source revision and retained or discarded alternatives |
| Character | Name, aliases, description, first appearance, relationships and last established situation |
| Location | Name, description, connections to other places and associated events |
| Key event | What occurred, participants, location, source scene and any explicitly established chronology |
| Plot thread | Promise, mystery, conflict or unanswered question; supporting events and unresolved or resolved state |
| Knowledge and belief | Who knows, suspects or believes a proposition, with uncertainty and supporting evidence |
| Source reference | Supporting passage identity, document revision, exact supporting text or recoverable excerpt and validity status |
| Summary | Scene coverage, source revision, generated text and freshness status |
| Writer note | Explicit instruction, correction or pinned fact, distinguished from automatic extraction |
| Passage annotation | Anchored passage and revision, note or out-of-character instruction, author, timestamps and unanchored status after source removal |

Preserve changes over time. A relationship change or movement between locations should not erase earlier history. Document order and fictional chronology may differ during flashbacks; record only chronology that is actually established.

A paragraph may contain both AI-originated text and later human revisions. Preserve that distinction rather than labeling all of its current text as solely AI- or human-authored. Authorship and timestamps are inspectable through hover or keyboard action and survive save/reopen and full-project backup. Metadata never locks prose. Multiple AI writers remain deferred even though the provenance model should allow distinct actor identities.

Separate observed events, beliefs, inferences and unknowns. For example, "Mara suspects Elias read the letter" does not establish that he read it. Character knowledge is distinct from information available to the narrator or reader.

New NPCs and events are valid creative additions. Claims about already established shared history require grounding in the manuscript or explicit writer notes. A source link provides traceability but does not by itself prove that an AI interpretation is correct.

Provide a compact Story Notes panel for characters, locations and plot threads. Allow inspection, correction and pinning. Begin with editable records and source-linked extracted suggestions; broad autonomous NPC discovery and merging can wait. Avoid mandatory bookkeeping after every contribution.

## Context and retrieval

Assemble each generation's context from the selected document snapshot, using a budget appropriate to the chosen model and reserving room for output.

1. Include default writing guidance and any configured or established writing preferences, main-character descriptions and ownership rules. Missing setup fields do not block generation.
2. Include relevant pinned notes and current scene information.
   Include relevant out-of-character instructions separately from story facts and from annotations intended only as personal notes.
3. Preserve recent prose verbatim to support voice, pacing and immediate continuity.
4. Retrieve relevant established facts, scene summaries and original passages connected to present characters, locations, objects and unresolved threads.
5. Allow capable models to request additional bounded story searches, character history or passages with neighboring paragraphs.

Automatic context assembly is the baseline, including for models that cannot reliably call tools. Optional model-directed retrieval uses the same source revision as the active generation.

Use complementary retrieval methods:

- Structured database queries for questions such as unresolved promises involving a character.
- Exact text and alias search for names, phrases and specific objects.
- Semantic search for passages relevant by meaning even when wording differs. Use a local embedding model where configured; support a clear text-search fallback when embeddings are unavailable.

Scene summaries remain linked to their original passages. A short overall synopsis may help navigation, but do not rely on repeatedly compressing a single running summary as the only memory. Keep the original text and scene-level evidence available.

Editing or deleting a passage invalidates affected extracted facts, summaries and search entries. Exclude stale derived material until refreshed. Refresh affected scenes after stable changes rather than requesting a new summary for every keystroke. Deleted prose may remain in recoverable history but must not appear as current canon.

Provide a collapsible Context used view showing the source passages and notes that informed a contribution. Let the writer correct memory or pin important details without disrupting normal writing.

## Delivery milestones

Each milestone ends with a reviewable checkpoint. The owner decides when to commit and push through GitHub Desktop. Do not create commits or push changes on the owner's behalf unless subsequently requested.

### Milestone 0 Project foundation, AI handoff and restraint

Status: expanded and ready for owner evaluation. Planning/repository setup, handoff controls, optional character ownership and the dedicated AI Writing tab are implemented in the prototype. Background notes and one-turn direction are now distinct. Synthetic comparisons ran through ChatGPT and LM Studio; model adherence remains a limitation, with evidence recorded in `docs/milestones/MILESTONE_1.md`. This does not close the checkpoint without owner review.

- Maintain the agreed plan and private repository; leave checkpoint commits to the owner unless separately authorized.
- Establish Automatic/Manual handoff, explicit override, pause/resume and stop/edit/continue as part of the foundation. Preserve immediate writing without required setup.
- Establish Roleplay ownership boundaries and optional Co-writing. Response preferences must not override character ownership.
- Add a dedicated **Settings → AI Writing** section. Keep Story Notes focused on story reference and AI connection settings focused on provider/account/model configuration.
- Separate response length (Brief/Balanced/Detailed), initiative (Follow my lead/Balanced/Proactive), pacing (Slow burn/Measured/Brisk), and creative freedom (Grounded/Balanced/Inventive). Avoid an ambiguous single “Aggressive” control.
- Support optional writing-style guidance and a separate content-preferences section. Include functional 18+ / NSFW allowed and No app limit choices out of the box, across providers. These remove application-imposed detail limits; the selected model remains the ultimate governor. A preference does not promise unsupported model behavior or override provider restrictions.
- Treat story background and planned future developments as context, not instructions to introduce every development in the next contribution. Keep explicit next-turn direction distinct from background notes.
- Evaluate Follow my lead, Measured pacing and Balanced creativity as the initial Roleplay defaults. Longer replies or greater creative freedom must not implicitly accelerate the plot or take the human's turn.
- Apply changed response preferences to the next request, leaving the running contribution's settings stable. Explain creative preferences in writing terms; do not imply a universal temperature control across providers.

Acceptance: the repository foundation is available, the writer can control when and how the AI contributes without required setup, and the AI Writing settings are implemented and evaluated with supported connections. A quiet greeting with a future-event premise must leave room for the immediate interaction rather than immediately spending multiple plot developments. Compare restrained and proactive settings, verify human-character boundaries, and record model-dependent limitations. Handoff timing and narrative restraint are both part of this checkpoint.

October 28 owner-requested addition: implement paragraph authorship markers and explicitly invoked paragraph actions now. Completed actions update the selected paragraph directly, mark it Revised and retain restorable alternatives; no accept/discard gate is required. Include Redo, Expand, Correct grammar, Polish wording and a custom instruction, with an extensible action registry. Keep human/AI origin separate from subsequent editing. The prototype now supports these in-memory identities and versions; durable revision/provenance storage still belongs to the persistence milestone. Provide a collapsed viewer for provider-supplied thinking output or public summaries, separate from manuscript prose and without exposing private reasoning.

### Milestone 1 Experience design and provider feasibility

Checkpoint: committed by the owner on October 28 at `2e933009b36ec690be762e23fa2272cdf3fd4efa`.

Status: committed and accepted as the baseline for Milestone 2. The approved visual baseline, editor experiment and live LM Studio streaming/cancellation checks are in place. Automatic/manual handoff, pause/resume, ChatGPT sign-in, protected account storage, model discovery and visible account-backed generation work. On October 28 the owner reported ongoing interaction testing was going well, then confirmed remote API generation with Claude Sonnet 5.5 and supplied screenshots of the model selection and AI prose in the manuscript. Saved named API connections support OpenAI-compatible Chat Completions and Anthropic native Messages, with protected keys, catalog discovery and manual model IDs. A live LM Studio continuation also verified the configurable compatible path. The owner's remote test closes the outstanding remote API feasibility check; it does not certify every service/model or establish the exact transport used from the screenshots alone. Extended IME/accessibility and long-document validation remain explicit later checks. Further implementation proceeds from the committed checkpoint.

- Define the immediate New Story flow and the optional Configure Story path.
- Explore the agreed writing-studio direction in Midnight and Paper, with both panels, Focus Mode and restrained inline AI presence; refine typography and interaction states before editor implementation.
- Carry the Milestone 0 handoff and narrative-restraint decisions through visual design and provider evaluation; preserve the ability to write without character setup.
- Evaluate editor support for spelling, typography preferences, passage anchors and undo behavior during concurrent AI insertion.

- Validate ChatGPT plan sign-in and a completed request through the supported integration.
- Connect to the user's LM Studio server and validate streaming.
- Validate the configurable API connection.
- Establish the common provider interface and capability handling.
- Check completion, stop behavior, unavailable models, failed requests and expired authentication.

Acceptance: the initial design expresses an elegant writing surface and immediate start, and supported connections and their limitations are demonstrated without building the full editor. If ChatGPT eligibility blocks the preferred route, record the limitation and resolve that decision with the owner rather than silently substituting API billing.

### Milestone 2 Editor and local data foundation

Status: complete and owner-accepted October 29, 2026, following the owner's report that everything appears to function correctly after review. Implementation and desktop conversion are committed at `915c0377adbd450af325ecb8933d74da799a7d05`. SQLite autosave/reopening/recovery, structured backups, writing tools, section navigation and source-linked references are in place. See [Milestone 2 verification and limitations](docs/milestones/MILESTONE_2.md). Remaining desktop release/development checks, broader long-document rendering, IME and accessibility hardening remain separately tracked; acceptance does not imply those checks were performed.

- Implement create, open, edit, save, reopen and export.
- Make New Story open an untitled document with focus ready for writing, with no required setup fields.
- Apply the visual design brief in both themes and assess typography, spacing, hierarchy and interaction states as part of this milestone.
- Add the collapsible manuscript navigator and Story Notes panels, keyboard access and Focus Mode.
- Add bold, italics, underline, strikethrough, limited headings, inline spellcheck, manuscript find and replace, word counts, scene dividers and optional names, lightweight chapters, bookmarks and stable document identities.
- Add typography preferences, optional typewriter scrolling and standard shortcuts without crowding the manuscript.
- Establish human and AI transaction origins for undo and recoverable authorship/timestamp history; add lightweight annotations with stable passage anchors.
- Introduce SQLite storage and versioned database migrations, manuscript revisions, autosave and recovery.
- Establish continuity entities and source references in the data model from the start.
- Add a minimal Story Notes panel with manually editable characters, locations, plot threads and pinned notes.
- Check long-document editing early before committing to an editor implementation.

Acceptance: New Story leads straight to a visually considered, usable writing surface without setup; the application works without AI, recovers saved work, and stores inspectable story notes with source links.

### Desktop delivery checkpoint

Status: implemented and owner-reviewed October 29. The Windows installer, packaged Electron window, independent local runtime, native file dialogs and close/save handshake are working. The owner confirmed installation and ChatGPT operation on a second machine, then reported successful overall review. See [desktop verification](docs/milestones/DESKTOP.md) for completed checks and remaining release/development validation. Existing milestone numbering and the owner's Git checkpoint workflow remain unchanged.

- Extract persistence and provider services from the Vite development server into an independently startable local runtime.
- Add the Electron window using the existing Midnight/Paper writing surface. Launch and stop required services automatically; ordinary use must not require a terminal, separately installed Node.js or a browser tab.
- Store stories and credentials in a stable per-user application-data directory, separate from installed files and the repository. The owner explicitly chose a fresh desktop start on October 29: do not migrate disposable development stories or credentials. Portable story import remains available. Revalidate protected credentials in the packaged application.
- Flush pending saves on normal close, handle failed saves without silently losing writing, cancel active generation cleanly and prevent competing app instances from corrupting state. Preserve the existing recovery and revision safeguards.
- Verify LM Studio, ChatGPT sign-in and API connections in the packaged runtime, including cancellation, restart, offline writing and sign-in callbacks through the system browser.
- Produce a Windows installer and test launching, closing, relaunching and installing a newer build without losing stories. Native open/save dialogs should support backups and exports. Decide signing/distribution requirements before broader distribution; automatic updates can follow later.

Acceptance: launch Simple RolePlay from a normal Windows shortcut, start writing immediately, save/reopen existing stories and use supported AI connections without starting a development server manually. The installer includes the required runtime; local data survives app restarts and replacement of installed application files. Public hosting is not required for this checkpoint.

### Milestone 3 Cooperative writing

Status: approved scope commit `e83065c3c4a17442c9a82e58b20c7c30b89256be` implemented in 0.2.4 and accepted by the owner with completion commit `156cacc126f452dcc97540e8f5d14d4dfbaa1508` on October 30, 2026. Most core cooperation shipped during M1, with persistence added in M2. Selected-text actions and anchored private notes with recent sidebar previews, X-Ray/manual occurrence links, aliases/lore sheets, scoped AI instructions, generation records and mixed-origin merge labels are now implemented. See [the M3 checkpoint](docs/milestones/MILESTONE_3.md) for behavior and focused evidence. Broad interaction/provider verification remains deferred to final polish as requested.

Already implemented: continuation from opening prose without setup; optional notes/ownership/writing preferences editable later; Automatic/Manual handoff; streaming; Stop versus Pause auto; fresh continuation after interruption; paragraph Redo/Expand/Grammar/Polish/Custom actions with saved alternatives; concurrent editing and active-range interruption; origin/timestamp markers and Focus Mode; separate human undo and a live older-context warning. Existing behavior and evidence are the baseline, not features to rebuild.

Approved M3 feature scope — implemented in 0.2.4:

The following requirements are retained as the scope record, not an outstanding task list. October 30 readiness review: no remaining feature work identified within the agreed M3 scope. Owner-reported usability refinements and the broad verification matrix are explicitly deferred to M6; the owner completed the Git checkpoint at `156cacc126f452dcc97540e8f5d14d4dfbaa1508`.

- Add persistent passage-attached out-of-character instructions, distinct from personal annotations and story facts, with explicit participation in applicable AI requests.
- Add AI actions for highlighted text: words, sentences or longer ranges. Reuse the action vocabulary, constrain output to that range, preserve surrounding text/formatting and record recoverable accepted revisions. Keep the paragraph action path available.
- Add an optional X-Ray viewing state exposing database-connected names, places, lore terms and linked passages. Support compact context actions and direct opening of the corresponding character/location/lore sheet. Resolve known names/aliases and explicit links locally; allow linking or creating a record from selected text. Keep ambiguous matches distinguishable from confirmed links.
- Extend the reference model with stable entity identities, aliases, occurrence/range links and a lore category as needed for X-Ray. Manual record changes, links and aliases save with the story and survive export/import. Do not equate a highlight with automatic fact extraction or AI context inclusion.
- Persist generation provenance: source revision, model/connection identity without credentials, applicable request settings and completed/interrupted/failed status. Preserve a meaningful stale-context relationship after reopening.
- Resolve mixed-paragraph attribution scope. Current origin plus human-edit/revision labels remain the baseline; exact word-by-word actor attribution is not silently added as a prerequisite for selected-text editing or X-Ray.

Feature acceptance: a writer retains the existing start-writing experience, can request and recover an AI edit to precisely selected text, can use X-Ray to inspect/open/edit the correct story record without losing manuscript position, and can retain passage instructions and generation provenance across save/reopen. The broad provider/interaction verification matrix is scheduled for final polish rather than blocking continued feature development. Focused checks for new persistence, range replacement and record-link behavior remain part of implementing those changes.

### Milestone 4 Database continuity and retrieval

M4 is implemented in the 0.4.0 working tree (October 31), ready for owner review and checkpoint commit. It includes incremental discovery, source-linked story memory, character knowledge and secrets, original-manuscript retrieval independent of Discovery, model-aware context assembly, correction-aware invalidation and Context Used inspection. Local semantic expansion uses manuscript vocabulary relationships with a text fallback; no pretrained embedding service is installed. Retrieval runs before requests for every provider; optional model-invoked retrieval tools are not required or enabled. See [M4 implementation and evidence](docs/milestones/MILESTONE_4.md). M5 retains 80,000-word usability/continuity validation and M6 retains the agreed polish backlog and broad integration matrix.

- Analyze changed passages after a contribution finishes or a section settles, rather than every keystroke. Use an explicitly configured analysis provider; do not silently send local writing to a remote model.
- Create provisional records for clear discoveries, retaining source passages and revision information. Distinguish entity recognition from factual assertions about identity, relationships, knowledge or significance. Ambiguous identities, inferred relationships and possible plot threads remain suggestions; plans and character beliefs do not become observed events.
- Expose discoveries through X-Ray and the existing record sheets for inspection, correction, confirmation, rejection or merging. Keep writing uninterrupted; do not require a form-by-form approval queue after every turn. Keep provisional or disputed material distinguishable from established facts when assembling model context.
- Track changes in established facts, character knowledge and unresolved threads without overwriting earlier history. Reconsider affected discoveries after source edits or deletion, respecting writer corrections.
- Provide an optional, editable Knowledge & Secrets section inside character sheets. Keep in-story knowledge, permission to include a secret in AI context, and permission to reveal it separate. Writers can make an AI-controlled character's secrets available for portrayal without making them known to other characters or authorizing disclosure. See the October 31 secret-handling requirements in the M4 progress document.
- Add scene summaries, source-linked extracted suggestions and inspectable character knowledge and event records.
- Build on M3's manual entity identities, aliases and X-Ray links for exact search and structured retrieval, then add local semantic retrieval with a text fallback. Automatic recognition proposes reviewable candidates rather than silently establishing story facts.
- Assemble context within model-specific budgets and provide optional retrieval tools.
- Invalidate and rebuild affected derived records after manuscript edits.
- Add Context used inspection and writer corrections.

Acceptance: the manuscript can produce inspectable, source-linked discoveries without mandatory bookkeeping; X-Ray lets the writer correct the developing memory; earlier events can inform current writing; retrieved evidence matches the current manuscript revision; and continuity works without relying on provider-owned conversation memory.

### Milestone 5 Long manuscript validation

**Complete under the owner's November 1, 2026 scope clarification.** M5's large-manuscript testing and remediation pass is complete; M6 is the next phase for continued testing, usability polish and final design. This milestone status does not close individual issues or claim that every original validation item has passed. The owner committed the 0.4.8 completion checkpoint at `f865e992486c9d66ca6f93424cecccca8968a11e`.

- Exercised an actual manuscript beyond 80,000 words: Test #2 reached 90,357 words through 229 Human/AI exchanges, with recurring entities and continuity probes.
- Observed continued writing, scrolling, saving and generation insertion at that length. These are recorded usability observations, not universal performance guarantees or formal latency measurements.
- Preserved test settings, outcomes and evidence; distinguished SRP retrieval/scheduling/storage failures from model evidence-following and role-boundary failures.
- Implemented the five prioritized SRP fix areas in 0.4.8: packaged token counting, relevant/current-state retrieval, Discovery recovery/progress, completion status, and compressed/deduplicated history. Targeted verification includes six successful retrieval replays, 177 automated tests, live packaged Dark Scarlett token counting, and backup fidelity/size checks.

Scope disposition: long-document interaction, multi-scene/chapter coverage and continuity-safeguard checks belong to M6's final usability/quality pass. Post-patch behavior and provider/context variation are ongoing testing responsibilities across updates, not standalone milestone gates. Test #3 continues the living methodology rather than reopening M5 merely because testing continues.

Acceptance: the target manuscript length has been exercised, the observed editor behavior and continuity limitations are documented, and the prioritized SRP remediation pass has been implemented with targeted verification. See [test evidence and issue status](docs/testing/LARGE_MANUSCRIPT_CONTINUITY_TESTS.md).

### Milestone 6 Everyday usability and final polish

November 1 scope clarification: this phase includes continued testing and final design alongside polish. The checks transferred from M5 remain visible here without being represented as completed.

**Human usability first:** before further AI/continuity fine-tuning, follow the [M6 UX review and interface plan](docs/design/M6_UX_REVIEW_AND_PLAN.md). It records the 0.4.8 desktop walkthrough, source audit, external UX/accessibility research, prioritized findings and a proposed sequence: shared design/prototype, daily writing surface, Story Reference/navigation, settings/project lifecycle, and integrated human validation. Preserve Midnight/Paper and the literary studio identity. Professional composition must not become corporate styling. This is a plan, not a claim that the redesign or validation is complete; the existing polish items below remain tracked.

- [ ] **Long-document interaction and structure:** exercise multiple scenes/chapters, typing, selection, find/replace, word counts, typewriter scrolling, mixed-authorship revision recovery and annotation anchoring on a long manuscript. Check editing/scrolling during generation and background continuity work, panel transitions and Focus Mode; verify caret/selection stability and absence of forced scrolling or layout jumps. Test #2's 90,357-word manuscript used one editor scene, so structured-manuscript coverage remains outstanding. Record measured performance where useful and distinguish it from observations.
- [ ] **Continuity safeguards:** verify source corrections/deletions remove stale derived facts from active context, discarded alternatives and incomplete drafts do not establish canon, and structured character knowledge/secret access remains correct in the integrated application. Existing focused tests remain evidence; this is the final combined quality pass on the completed workflows.
- [ ] **Story title, chapter/scene headings and current-section clarity** (owner feedback, October 30, 2026): establish a clear visual hierarchy and concise, consistent labels for the story title, chapter headings, scene headings and the current-section indicator. Writers must immediately understand what they are editing and whether it is story metadata, a heading in the manuscript, or navigation context. The current-section indicator must not resemble an additional editable title or ambiguously duplicate manuscript headings above the story title. Provide discoverable ways to add, rename, change and remove chapter/scene headings, including converting a heading back to ordinary prose without losing its text. Make editing the story title and showing/hiding its presentation or navigation context clearly distinct from changing manuscript structure; adding or removing these elements from the writing surface should be straightforward and predictable. Keep the navigator, formatting controls and writing surface consistent, and preserve the optional, start-writing-first workflow. Deferred to polish; exact controls and layout remain to be designed.
- [ ] **Find & Replace toggle** (owner feedback, October 29, 2026): clicking the formatting toolbar's Find & Replace button again should collapse its open panel. The existing right-side X already closes it and should remain available. Deferred to the polish pass; no immediate behavior change requested.
- [ ] **Consistent selected-text action naming** (owner feedback, October 29, 2026): the highlight toolbar's **AI Edit** and the lower writing control's **Revise Selection ↗** open the same function. Use one consistent name across both entry points so users do not mistake them for different tools; include the lower control's unselected **Selected Text** state in that naming review. Deferred to the polish pass; final wording remains to be chosen.
- [ ] **Annotation source visibility** (owner feedback, October 29, 2026): move the **Source Passage** disclosure to the top of the annotation editor. The linked manuscript passage is a core function and should be discoverable before the note fields, without scrolling to the bottom. Deferred to polish.
- [ ] **X-Ray selected-reference presentation** (owner feedback, October 29, 2026): visually group the selected reference's identity and information in a distinct frame or clearly separated section, apart from Open Sheet/Edit, Link, Unlink and Find Mentions controls. Consider placing the reference selector and its content inside the same frame. Make it immediately clear which reference is selected and which text belongs to it; retain the application's established look and feel. Deferred to polish; exact layout remains open.
- [ ] **Character ownership from character sheets** (owner feedback, October 29, 2026): allow optional **Human Controlled / AI Controlled** designation directly in the Characters editor so primary roleplay characters/POVs can be assigned without switching to Collaboration settings. Keep this synchronized with existing ownership settings and AI role boundaries rather than creating competing assignments. Determine how supporting/unassigned characters should behave before implementation; ownership should not implicitly change narrative person (first/third person). Preserve the ability to start writing without configuration. Deferred to polish.
- Finish story library, clear connection settings and simple local startup.
- Add complete project backup and restore alongside text exports.
- Verify restart, disconnection, recovery during generation and database migration behavior.
- Keep normal writing usable without developer tools or an active AI connection.
- Run the deferred M3 integration matrix against the final feature set: edit earlier prose during streaming; undo/redo and deliberately remove contributions; stop mid-sentence, edit and continue; ensure late output cannot restore superseded text; change notes/ownership during a request and confirm next-request behavior. Use representative packaged connections and check caret, selection and scroll stability throughout. Provider/model/context variation remains an ongoing observation program rather than an exhaustive milestone matrix. Existing test evidence remains valid but is not a substitute for this final combined pass.
- Complete the separately tracked desktop development hot-reload, packaged provider and newer-installer upgrade checks. Code signing and automatic-update scope remain release decisions.

Acceptance: the owner can write, close, reopen, change providers, recover work and move a complete project without manual database operations.

### Ongoing testing across updates

- Observe post-patch behavior with each update. Use focused regression checks and numbered long-run tests when useful; another 90k run is not an automatic prerequisite to every patch or milestone transition.
- Observe provider/model changes, different context capacities and output reserves, and switching connections within a story as part of varied real-world use. Record configuration and attribution rather than declaring every possible combination universally validated.
- Continue the living test report and stable issue register. Milestone completion does not change an issue from implemented/awaiting verification to verified resolved. New or recurring defects are addressed according to their impact.

## Decisions to validate during implementation

- Exact typefaces, color values within Midnight and Paper, reading-column dimensions, theme default, keyboard shortcuts and transition timings within the agreed visual design brief.
- The handoff gesture that makes AI continuation feel natural without interrupting unfinished writing, and labels that distinguish stopping generation from pausing automatic continuation.
- Refine the initial automatic turn boundary and Stop/resume behavior through use. Automatic is the selected default, with Manual and Continue overrides available from the initial prototype. Validate contribution-length preferences across providers.
- Spellcheck implementation and handling of story-specific names, typography preference persistence, mixed-authorship display and annotation recovery after source deletion.
- Exact editor library and rendering approach, based on long-document and streaming behavior.
- ChatGPT sign-in eligibility and supported integration behavior for the local application.
- Provider capabilities, configured model context limits and realistic cancellation behavior.
- M4 uses local corpus vocabulary expansion without an embedding dependency. Evaluate a pretrained local embedding index if ongoing recall evidence justifies it; it is not an unfinished M5 requirement. Text retrieval remains available independently.
- Retention defaults for revisions and generation alternatives, and the simplest complete backup format.
- The amount of automatic fact extraction that helps without creating intrusive review work.

These are implementation decisions within the agreed scope. Public hosting, paid distribution and simultaneous human collaboration require separate scope decisions.

## Technical references

These are research references for implementation, not commitments to a specific vendor library. Recheck integration documentation when implementing authentication and provider behavior.

- [Sign in with ChatGPT for local projects](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt)
- [ChatGPT plan usage overview](https://developers.openai.com/siwc/token-sharing-open-source)
- [ChatGPT plan usage limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)
- [Codex App Server](https://learn.chatgpt.com/docs/app-server)
- [LM Studio OpenAI compatibility](https://lmstudio.ai/docs/developer/openai-compat)
- [LM Studio tool use](https://lmstudio.ai/docs/developer/openai-compat/tools)
- [LM Studio embeddings](https://lmstudio.ai/docs/developer/openai-compat/embeddings)
- [ProseMirror editor architecture](https://prosemirror.net/docs/guide/)
- [Electron process model](https://www.electronjs.org/docs/latest/tutorial/process-model)
- [Yjs collaborative editing](https://docs.yjs.dev/) for possible future multi-human collaboration
