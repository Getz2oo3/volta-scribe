# Milestone 4 — Discovery, continuity and retrieval

## Status · October 31, 2026

**0.4.0 implementation checkpoint committed by the owner at `1e7f59871dd826782bdfcfaf4d4e31d5330ddfc7`.** Human validation is underway; M5 is on hold. M4 began after the owner's M3 commit `156cacc126f452dcc97540e8f5d14d4dfbaa1508`. The follow-up below remains uncommitted.

## Where the features live

- **Settings → Story Discovery:** choose an analysis connection/model, scan changed text, opt into automatic analysis, and open **Review Story Memory**. The existing Story Notes review entry also routes to pending discoveries or memory.
- **Story Reference / X-Ray:** discovered characters, locations, lore and plot threads use the existing sheets. Confirm, correct, dismiss or merge suggestions there.
- **Character sheet → Knowledge & Secrets:** inspect or edit the same shared memory records associated with that character. This is optional; New Story still opens directly into prose.
- **Story Memory:** searchable, filterable, sortable facts, events, secrets, threads and summaries. Source evidence appears above editing fields. Save/Confirm and Dismiss remain separate from the scrolling form. Earlier record text and knowledge/access settings remain in History & updates; full story snapshots also remain available.
- **AI History → request → Context Used:** inspect the saved input evidence, exact writing instructions, budget and omitted records. Open Current Record / Correct edits the current memory or reference, not the historical request.
- **Settings → Story Discovery → Writing Context:** capacity, output/reasoning reserve and local semantic expansion, saved per connection/model on this device.

## Discovery and derived memory

Analysis uses an explicitly bound connection and model. Changing the writing model does not silently move analysis to another service. Only manuscript excerpts enter analysis; private notes, memory entries and account secrets are not included. Remote analysis uses the selected provider's plan/API allowance. Automatic analysis waits 12 seconds after writing settles, one request at a time. Writing, further source edits, Stop Scan and story switching cancel pending analysis. Reopening/importing a story never silently enables remote analysis.

Adjacent paragraphs are grouped into excerpts of up to 6,000 characters, respecting headings and dividers. Oversized paragraphs overlap; smaller configured model capacities reduce the excerpt budget. SHA-256 receipts avoid rescanning unchanged text and persist with the story. This checkpoint changes receipt keys so earlier discovery-only scans receive the new memory pass. The bound capacity/reserve are captured when selecting the analysis model; rebind after changing them. Analysis assumes the configured provider's output ceiling is sufficient for the JSON response.

A completed response can propose up to 12 entity records and 12 memory records per excerpt. Memory includes facts, events, secrets, threads and excerpt summaries. It distinguishes established information, claims/beliefs, inferences and future plans. Exact, unique source quotes are required. Contradictory duplicate knowledge assignments for the same character within one record are rejected. Separate facts or story stages should use separate records.

Malformed JSON, oversized lists and truncated responses do not create records. Entries with invalid fields, unsupported kinds, fabricated/non-contiguous quotes or ambiguous anchors are individually discarded. Independently valid entries can be retained; a completed result reports the number discarded and records the excerpt as attempted, including when all individual entries fail validation. Automatic detection remains enabled and moves to new/changed prose. Retry Discarded Excerpts explicitly makes those excerpts eligible again. No automatic retry loop or silent provider fallback is used. Evidence proves where the model looked, not that its interpretation is correct; every extraction begins as a suggestion.

Entity matching respects existing names/aliases, dismissals and writer edits. Suggested, untouched records with changed evidence may refresh; confirmed or writer-edited records are never silently rewritten. X-Ray excludes stale/dismissed/merged automatic matches and keeps manual links available. Merging is explicit, same-category and preserves prior evidence and text.

## Character knowledge and secrets

Knowledge & Secrets separates:

1. **In-story knowledge:** knows, believes, suspects, does not know, not told, or unknown. Missing information remains unknown. Not being told is not proof of ignorance.
2. **Model access:** Available to AI or Author only, independent of Human/AI character ownership.
3. **Disclosure guidance:** how a permitted secret may affect portrayal or be revealed. Extracted secrets default to concealment across dialogue, narration and internal thoughts unless the writer directs a reveal.

