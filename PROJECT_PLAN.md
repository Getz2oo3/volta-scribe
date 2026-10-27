# Simple RolePlay Project Plan

Updated: October 27, 2026

Simple RolePlay is a personal cooperative storytelling editor. One human writer and one AI writer contribute paragraph-form prose to the same editable document. Each controls a main character, and either may introduce supporting characters through prose. The product serves the owner's preferred writing workflow; competitor feature lists do not define its scope.

This plan records the agreed first version and its implementation checkpoints. Planning and repository setup are the current stage. Application implementation has not started. The owner handles Git commits and pushes through GitHub Desktop at completed checkpoints.

## Product principles

- Writing comes first. This is an editor, not a game. Do not add RPG statistics, combat, dice, inventory management, quests, progression, or game rules.
- The manuscript is authoritative. The writer can revise it freely; AI prose remains ordinary editable text.
- The human and AI take narrative turns, while the human can continue editing during AI generation.
- Main characters are established at startup. Respect each writer's control of their character's dialogue, actions, reactions, and internal thoughts.
- Both writers can introduce NPCs. Supporting characters do not require forms before appearing in prose.
- Store manuscripts, revisions, memory, continuity records, summaries, and search indexes locally.
- Keep story state independent of any AI provider or its conversation history. Switching models must not require restarting the story.
- Design and validate for manuscripts of 80,000 words and beyond. Continuity assistance should be inspectable and correctable; it cannot guarantee perfect recall or eliminate all contradictions.
- Keep the everyday interface quiet: document, optional character and story notes panel, model selector, and contribution controls.

## First version scope

| Area | Included in version one | Deferred |
| --- | --- | --- |
| Writing | Continuous rich-text document, basic formatting, selection, find, undo and redo, lightweight scene boundaries | Advanced typography and publication layouts |
| Local projects | Create and reopen stories, story library, autosave, recovery, recoverable revisions | Cloud sync and shared libraries |
| Cooperative contributions | Continue, streaming, stop, retry, regeneration with previous version retained | Multiple AI writers and AI rewriting of arbitrary selections |
| Story setup | Premise, human and AI main characters, ownership rules, perspective, tense, tone, approximate contribution length, optional opening prose | Elaborate character templates |
| AI connections | ChatGPT plan sign-in where supported, LM Studio, configurable OpenAI-compatible API connection | Other provider-specific adapters and Ollama-specific setup |
| Continuity database | Characters, locations, key events, plot threads, knowledge and beliefs, source references, manual corrections and pinned notes | Relationship visualizations and comprehensive automatic NPC tracking |
| Context | Recent verbatim prose, scene summaries, exact and semantic retrieval, capability-dependent retrieval tools, context inspection | Advanced autonomous memory maintenance and extensive literary analysis |
| Portability | Plain-text and Markdown exports, complete project backup and restore | DOCX and PDF publishing |

## Writing workflow

1. Open or create a local story and establish the premise, main characters, and writing preferences.
2. Write directly in the manuscript. A contribution may contain several paragraphs. Store authorship and contribution boundaries without presenting the manuscript as chat bubbles.
3. Select Continue to request the AI's next contribution. Capture a document revision and assemble context from that revision.
4. Stream the contribution into a stable document location without moving the human's cursor or replacing their edits elsewhere.
5. Allow editing elsewhere during generation. Editing the active AI contribution stops generation before applying the edit.
6. Stop retains partial prose for editing or deletion. Mark incomplete contributions as drafts until retained; they do not silently establish continuity facts.
7. Regenerate retains the previous version until a replacement is selected. Discarded alternatives must not enter canonical memory.
8. If relevant source prose changes during generation, indicate that the output used an earlier revision. The next turn uses the edited story, not stale provider history.

The normal retained AI contribution becomes part of the manuscript without a separate fact-approval step after every turn. Out-of-character instructions stay separate from narrative prose. Basic writing and saving continue when no model is connected.

## Application architecture

The initial deployment is a web interface served by a local application on the user's computer. Remote hosting is a later decision.

| Component | Responsibilities |
| --- | --- |
| Browser editor | Prose editing, formatting, selection, stable contribution positions, generation controls, story notes and context inspection |
| Local service | Persistence, document revisions, generation lifecycle, context assembly, retrieval, provider connections and summary scheduling |
| Local SQLite database | Manuscript structure and revisions, contribution metadata, continuity records, sources, summaries and search metadata |
| Provider adapters | Authentication, supported settings, model discovery where available, request conversion, streamed text, completion, cancellation and errors |

Provisional implementation choices are TypeScript for the interface and local service, an established structured rich-text editor, and SQLite for local persistence. Select the exact editor and search implementation after validating long-document behavior and streaming edits. C# remains an alternative backend if there is a concrete reason to choose it. C++ is not part of the current plan.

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
| Story and scene | Identity, ordered scenes, manuscript content, document revisions and scene boundaries |
| Contribution | Author, stable document location, generation status, source revision and retained or discarded alternatives |
| Character | Name, aliases, description, first appearance, relationships and last established situation |
| Location | Name, description, connections to other places and associated events |
| Key event | What occurred, participants, location, source scene and any explicitly established chronology |
| Plot thread | Promise, mystery, conflict or unanswered question; supporting events and unresolved or resolved state |
| Knowledge and belief | Who knows, suspects or believes a proposition, with uncertainty and supporting evidence |
| Source reference | Supporting passage identity, document revision, exact supporting text or recoverable excerpt and validity status |
| Summary | Scene coverage, source revision, generated text and freshness status |
| Writer note | Explicit instruction, correction or pinned fact, distinguished from automatic extraction |

