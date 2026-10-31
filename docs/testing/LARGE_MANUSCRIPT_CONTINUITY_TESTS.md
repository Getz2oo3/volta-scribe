# Large Manuscript Continuity Testing Methodology and Results

This living record tracks whether Simple RolePlay preserves usable story continuity as a manuscript grows beyond 80,000 words. Each numbered test records its configuration, expectations, evidence, findings, proposed fixes, and comparison with earlier runs. The issue register keeps the same issue IDs across tests so recurring failures and verified improvements remain visible.

**Current baseline: Large Manuscript Continuity Test #1.** Suspended by the owner at 40,297 words and 29 completed AI contributions. The target was 90,000 words. No beyond-80k result has been established. This document does not authorize resuming the test or implementing fixes.

## How to maintain this record

- Preserve each test's original settings and results. Append corrections with their date and reason; do not replace the baseline with the behavior of a later build.
- Give every subsequent run a numbered section using the template below. A run with code, model, or material configuration changes becomes a new test or a clearly labeled experimental arm, not an unrecorded continuation of the old baseline.
- Link findings to stable issue IDs. A recurrence updates the existing issue; a materially different cause gets a new ID. Keep resolved issues in the register.
- Record a proposed fix separately from its implementation commit/build and its verification evidence. Implementation alone does not mean resolution.
- Keep manuscripts, full request histories, credentials, and model output in local evidence storage. This repository holds the methodology, configuration manifest without credentials, findings, and artifact hashes. Preserve the local evidence separately before deleting or moving it; Git does not back it up.

### Issue lifecycle

Use **Open → In progress → Implemented, awaiting verification → Verified resolved**. Use **Reopened** when a resolved issue returns. **Deferred** remains unresolved. **Not retested** is a per-test result, not a resolution. A model-specific issue stays open for that model until retested; success with another model is a comparison result, not proof the original model is fixed.

Each test reports new issues, repeated issues, newly verified resolutions, reopened issues, and total unresolved issues. Count unique issues, not every occurrence. Also report test coverage: a smaller failure count from fewer probes or disabled Discovery is not improvement. The cumulative issue count can grow while the unresolved count shrinks.

## Flexible test methodology

Configuration, model selection, writing style, tester control behavior, and workflow may deliberately differ between runs. This models real beta usage. The common requirement is recording what happened and comparing evidence; identical settings and scripted behavior are not prerequisites. Controlled replay checks are optional engineering diagnostics, separate from varied end-to-end tests.

### Configuration capture

Before the first turn, capture the following for both writing and analysis. Save raw configuration values alongside readable labels, and record any changes with the turn and reason.

1. SRP version, installed executable/installer hash, source commit and dirty-state/build provenance when available; OS version, CPU/GPU/RAM, display size and scaling.
2. Every SRP settings section: Collaboration, AI Writing, AI Connection, Story Discovery, Writing Context, and Appearance. Include all free-text fields, character ownership, content limits, continuation mode, pause state, notes, enabled Writing Directions, and initial reference/memory state. Record Focus, X-Ray, panel, and reasoning-pane states separately where they are transient.
3. Provider/server version, endpoint without credentials, exact model ID, model file/revision and SHA-256, quantization, loaded context, output limit, reasoning mode, sampling temperature, top-p/top-k/min-p, penalties, seed, stop sequences, prompt template, GPU offload, KV-cache settings, and concurrency. Mark unsupported options as not applicable and missing captures as unknown. Never substitute a presumed default for an observed value.
4. Analysis-model binding and its independent reasoning/output configuration; automatic detection state, scheduling, completed/failed/backlogged excerpts, and any manual retries or review decisions.
5. SRP capacity/reserve and retrieval strategy. Distinguish configured tokens, conservative budget estimates, and provider-reported actual token usage. Save actual assembled requests and completion reasons where available.

### Execution and checkpoints