Shared records appear on all related character sheets. Writers can add or correct names, knowledge states, access and disclosure; dismissal removes a record from active context while retaining it for review. Changing a character's name retains the previous name as an alias, preserving associations.

Source-linked memory applies at its manuscript position. Explicit author-established records can stand independently of prose. Source-dependent updates have to be relinked after source edits or explicitly established by the author. Confirmed updates can supersede an earlier record without erasing it. Cyclic/self-replacing update chains are rejected. When revising an earlier passage, later source evidence cannot suppress earlier memory or enter the retrieved historical record set; immediate surrounding prose is still supplied to support editing and is labelled as such.

Permitted secrets explicitly known by the active AI-controlled character receive priority in retrieval. Inclusion still depends on budget and is inspectable. Author-only records are excluded; automatically derived summaries and references sharing their source excerpt are conservatively omitted as well. Analysis never receives secret records as extra context. This cannot hide the same information independently present in selected manuscript prose, Keep in mind or Writing Directions, or retract previous requests. A model that receives a secret can still violate disclosure instructions; this feature provides context boundaries and writer control, not a guarantee about generated prose.

## Full-manuscript context assembly

Every continuation and paragraph/selected-text revision uses the local manuscript as a retrieval source, whether Discovery is enabled or has produced any records. Context combines:

- recent verbatim prose, or an exact revision target plus nearby prose;
- relevant earlier original passages from across the manuscript;
- relevant character/location/lore/plot sheets;
- relevant facts, events, knowledge, secrets, threads and summaries;
- current writing settings, ownership, Keep in mind, applicable Writing Directions and an eligible next-contribution direction.

Personal pinned notes, bookmarks and annotations are not automatically retrieved. Provisional records remain explicitly marked; beliefs and plans are not elevated to canon. Stale/dismissed/future records and superseded information are excluded. Contradictions are presented as uncertainty, not silently settled by extraction. The original prose and explicit writer corrections take precedence.

Retrieval uses exact/text relevance plus optional **local corpus semantic expansion**: related vocabulary is learned from passages connected to the query through shared terms. This is a lightweight local method, not a pretrained embedding model or remote vector service. It cannot recognize every paraphrase or hidden relationship. Turning expansion off retains text retrieval. Selecting a pretrained local embedding model/index remains a possible M5 recall improvement, not an installed dependency. Retrieval is assembled before the request across all adapters; optional model-invoked retrieval tools are not enabled.