Preserve changes over time. A relationship change or movement between locations should not erase earlier history. Document order and fictional chronology may differ during flashbacks; record only chronology that is actually established.

Separate observed events, beliefs, inferences and unknowns. For example, "Mara suspects Elias read the letter" does not establish that he read it. Character knowledge is distinct from information available to the narrator or reader.

New NPCs and events are valid creative additions. Claims about already established shared history require grounding in the manuscript or explicit writer notes. A source link provides traceability but does not by itself prove that an AI interpretation is correct.

Provide a compact Story Notes panel for characters, locations and plot threads. Allow inspection, correction and pinning. Begin with editable records and source-linked extracted suggestions; broad autonomous NPC discovery and merging can wait. Avoid mandatory bookkeeping after every contribution.

## Context and retrieval

Assemble each generation's context from the selected document snapshot, using a budget appropriate to the chosen model and reserving room for output.

1. Include writing preferences, main-character descriptions and ownership rules.
2. Include relevant pinned notes and current scene information.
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

### Milestone 0 Planning and repository setup

- Save this agreed plan in the workspace.
- Create a private GitHub repository and connect the local workspace.
- Leave the plan and repository support files uncommitted for the owner.
- Do not scaffold or implement the application during this milestone.

Acceptance: the local plan exists, repository privacy and remote are verified, and the owner can add the existing folder in GitHub Desktop.

### Milestone 1 Provider feasibility

- Validate ChatGPT plan sign-in and a completed request through the supported integration.
- Connect to the user's LM Studio server and validate streaming.
- Validate the configurable API connection.
- Establish the common provider interface and capability handling.
- Check completion, stop behavior, unavailable models, failed requests and expired authentication.

Acceptance: supported connections and their limitations are demonstrated without building the full editor. If ChatGPT eligibility blocks the preferred route, record the limitation and resolve that decision with the owner rather than silently substituting API billing.

### Milestone 2 Editor and local data foundation

- Implement create, open, edit, save, reopen and export.
- Add basic formatting, selection, find, undo and redo, scenes and stable document identities.
- Introduce SQLite storage and versioned database migrations, manuscript revisions, autosave and recovery.
- Establish continuity entities and source references in the data model from the start.
- Add a minimal Story Notes panel with manually editable characters, locations, plot threads and pinned notes.
- Check long-document editing early before committing to an editor implementation.

Acceptance: the application is useful as a local writing tool without AI, recovers saved work, and stores inspectable story notes with source links.

### Milestone 3 Cooperative writing

- Add premise, main-character and writing-preference setup.
- Connect Continue, streaming, stop, retry and regeneration to provider adapters.
- Allow concurrent human editing without cursor jumps, lost edits or unstable insertion points.
- Stop generation before editing its active contribution.
- Preserve previous alternatives and partial output; distinguish retained prose from drafts.
- Track source revisions and show when a contribution used older context.

Acceptance: a writer can complete several alternating contributions with any supported provider, edit during generation and recover from an interrupted request.

### Milestone 4 Database continuity and retrieval

- Add scene summaries, source-linked extracted suggestions and inspectable character knowledge and event records.
- Add exact search, aliases and structured queries, then local semantic retrieval with a text fallback.
- Assemble context within model-specific budgets and provide optional retrieval tools.
- Invalidate and rebuild affected derived records after manuscript edits.
- Add Context used inspection and writer corrections.

Acceptance: earlier events can inform current writing, retrieved evidence matches the current manuscript revision, and continuity works without relying on provider-owned conversation memory.

### Milestone 5 Long manuscript validation

- Exercise an 80,000-word or longer fixture with multiple scenes and recurring entities.
- Check typing, selection, find, opening, saving and generation insertion for usability. Record measured performance on the target machine rather than inventing universal limits.
- Test an old promise, a character secret, an object changing hands, a changed relationship and ambiguous evidence.
- Test correction or deletion of a source passage and verify stale facts disappear from active context.
- Verify discarded alternatives and incomplete drafts do not establish canon.
- Check switching providers and smaller context budgets without restarting the story.

Acceptance: the editor remains usable at the target length, retrieval and invalidation checks pass, and remaining model-generation limitations are documented for review.

### Milestone 6 Everyday usability

- Finish story library, clear connection settings and simple local startup.
- Add complete project backup and restore alongside text exports.
- Verify restart, disconnection, recovery during generation and database migration behavior.
- Keep normal writing usable without developer tools or an active AI connection.

Acceptance: the owner can write, close, reopen, change providers, recover work and move a complete project without manual database operations.

## Decisions to validate during implementation

- Exact editor library and rendering approach, based on long-document and streaming behavior.
- ChatGPT sign-in eligibility and supported integration behavior for the local application.
- Provider capabilities, configured model context limits and realistic cancellation behavior.
- Local embedding model and semantic index storage, with graceful operation when unavailable.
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
- [Yjs collaborative editing](https://docs.yjs.dev/) for possible future multi-human collaboration