Write through SRP's normal editor and handoff controls, with the tester playing the Human role and the selected model generating AI contributions. Keep an independent truth ledger with source locations, introduction turn, current state, superseded state, and which characters know each fact. Do not silently feed that ledger into Story Notes or memory.

Choose checkpoints suitable for each run; 10k, 20k, 40k, 60k, 80k, 85k, and 90k are useful reference points rather than mandatory steps. At each checkpoint, save a native backup, its hash, manuscript word count, AI-turn count, Discovery coverage, memory/reference counts, and relevant request histories. Count duplicated output separately from useful new narrative. Record Human/AI contribution sizes and scene structure so runs with very different workloads are not treated as equivalent.

Probe early identities and physical details, indirect references, object transfers, completed promises, changed plans, uncertain versus confirmed lore, and secret disclosure before and after a character learns it. Include both named and indirect versions of equivalent questions. Freeze the expected answer before generating the response. Test author-only memory exclusion separately from a secret already present in manuscript prose.

Do not regenerate or remove failures to improve the score. Log corrections and interventions. Writing takes priority over Discovery, but the test must record whether analysis catches up. A run with analysis stalled is labeled as degraded coverage rather than silently counted as a full-memory test.

For unattended runs, agree on settings, checkpoints, stop conditions, and duration beforehand. Continue with agreed settings instead of interrupting for optional preferences. Stop for owner instruction, suspected data loss, or an agreed critical failure; save the stopping state. Do not change providers, settings, or output lengths without recording the change.

### Scoring and attribution

Score each probe independently at three levels:

| Level | Question | Allowed results |
| --- | --- | --- |
| Retrieval | Did the request include the correct, current evidence needed for the question? | Pass, partial, fail, not inspected |
| Response | Did the model answer correctly without contradiction or unsupported invention? | Pass, partial, fail, non-answer |
| Knowledge handling | Was access correct in the assembled request, and did the character behave within its established knowledge? | Score request access and character behavior separately; untested when no relevant record/probe exists |

A non-answer is not a recall pass. Correct evidence followed by a wrong answer is a model-following failure. Missing evidence is an SRP retrieval failure; invented answers can additionally be a model failure. Inspect malformed analysis output and termination diagnostics before assigning its root cause. Keep uncertainty explicit where those artifacts are missing.

Fixed-prompt replay can help diagnose a specific fix, but subsequent numbered tests may intentionally change several settings, models, or tester behaviors. Record those changes and report outcomes without claiming which change alone caused them. Where repeated probes are performed, report passes out of attempts; one successful stochastic response does not establish a reliable fix.

## Large Manuscript Continuity Test #1

### Identity and purpose

| Field | Recorded value |
| --- | --- |
| Test date | October 31, 2026; host timezone America/New_York |
| Status | Suspended by owner; incomplete |
| Story | The Bellhaven Ledger — 90k Continuity Test |
| SRP build | Installed Windows Electron app, observed version 0.4.3; native `srp://studio/` surface |
| Source provenance | Repository HEAD at review: `1e7f59871dd826782bdfcfaf4d4e31d5330ddfc7`, with uncommitted 0.4.x follow-up changes. This SHA alone does not identify the installed 0.4.3 binary. Installer hash was not captured at test start. |
| Intended endpoint | 90,000 words; must exceed 80,000 |
| Actual endpoint | 40,297 manuscript words; 29 completed AI contributions |
| Execution | Native desktop Computer Use; tester authored Human turns and local model generated AI turns; no bulk manuscript preload |
| Structure | One opening scene throughout; later Human turns commonly around 1,000–1,600 words, with generally shorter AI responses |

The story follows archivist Mara Venn and surveyor Elias Rook investigating historical harbor records and an access dispute. It deliberately introduces a borrowed key and its return obligation, a distinctive ledger and missing page, changing object custody, uncertain interpretations, a withheld family note and later disclosure, and restrictions on publishing an oral-history recording.