Capacity comes from catalog metadata where provided (including LM Studio's loaded instance context, rather than a theoretical maximum). Unknown models use an explicitly unverified editable fallback, normally 32,768 tokens, raised when necessary for a larger native output ceiling. The default reserve is normally up to 8,192 tokens and is never below an advertised configured output ceiling. Saved budgets cannot undercut that ceiling. Input is bounded with conservative UTF-8 byte accounting plus framing allowance; it is not a model-tokenizer measurement. Writers should set the loaded context and reasoning/output reserve when a catalog is incomplete or the backend configuration changes.

The 16,000-character whole-manuscript rejection and subsequent fixed recent-text fallback are removed. The stored manuscript stays intact. Independent transport safety bounds remain: 240,000 characters for manuscript input, 120,000 for retrieved context and each revision field, and a 120,000-character completed revision-output cap. Context assembly uses tighter byte/model budgets and caps inspection at 48 included items. Oversized selected targets fail with a clear budget message instead of being silently shortened. Even a very large model does not receive the entire book automatically.

## Corrections, storage and provenance

Memory depends on mapped source anchors for the entire analyzed excerpt. Editing/deleting evidence immediately invalidates derived facts and summaries for future context. With automatic analysis enabled, the changed excerpt is re-analyzed after quiet writing; with it off, no hidden remote rebuild runs. Manual decisions remain inspectable and are not silently replaced. An independently author-established record intentionally has no source dependency.

Memory, source anchors, scan receipts and generation context reports save in the existing SQLite story payload and survive story snapshots, reopen, copy, export and import. Older stories without the new optional fields remain valid. Context reports are request-time snapshots, so later corrections do not falsify what was previously sent. Reports retain source revision, included record identities/content, exclusions and budget; they contain no account credentials. Generation history and backup retention keep their existing limits. No database reset, install-path or profile migration is introduced.

## Verification and limits

- **129 automated tests pass.** Focused coverage includes original-passage retrieval with no discovery, bounded Unicode input and exact revision targets, smaller budgets, local semantic expansion/text fallback, source invalidation, private/stale/dismissed/future/superseded exclusions, active-character secrets, invalid update chains, partial extraction rejection, model catalog/reserve handling, SQLite/backup preservation and writing priority over discovery.
- TypeScript and production browser/desktop builds pass. Windows packaging produces `release/Simple-RolePlay-Setup-0.4.0.exe`; the installer is not run against the owner's profile.
- Isolated browser testing uses a synthetic provider and its own `.local` database, never installed stories or credentials. Verified memory creation/editing, Available to AI/Author only, character-sheet links, save/reload, continuation with an active-character secret, excluded private-source summary/reference records, readable Context Used and direct correction links. Midnight and Paper use the existing studio styling; small windows retain scrollable fields and accessible actions.
- Live LM Studio synthetic extraction exposed real quality limits: the tested small local models returned malformed/combined quotations and confused knowledge stages. Strict checks rejected them; partial parsing retained three independently valid entries and discarded nine from the recorded 9B response. Allowing native model-default reasoning in the subsequent check produced no final text. These are model/setting quality results, not a claim of reliable secret recognition. Extracted suggestions need review; a different analysis model may be necessary. No paid API was contacted in this pass.
- M5 still owns 80,000-word interaction/continuity measurements, difficult old-promise/object-transfer/revelation scenarios and retrieval-quality tuning. M6 owns the agreed UI polish list, broad provider interaction matrix and installer upgrade checks. No claims of perfect recall, automatic factual truth, or guaranteed secret concealment are made.

## Earlier checkpoints

- **0.3.0:** initial incremental character/location/lore/plot discovery, existing-sheet review and X-Ray integration.
- **0.3.1:** removed client rejection of long manuscripts by sending bounded recent/nearby prose (16,000 characters), restoring Ctrl+Enter and revisions while longer-context work was pending. All 120 tests passed then. The bounded fallback is replaced by model-aware retrieval in 0.4.0.

Technical metadata references checked during implementation: [LM Studio model listing](https://lmstudio.ai/docs/developer/rest/list), [Anthropic model metadata](https://platform.claude.com/docs/en/api/http/models). Model names are never used to guess an advertised capacity.

## Human-validation follow-up · 0.4.1

Story Memory now has a permanent, styled entry in the **Characters, places & notes** window's header, above the category tabs. It opens the complete memory workspace from any reference category; closing it restores the same reference view and keyboard focus. Existing character-specific access and the Settings shortcut remain. The existing unsaved-reference guard is reused. No continuity, storage or AI behavior changes.

TypeScript/build validation and an isolated UI check cover opening the new entry and returning to the reference window. Packaged as `release/Simple-RolePlay-Setup-0.4.1.exe`; not installed or committed by the agent.

## Human-validation follow-up · 0.4.2

Discovery now separates saved suggestions from rejected model output. **Saved Suggestions** provides named, category-labelled links directly to the proper reference sheet or memory entry, including pending suggestions loaded from saved stories. The latest 20 pending entries are shown, with full-library shortcuts for larger lists. **Why items were discarded** lists bounded, plain-text validation reasons from the latest partial response; rejected content is not promoted into story records. Diagnostics are session-only and clear on story switch or another attempt. The incomplete-response message states that review is optional and explains how to retry; the existing pause/retry policy and evidence checks are unchanged. Reference Sheets and Story Memory both have explicit navigation shortcuts.

130 tests pass, including pending-result routing/persistence and per-item rejection diagnostics. Isolated UI reproduction verifies a reference-only partial result opens the actual character sheet rather than an empty Story Memory window. Packaged as `release/Simple-RolePlay-Setup-0.4.2.exe`; not installed or committed by the agent.


## Human-validation follow-up: 0.4.3

Rejected individual suggestions no longer turn off Automatic or interrupt the remaining excerpt queue. Valid suggestions are retained; rejected entries remain diagnostics only. Completed parseable responses, including responses whose entries are all rejected, save an attempted-excerpt receipt with a discarded-item count. Unchanged excerpts are not automatically resubmitted. These receipts survive local saves and portable backups; existing receipts remain compatible.

**Retry Discarded Excerpts** offers an explicit retry using the bound analysis connection, without rechecking successfully completed excerpts. Changed prose is eligible automatically. This supersedes the partial-result pause behavior described in 0.4.2. Connection failures, truncated responses and unreadable whole responses still stop detection with an error. Reopening/switching stories still requires re-enabling Automatic.

131 automated tests pass, including all-invalid item responses, retry eligibility, changed hashes and scan receipt persistence. Isolated UI checks exercise partial rejection and changed-prose rescanning while Automatic remains enabled. Packaged as `release/Simple-RolePlay-Setup-0.4.3.exe`; not installed or committed by the agent. M5 remains on hold during human validation.

## Continuity test follow-up — 0.4.4

Candidate fixes for Large Manuscript Continuity Test #1 are implemented. The numbered test remains suspended at 40,297 words; no model continuation or Test #2 was run. The [test record and issue register](../testing/LARGE_MANUSCRIPT_CONTINUITY_TESTS.md) distinguishes implementation from subsequent human/model verification and explicitly permits varied settings, models, and tester behavior.

- Discovery retries an unreadable/incomplete response once, then persists a failed-excerpt receipt and continues the queue. Bounded diagnostic excerpts are available inside Skipped Excerpts & Suggestions; failed entries never become facts. Checked/failed/pending coverage and explicit retry are visible. Connection/configuration failures still pause rather than loop. Editing the source makes the changed excerpt eligible again; reloading preserves failure receipts and still requires explicitly enabling Automatic.
- Retrieval emphasizes the final interaction, related obligation/custody/disclosure vocabulary, named subjects, neighboring descriptions, and related introduction/latest-state passages. Existing access, stale-record, supersession, and earlier-revision exclusions remain. Offline reconstruction before saved turns 9 and 17 now supplies the previously missing key obligation/transfer and ledger identifying/return evidence. This does not claim universal semantic understanding or reliable model obedience.
- Context preparation can count the loaded LM Studio model's templated prompt through its official SDK, or use native Anthropic token counting. Counted candidates include 5% plus 256 tokens of additional margin. If counting fails/is unsupported, SRP rebuilds with the conservative UTF-8 byte bound; an unverified expanded candidate is never submitted. Context Used reports the method and count. Stop, story edits, connection changes, and settings changes during preparation cannot submit stale prepared requests. LM Studio generation is capped at the configured output/reasoning reserve.
- Continuation detects long verbatim manuscript replay (96 words and at least 400 characters after whitespace normalization), stops the stream, retains partial prose, and retains received output in AI History. Intentional passage/selection revisions bypass this guard; short quotations remain allowed.
- History deduplication and model obedience are not changed in this update. Test #1 evidence files and installed profile are preserved. No Git commit or automatic installation is performed.

Verification: 140 automated tests, TypeScript/production builds, and Windows installer packaging. Regression coverage includes differently named synthetic objects, Discovery's bounded retry and continued queue, persisted diagnostics, count/fallback/shrink/cancel paths, output-reserve enforcement, and streamed replay. A hidden bundled-service check uses a separate `.local` profile: storage and counter routes respond successfully, with tokenizer fallback. No local model was loaded at smoke-check time, so a real tokenizer-success check awaits a loaded model; no model was loaded or inference requested. The final installer is `release/Simple-RolePlay-Setup-0.4.4.exe`.

Provider integration references: [LM Studio tokenization and prompt-template counting](https://lmstudio.ai/docs/typescript/tokenization), [native chat output limits](https://lmstudio.ai/docs/developer/rest/chat), and [Anthropic token counting](https://platform.claude.com/docs/en/api/messages/count_tokens). Providers without a counter retain conservative budgeting.