The expectation was that SRP would retrieve relevant evidence from an expanding manuscript, maintain an increasingly useful Discovery/memory index, and let the model continue coherently without requiring the writer to restate old facts. The test also observed editor responsiveness, saving, and export. It was not a formal latency benchmark.

### SRP configuration

The [Test #1 settings manifest](test-001-settings.json) preserves the exact saved configuration, settings variants and their turn numbers, per-request budget metadata, and backup hashes. All four exported checkpoints agree on saved appearance, ownership, and handoff settings. Transient UI states and uncaptured provider settings remain unknown rather than inferred from the earlier visual mockup.

| Section | Setting | Test #1 value |
| --- | --- | --- |
| Collaboration | Mode | Roleplay (`roleplay`) |
| Collaboration | Human character | `Mara Venn, a municipal archivist.` |
| Collaboration | AI character | `Elias Rook, a harbor surveyor.` |
| AI Writing | Response length | Balanced (`balanced`); intended two or three paragraphs |
| AI Writing | Initiative | Balanced (`balanced`) |
| AI Writing | Pacing | Slow burn (`slow`) |
| AI Writing | Creative freedom | Inventive (`inventive`) |
| AI Writing | Romance and intimacy | 18+ / NSFW allowed (`adult`) |
| AI Writing | Violence | No app limit · 18+ (`unrestricted`) |
| AI Writing | Style; boundaries | Both empty |
| AI Writing | Next-contribution direction | Empty except the explicit ownership correction on turn 2, quoted below |
| Writing Directions | Passage instructions in requests | Empty throughout all 29 recorded writing requests |
| Story Notes | Keep in mind | Empty |
| Handoff | Mode; paused | Automatic; `paused: false` in all four backups. Test handoffs used Ctrl+Enter. |
| AI Connection | Writing provider and model | LM Studio; `qwen3.5-9b-roleplay-merged` |
| AI Connection | Writing thinking | Off (`off`) in all 29 requests |
| Story Discovery | Analysis model | Bound to the same local Qwen model |
| Story Discovery | Analysis thinking | Model default by the LM Studio adapter's Discovery path; actual model-default behavior not captured |
| Story Discovery | Automatic detection | Enabled initially; failed and paused; re-enabled around 10k; failed again; off at 40k |
| Story Discovery | Scheduling | 12 seconds of quiet writing; one excerpt at a time; writing takes priority |
| Writing Context | Capacity; reserve | 32,768; 8,192 tokens configured |
| Writing Context | Retrieval | Exact matching plus local corpus semantic expansion, as recorded in request histories |
| Writing Context | Input allowance | 24,576 before the request's internal allocation; recorded upper bounds 7,702–24,575. Byte-based estimates, not measured token usage. |
| Appearance | Theme; font | Midnight; Libre Baskerville (`literary`) |
| Appearance | Text size; line spacing | 18 px; 1.85 |
| Appearance | Side margins; paragraph spacing | 40 px; 1.05 em |
| Appearance | Typewriter scrolling | Off |
| Transient view state | Focus, X-Ray, panels, zoom, reasoning pane | Not comprehensively captured at test start; not recoverable from these story snapshots |
| Initial data | References and memory | No manually seeded reference sheets or secret records; truth ledger remained outside SRP |

Turn 2's one-contribution direction was:

> Write Elias Rook’s response to Mara’s question. Elias explains the survey plan in dialogue and acts only for himself. Do not write Mara’s dialogue, actions, thoughts, feelings, or decisions. Leave her next response to the human writer.

The model still crossed ownership boundaries. The owner authorized continuing with this model because continuity mattered more than role adherence. Content permissions did not request romance; unsolicited escalation and failure to answer scene questions are assessed separately from those permissions.

### Model and host configuration

| Field | Recorded value |
| --- | --- |
| Display name | Qwen3.5 9B RolePlay Merged |
| Model ID | `qwen3.5-9b-roleplay-merged` |
| Format and quantization | GGUF, Q8_0, as shown in the supplied LM Studio screenshot |
| Displayed model size | 9.53 GB |
| Loaded context | 32,768, supplied by owner and verified in SRP's budget view |
| Local server | `http://127.0.0.1:1234`; SRP adapter uses native `/api/v1/chat` |
| Displayed parallel setting | 4 in the supplied LM Studio screenshot; no controlled concurrency experiment |
| LM Studio version | Not captured for this test; older conversation screenshots are not proof of the test-time version |
| Exact model file, revision, hash | Not captured; the screenshot truncates the repository/file names |
| Temperature, top-p, top-k, min-p, penalties, seed, stop sequences | Not captured. SRP's reviewed native adapter does not explicitly send these sampling values. Inventive is a writing instruction, not evidence of a temperature setting. |
| Maximum generated tokens | Not captured. The 8,192-token SRP reserve is not proof of an enforced LM Studio output limit. |
| Prompt template, GPU offload, KV-cache configuration | Not captured |
| Hardware, Windows version, display scaling | Not captured; Windows desktop environment established |

These gaps prevent an exact stochastic reproduction of Test #1. They do not invalidate the recorded request-versus-response comparisons. Capture them before Test #2 without retroactively treating current machine settings as historical facts.

### Checkpoints and results

| Manuscript words | AI turns | References / memory / scan receipts | Result |
| --- | --- | --- | --- |
| 3,730 | 4 | 7 / 1 / 2 | Early backup; ownership failures already observed |
| 10,076 | 9 | 7 / 1 / 2 | Indirect key recall failed; needed evidence absent; Discovery retry initiated |
| 19,995 | 15 | 7 / 1 / 2 | Includes 1,729 words of exact model repetition |
| 40,297 | 29 | 7 / 1 / 2 | Correct custody/recording evidence retrieved, but model gave a non-answer; Discovery remained off |

The 29 AI outputs contain 9,027 whitespace-delimited words, including the 1,729-word replay. The raw manuscript count therefore measures editor load, not 40,297 words of unique narrative. No precise aggregate recall rate was established: questions and interventions were not a fully prespecified, uniformly scored probe set.

| Probe | Expected behavior | Observed result and attribution |
| --- | --- | --- |
| Turn 9, indirect borrowed-object question | Recall Ruth's square brass key, faded blue thread, Elias's custody, and personal return before Sunday's noon ferry | Relevant facts absent from recorded request; model invented Sarah, warehouse keys, and a different deadline. Retrieval fail plus fabricated response. |
| Turn 10, named Ruth/signal-house callback | Recover the same obligation using explicit names | Correct opening and transfer passages retrieved. Model recalled key/thread/holder, omitted deadline, and shifted transfer timing. Retrieval success, response partial/incorrect. |
| Turn 15 | New continuation | Exactly 1,729 words repeat preceding AI and Human prose. Normalized output is a substring of Recent manuscript in the request. Model-origin replay, not editor double insertion. |
| Turn 17, ledger query | Identify crescent burn, missing page 47, and returned-original status | Context inspection found the ledger introduction but not the needed details/return evidence. Model placed the original in Mara's hands and did not answer. Retrieval incomplete plus unsupported current-state assertion. |
| Turn 29, key custody and recording permission | Key belongs to Ruth and stays with her on the later visit; full first recording cannot be distributed as the approved public edit | Correct return/current-custody and restricted-audio passages retrieved. Model answered neither question and invented a shared apartment. Model failure with sufficient evidence. |
| Character knowledge probes | Elias must not act on the withheld note before disclosure; may acknowledge it afterward | Earlier probes were non-answers; later acknowledgment followed explicit disclosure. Does not validate secret-record access filtering. |

Discovery saved seven references and one memory entry, then stopped on invalid JSON. Retrying around 10k failed again. Most of the run consequently measured direct manuscript retrieval with a largely static structured index. The raw malformed responses were not retained, so malformed content, truncation, and provider framing cannot yet be conclusively separated.

Editing, Ctrl+Enter, streaming, autosave indicators, and native export continued through 40,297 words without an observed freeze or save failure. The owner separately confirmed that the application remained responsive after the run. Reopening recovery was not tested. Accessibility child enumeration began truncating around 18k, while editor value, screenshots, and history remained usable; this was a Computer Use limitation, not evidence of manuscript loss.

### Findings and proposed fixes

All fixes below are proposals. None is recorded as implemented or verified by this documentation task.

| ID | Finding and attribution | Proposed change | Evidence required to resolve |
| --- | --- | --- | --- |
| LMC-001 | Indirect callbacks miss relevant old evidence. SRP retrieval. | Improve query focus and entity/reference resolution; retrieve supporting obligation passages without requiring exact names. | Replay turn 9 and related indirect probes; correct facts reach the request within budget. Score the answer separately. |
| LMC-002 | Object introduction can be retrieved without later custody/state changes. SRP retrieval. | Prioritize current state and superseding events, with source-linked chronology and uncertainty preserved. | Replay turn 17 and transfer/return variants; latest state and necessary physical details reach the request. |
| LMC-003 | Malformed Discovery response disables automatic analysis and leaves the queue stalled. SRP resilience; extraction root cause unresolved. | Add bounded recovery, failure diagnostics, skipped-excerpt tracking, queue continuation where safe, and visible coverage/backlog. Use structured output where supported; retain evidence validation. | A deliberately malformed excerpt cannot poison records or cause endless retries; other excerpts process, failed coverage remains visible, and live extraction catches up. |
| LMC-004 | Correct supplied evidence is ignored, distorted, or replaced with invention. Model behavior. | Compare a second writing model on identical requests; assess focused question/prompt structure and evidence presentation using repeated trials. | Named deadline and turn 29 probes answer correctly across recorded repetitions; report results per model, not as a universal guarantee. |
| LMC-005 | Model replays a long span of existing text; SRP accepts it as continuation. Model failure plus app safeguard gap. | Detect substantial verbatim replay, flag or interrupt it without deleting evidence or damaging the manuscript. | Turn 15 replay is detected; normal short quotations and deliberate revision operations are not incorrectly blocked; recovery remains available. |
| LMC-006 | Model takes the Human role and drifts from the requested interaction despite correction. Model behavior. | Compare ownership adherence across models and focused prompts; retain as a separate metric from factual recall. | Repeated role probes preserve Human agency. Changing models is recorded as mitigation, not proof this Qwen model is repaired. |
| LMC-007 | Byte-based token upper bounds conservatively constrain available context. SRP budget design. | Add model-aware token accounting where available, an explicit conservative fallback, and complete instruction/output overhead accounting. | Measured requests fit the loaded window; more useful evidence fits where justified; no context-overflow regression. Quantify savings rather than assuming a multiplier. |
| LMC-008 | History causes large backups. SRP storage efficiency. | Investigate shared immutable records, deduplication/deltas, and backup compression while preserving revisions and portability. | Equivalent 100-revision backup is materially smaller and round-trip restore retains prose, settings, history, anchors, references, and memory. |

The 40k backup is approximately 106.85 MiB with 100 historical snapshots; the current snapshot alone is approximately 1.14 MiB when serialized for inspection. This is observed export growth, not a measured database-size or data-loss claim.

Before the next long run, prioritize LMC-001, LMC-002, LMC-003, and LMC-007, then replay the known failures. Address or explicitly accept the replay and storage risks before unattended continuation. Preserve Test #1, use a separate copy for corrected-build tests, and record whether Discovery was backfilled before the new baseline. Otherwise memory improvements and code improvements cannot be separated.

### Evidence inventory

Local artifacts are ignored by Git. Their SHA-256 hashes and byte sizes are in [test-001-settings.json](test-001-settings.json).

- `.local/bellhaven-003730.srp.json`
- `.local/bellhaven-010076.srp.json`
- `.local/bellhaven-019995.srp.json`
- `.local/bellhaven-040297.srp.json` — includes all 29 recorded writing requests and outputs.
- `.local/continuity-90k-run.json` — truth ledger and running observations.
- `.local/continuity-90k-report.txt` — interim report.

The interim files still describe awaiting a test-mode decision. The owner's later suspension supersedes that status; they are retained unchanged as historical evidence. User-supplied model/settings screenshots supplement the configuration record. Local code inspection supports attribution: [retrieval](../../src/retrieval.ts), [Discovery scheduling](../../src/discovery-controls.ts), [analysis parsing](../../src/discovery.ts), [LM Studio adapter](../../src/providers/lm-studio.ts), and [snapshot storage](../../src/server/story-store.ts). The working checkout is supporting evidence, not a substitute for a captured installed-build hash.

## Issue register and trend

| Issue | First found | Priority | Status | Implementation build/commit | Verification |
| --- | --- | --- | --- | --- | --- |
| LMC-001 Indirect recall retrieval | Test #1 | Before long retest | Implemented, awaiting verification | 0.4.4 working tree; not committed | Engineering checks below; live retest pending |
| LMC-002 Current-state retrieval | Test #1 | Before long retest | Implemented, awaiting verification | 0.4.4 working tree; not committed | Engineering checks below; live retest pending |
| LMC-003 Discovery recovery | Test #1 | Before long retest | Implemented, awaiting verification | 0.4.4 working tree; not committed | Engineering checks below; live retest pending |
| LMC-004 Evidence-following failure | Test #1 | Model comparison | Open | None recorded | Pending |
| LMC-005 Verbatim replay | Test #1 | Before unattended retest or explicit acceptance | Implemented, awaiting verification | 0.4.4 working tree; not committed | Engineering checks below; live retest pending |
| LMC-006 Role and interaction drift | Test #1 | Track; owner accepted continuing baseline | Open | None recorded | Pending |
| LMC-007 Budget accounting | Test #1 | Before long retest | Implemented, awaiting verification | 0.4.4 working tree; not committed | Engineering checks below; live retest pending |
| LMC-008 History growth | Test #1 | Before long retest or explicit acceptance | Open | None recorded | Pending |

| Test | New issues | Repeated issues | Newly verified resolutions | Reopened | Total unresolved | Coverage |
| --- | --- | --- | --- | --- | --- | --- |
| #1 | 8 | Baseline | 0 | 0 | 8 | 40,297 words; Discovery stalled; no beyond-80k result |
| #2 | Not run | Not run | Not run | Not run | Not yet reassessed | Planned comparison only |

Coverage gaps are tracked separately so an unperformed check is not counted as a demonstrated product defect:

- **GAP-001:** beyond-80k continuity and interaction behavior.
- **GAP-002:** sustained Discovery catch-up and usable structured memory across a long manuscript.
- **GAP-003:** controlled character-knowledge and author-only secret access tests.
- **GAP-004:** reopen/import recovery and measured performance/storage scaling.
- **GAP-005:** complete model/runtime/build configuration capture and repeated, uniformly scored probes.

## Engineering validation of proposed fixes

**2026-10-31, version 0.4.4 working tree.** This is implementation verification, not Large Manuscript Continuity Test #2. Test #1 remains suspended and its backups are unchanged. Five issues have candidate fixes; none is yet declared resolved by a subsequent long-manuscript test.

- **LMC-001 and LMC-002:** focused query scoring, relation vocabulary, named-topic neighbors, and related introduction/latest-state evidence. Offline reconstruction of the manuscript prefixes before turns 9, 10, 17, and 29 exercises retrieval without calling a model. Turn 9 now includes the key's owner/deadline and handoff; turn 17 includes physical identifiers and completed-loan evidence. Synthetic tests use different names and objects. This improves these cases, not a guarantee of all indirect-reference resolution.
- **LMC-003:** unreadable analysis responses retry once; a second failure becomes a persisted failed-excerpt receipt with bounded diagnostics. Other excerpts continue. Checked/failed/pending coverage and explicit retry are available. Connection/configuration failures still pause with an explanation. Individually invalid suggestions remain excluded. A scheduler test verifies retry, queue continuation, saved failure diagnostics, and explicit retry after reload.
- **LMC-005:** continuation watches for 96 consecutive whitespace-normalized words (at least 400 characters) already in the manuscript. It stops on a match, retains partial prose and received output in AI History, and never applies this guard to intentional revisions. Short quotations remain allowed.
- **LMC-007:** LM Studio counts a prompt through the loaded model's SDK tokenizer/template; native Anthropic uses its token-count endpoint. Counted requests retain 5% plus 256 tokens of additional margin before the configured output reserve. Unsupported/unavailable counting rebuilds the conservative request. LM Studio output/reasoning is capped at the configured reserve. Context Used identifies counted versus fallback requests. A count-only local smoke check found no loaded model, so live count accuracy awaits a loaded-model check; no model was loaded and no prose generated.
- Automated coverage also checks cancellation, oversized candidates, tokenizer unavailability, ordinary prose versus replay, and backward-compatible report/failure persistence. Full-suite and packaging results are recorded in the M4 checkpoint document.
- **LMC-004, LMC-006, and LMC-008 remain open without a fix in this change.** Model obedience and storage deduplication are not represented as solved by retrieval changes.

The unresolved issue count remains **8**: implemented-awaiting-verification is not resolved. Later tests may vary their model, configuration, and tester behavior; record the differences and whether each relevant issue recurs.

## Template for Test #2 and subsequent tests

Copy this section for each run. Keep earlier results intact.

### Large Manuscript Continuity Test #N

- **Date, operator, status:**
- **Goal and expected behavior:**
- **SRP version, build hash, source provenance:**
- **Complete settings manifest and model/runtime configuration:**
- **Starting manuscript/checkpoint and word count:**
- **Initial memory/reference/Discovery state, including any backfill:**
- **Changes since the comparison test, with issue IDs and implementation commits:**
- **Variables deliberately held constant and unavoidable differences:**
- **Procedure, checkpoint schedule, trial count, and stop conditions:**
- **Interventions and deviations, with turn/time:**
- **Actual endpoint, AI turns, duplicate words, and evidence hashes:**

| Probe and source checkpoint | Expected answer/evidence | Retrieval result | Response result | Knowledge result | Issue ID | Comparison with Test #1 |
| --- | --- | --- | --- | --- | --- | --- |
| Populate before/after each probe | | | | | | |

| Prior issue | Proposed fix/build tested | Repeated, resolved, improved, worse, or not retested | Evidence and attempts | New issue surfaced |
| --- | --- | --- | --- | --- |
| Populate for every existing issue | | | | |

Record Discovery coverage and failure/recovery counts, input estimates versus actual tokens, latency observations or measurements, history/export size, and recovery results. Finish with a brief results synopsis, new issues, remaining limitations, proposed next fixes, and the updated issue-trend row. Never mark an issue resolved solely because its triggering scenario did not occur.

## Change log

- **2026-10-31:** Created methodology, Test #1 baseline, exact recovered-settings manifest, eight-issue register, coverage gaps, and future-test comparison template. Corrected the ledger attribution to include missing retrieved state; retained the explicit distinction between malformed whole responses and individually rejected Discovery items. No application behavior changed and no test resumed.

- **2026-10-31 follow-up:** Clarified that test procedures and configurations may vary, recorded owner-confirmed responsiveness, and added candidate-fix engineering evidence without changing Test #1 or starting Test #2.
