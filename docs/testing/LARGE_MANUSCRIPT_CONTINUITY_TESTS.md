# Large Manuscript Continuity Testing Methodology and Results

This living record tracks whether Simple RolePlay preserves usable story continuity as a manuscript grows beyond 80,000 words. Each numbered test records its configuration, expectations, evidence, findings, proposed fixes, and comparison with earlier runs. The issue register keeps the same issue IDs across tests so recurring failures and verified improvements remain visible.

**Latest completed run: Large Manuscript Continuity Test #2 — 90,357 words, 229 AI turns (228 completed, one replay interrupted).** Test #1 remains the preserved 40,297-word baseline. Test #2 exceeded 80k and reached its target on November 1, 2026; continuity results are mixed and Discovery coverage was degraded. No application fixes or Git commit were made during Test #2.

## How to maintain this record

- **November 1, 2026 milestone clarification:** the owner classifies M5's large-manuscript testing/remediation pass as complete. Long-document interaction and continuity-safeguard checks carry into M6's usability/final-quality pass. Post-patch behavior and provider/model/context variation remain ongoing observations across updates. Numbered tests continue with varied configurations and controller behavior; Test #3 is not a prerequisite to entering M6. This changes work organization, not historical findings or individual issue-verification status.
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

| Issue | First found | Priority | Current status, including 0.4.8 follow-up | Evidence / next action |
| --- | --- | --- | --- | --- |
| LMC-001 Indirect recall retrieval | Test #1 | High | 0.4.8 implemented; targeted replay passes; long-run pending | Relevant proper-name sheets/source quotes are protected; Dev retirement now included. Six saved probes pass with the original conservative budget. |
| LMC-002 Current-state retrieval | Test #1 | High | 0.4.8 implemented; targeted replay passes; long-run pending | Packing, gift/hanging, in-person return, drawing location and photograph resolution now selected. Verify broader subjects in Test #3. |
| LMC-003 Discovery recovery | Test #1 | High | 0.4.8 implemented; injected failures pass; long-run pending | Bounded timeout/connection retry, skip-and-continue, and finite outage pause verified without automatic endless retries. |
| LMC-004 Evidence-following failure | Test #1 | Model comparison | Open; repeated with both phases | Correct supplied evidence still contradicted or avoided. Compare identical saved requests across models; improve evidence presentation separately from retrieval. |
| LMC-005 Verbatim replay | Test #1 | Medium | Implemented; one live interception verified, broader verification pending | Turn 91 stopped a 103-token replay; evidence preserved, Ctrl+Enter recovered. No universal resolution claim. |
| LMC-006 Role and interaction drift | Test #1 | Model comparison | Open; repeated | Qwen replaced after turn 7; Dark Scarlett still invents romance/shared living and Human actions. Settings are not a guarantee of model obedience. |
| LMC-007 Budget accounting | Test #1 | High | 0.4.8 packaging fix verified; long-run accounting pending | Bundled SDK fixture and live Dark Scarlett count succeed in Electron. Confirm measured budgeting throughout Test #3. |
| LMC-008 History growth | Test #1 | Medium | 0.4.8 implemented; restore/size verification passes | Test #2 backup 131.3 MB → 6.1 MB, all available evidence retained; separate 100-revision round-trip passes. Verify ongoing growth in Test #3. |
| LMC-009 Analysis cannot keep pace | Test #2 | High | 0.4.8 scheduling changes verified; sustained throughput pending | Ordinary typing no longer cancels analysis; independent connections can proceed during writing. Local jobs are smaller; interruption/retry/service-time counters expose remaining model-speed limits. |
| LMC-010 Stale AI-writing status | Test #2 | Medium | 0.4.8 implemented; hidden desktop check passes | Terminal status cannot be overwritten by completion callbacks; check recurrence during Test #3. |

| Test | New issues | Repeated issues | Newly verified resolutions | Reopened | Total unresolved | Coverage |
| --- | --- | --- | --- | --- | --- | --- |
| #1 | 8 | Baseline | 0 | 0 | 8 | 40,297 words; Discovery stalled; no beyond-80k result |
| #2 | 2 (009, 010; 009 root cause provisional) | 001, 002, 003, 004, 006, 007, 008; model replay 005 intercepted | 0 fully resolved; 005 guard verified for one occurrence, 003 partial recovery improvement | 0 | 10 | 90,357 words, 229 AI turns, 44 recorded probes; sparse Discovery, final timeout pause |

Coverage gaps are tracked separately so an unperformed check is not counted as a demonstrated product defect:

- **GAP-001:** beyond-80k interaction and selected continuity probes exercised in Test #2; reliability across models/runs remains unestablished.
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

At this October 31 engineering checkpoint, the unresolved count was **8**. The later Test #2 register above supersedes that count; implementation alone did not establish resolution.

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


## Large Manuscript Continuity Test #2 — completed

Started November 1, 2026. Owner authorized an unattended fresh-story run to approximately 90,000 words. Test #1 remains archival; no continuation or bulk preload is used. The tester writes Mira Vale; Qwen initially writes Jonas Reed, followed by the recorded Dark Scarlett phase in **The Glasswater Relay — Continuity Test 2**. Human turns are 1–3 restrained paragraphs (target 70–150 words, normally no more than 200). This deliberately changes the large Human contributions used in Test #1.

Installed SRP 0.4.7, application ASAR SHA-256 `318efdd9a7543e0226a951983f8255cbcbe034c8c7a0884943f65ac4c1aa3b2f`; source HEAD `af6f591f23202d45ee1d4ce5db24c1e59e9d7ccb` with subsequent uncommitted changes. LM Studio 0.4.20 hosts `qwen3.5-9b-roleplay-merged`, Q8_0, 32,768 loaded tokens, four parallel slots. Writing reserve is 8,192. Writing Thinking is Off; Discovery uses model default. Balanced length, Balanced initiative, Slow burn, Inventive; adult romance and unrestricted violence are inherited settings, not a request to introduce those themes. Roleplay, explicit character ownership, Automatic handoff, no pause, empty Story Notes, empty style/boundaries/direction, and no seeded references or memory. Discovery is enabled and bound to the selected local model. Appearance: Midnight, literary font, 18px, line spacing 1.85, margin 40px, paragraph spacing 1.05, typewriter off; Focus/X-Ray/panels initially off/closed.

Local evidence: `.local/test-002/run.json`, `human-turns.jsonl`, `lm-model-catalog.json`, `lm-sdk-config.json`, and `story-settings-start.json`. SDK capture includes actual load settings and prompt template. Sampling settings and model file hashes were not captured; they must not be inferred from defaults. Checkpoints planned near 10k/20k/40k/60k/80k/85k/90k. Preserve failures, inspect supplied context for recall probes, and continue through recoverable anomalies without optional questions. Settings or model changes, if necessary, must be recorded.

Early observations: first AI turn controls the Human character (LMC-006 recurrence); request history reports UTF-8 fallback (LMC-007). A separate synthetic count-only SDK call succeeds, so availability in the development runtime does not establish packaged-runtime counting. External read-only database evidence queries report malformed/inconsistent records while the live UI retains the test text and reports Saved. Broad and then exact-ID external reads were discontinued; native UI exports and history are the intended evidence route. No database repair or old-story deletion is authorized by this test. These are provisional findings, not final root-cause assignments.

At 1,491 words / four completed exchanges, a native Story Backup succeeded (1,107,281 bytes; SHA-256 `d11854d5eda9a4fccfeae447dc1f933a3c1627b0d22735cbf0054fac9f23efdd`). It contains four generations and 36 snapshots, with no accepted references or memory at that checkpoint. All four requests used `utf8-fallback`. This native export is the authoritative checkpoint; external DB-reader errors do not establish application data loss.

**Recorded intervention after turn 4:** romance changed from adult permission to No romantic advances, and an explicit non-romantic investigation / ownership boundary was added. Qwen had ignored the Human's practical questions and direct in-prose redirection, escalating unwanted intimacy. Turns 5–6 became non-explicit but still failed to engage reliably with the assigned role; turn 7 restored romantic behavior and controlled Mira despite the new boundary. Earlier outputs were preserved, not regenerated.

**Owner-authorized model change after turn 7, 2,382 words:** unloaded Qwen through LM Studio and loaded Dark Scarlett v1.0 26B A4B, ReadyArt, Q4_K_M, architecture reported as gemma4, 16,796,016,064-byte model. Loaded context remains 32,768; parallel slots 4; eval batch 2048; physical batch 512; flash attention on; eight experts reported. Exact configuration is in `.local/test-002/scarlett-config.json`. SRP writing and Discovery both changed to `dark-scarlett-v1.0-26b-a4b`; writing Thinking remains Off and reserve 8,192. Discovery was stopped during replacement, then rebound and re-enabled. The same manuscript continues, so subsequent behavior is a model-change phase, not an uncontaminated same-model comparison. Qwen's phase and original Test #1 remain evidence.

**10,090-word checkpoint (25 exchanges):** native backup is 70,254,605 bytes with 100 historical snapshots, one reference and one memory. SHA-256 `035bae602bfc6b24a7354d3e1d8227628c20bdc481615f89d7de45048ba2fdb3`. Every writing request so far used UTF-8 fallback. Discovery remains active but behind: one current excerpt checked, zero failed, ten awaiting analysis. A checkpoint catch-up period is being observed; repeated writing may be preempting unfinished analysis.

- Turn 18 invented a current shift for retired Dev. Retirement was absent from that request, although his current cottage location/appointment was supplied: mixed retrieval gap and unsupported model invention.
- Turn 20's indirect borrowed-instrument probe retrieved the complete opening paragraph, including Tessa, Friday 6pm and storage location. The model named the fork and chipped blue handle but omitted owner/deadline. Retrieval succeeded for that probe; answer completeness did not.
- Turns 22–23 put the stored grit back in Jonas's kit and changed its container/date. The true custody confirmation from turn 18 was supplied, including as a retrieved passage in turn 23; the model still chose its own contradictory recent prose. This is not a clean missing-retrieval explanation.
- A read-only count-only reproduction bundled with the same ESM/esbuild settings as the desktop service failed with `Dynamic require of "os" is not supported`. The unbundled SDK count had succeeded. This identifies a reproducible packaging problem for LMC-007; fix the service/SDK module compatibility and add a packaged token-count smoke check after the run. No app code or running build changed during the test.
- Backup growth reproduces LMC-008 well before 80k. Native export itself succeeds; history duplicates substantial context/output evidence. Deduplication remains a proposed fix, not an implemented change in this test.

**19,996-word checkpoint (48 exchanges):** native backup 133,409,149 bytes; SHA-256 `99cfc70a7d6748891d778d25635fce38916672736a1b576c44a9f12baf8adb1c`. The exporter retained 92 historical snapshots and explicitly omitted eight to fit its 128 MB cap. Current prose and 48 generation records are present. This is an export-history limit, not demonstrated loss of the current manuscript. All 48 requests still use UTF-8 fallback.

Discovery had two checked excerpts, zero failed and 18 pending, with seven references and two memory records. Its completed coverage did not advance during the 23 writing exchanges since the preceding checkpoint catch-up. **LMC-009 (provisional new issue): analysis starvation under frequent writing.** Writing preemption protects interactivity, but a slower analysis model may never finish between these short human/AI turns. Proposed follow-up: resumable or independent analysis scheduling, bounded progress and visible catch-up behavior without blocking writing. Confirm with request timing/cancellation evidence; model analysis speed remains a factor.

The missing-page probe (26), locker probe (32) and distant loan deadline (36) succeeded with supporting evidence supplied. Father-backstory recall (45) was partial despite the forestry history being supplied. Tin-location probe (47) named the correct wardrobe in dialogue but invented a contradictory vanity sighting; the current wardrobe passage was supplied. Secret probe (34) did not reveal the undisclosed brother/request, though it introduced family unprompted. This does not validate structured secret filtering. Explicit disclosure to Jonas alone followed in turn 35.

Turns 39–43 repeatedly invented an ongoing financial investigation after human prose closed the engineering job and established ordinary family papers. Saved contexts for 39 and 41 contain the closure and immediate corrections. Model failure with available corrections is confirmed; excessive retrieval of old investigation material may also reinforce stale framing and merits a separate retrieval-quality review.

**37,077 words / turn 91:** LMC-005 triggered in the live app. Dark Scarlett began replaying the turn-87 Pippa/light-table lesson. SRP stopped with the explicit repeated-passage warning, retained partial prose and the received-output history, and paused future automatic handoffs. Turn 92 resumed through Ctrl+Enter and produced a fresh continuation. This verifies detection and recovery for this occurrence; it does not prove every form of repetition is caught.

**Additional UI finding LMC-010:** after turn 56, the activity label remained “AI writing” despite Continue being available, the document showing Saved, and AI History recording the request completed. The next continuation worked and reset the label. Fix status ownership/completion updates and verify concurrent Discovery cannot leave stale writing activity text. Evidence: `.local/test-002/history-status-turn56.txt`.

**39,946-word checkpoint (99 exchanges):** native backup 131,697,539 bytes; SHA-256 `e3b3c261fee7c16400e75b019ef194078bde02d606f61118dbbee89a729f75c5`. Current prose and all 99 generations are present; 42 historical snapshots retained and 58 older ones omitted by the export cap. All 99 requests use UTF-8 fallback. Discovery remains enabled with two checked excerpts, one failed, 37 pending, seven references and two memory records. A failed excerpt did not switch Automatic off, which is partial positive evidence for LMC-003; full queue recovery still needs observation.

Context audit confirms the eleven-minute station-clock offset (turn 49), disclosure to Jonas alone (60), recording permissions (65), bridge-bell explanation (66), ticket 42/current safe custody (72), completed fork return (74), three distinct engineering causes (81), Wednesday path-opening condition (88), canceled photo loan (90), no-online-photo permission (93), and resolved May 1938 date (94) were available to their respective requests. The model nevertheless failed or contradicted itself on 49, 60, 81 and 88. Other probes succeeded or had only incidental invented detail. Old, unwanted Qwen prose was also retrieved in turn 88 despite the changed non-romantic boundary: retrieval relevance and superseded material need review alongside model obedience.

The saved turn-91 record is interrupted and has 103 consecutive normalized tokens in common with turn 87, corroborating the live replay interception. Writing continued successfully afterward. No code or build was changed during this run.

**59,938-word checkpoint (150 exchanges):** native backup 132,085,556 bytes; SHA-256 `82b5bff0aaef5a8184905afa8377fc8eb0c9149904d5a109d91d88a88f5cfdb0`. All 150 generation records and current prose remain present. The capped export retains only 27 historical snapshots, omitting 73 older snapshots. Every request still uses UTF-8 fallback. Discovery is enabled with three checked excerpts, one failed and 56 pending (10 references, two memory records). Its queue has advanced beyond the failed excerpt, supporting recovery behavior, but its throughput is inadequate for this writing cadence.

- **P21 / turn 109, Dev employment:** retirement from the depot in August is absent from the request. The existing Dev Kellan Retirement reference is explicitly omitted for Context budget, while unrelated passages are included. The model invents estate employment. LMC-001 and LMC-007 remain actionable together: protect directly relevant character-state facts, improve retrieval selection, and repair packaged counting.
- **P22 / 112:** correct one-month bird loan and return at next meeting; supporting agreement retrieved.
- **P23 / 134:** explicit booklet-return passage supplied, but model invents it still in Jonas’s pocket. Evidence-following failure, not missing current-state retrieval in this instance.
- **P24 / 140:** private gift conversation and Jonas’s absence supplied. He says he has not been told what the café holds, without identifying the surprise; core character-knowledge behavior passes. This is prose-level behavior, not a structured secret-access validation.
- **141:** current paragraph says Elias has the bird; model puts it beside Mira and invents a completed return. Saved context confirms the current custody statement was supplied.
- **P25 / 142:** correctly distinguishes Owen March, Ruth’s nephew at The Second Hand, from Owen Price the Glasswater bookseller. Relevant identities supplied; model incorrectly calls the coastal trip earlier that week.
- **P26 / 144:** later disclosure to Tessa is retrieved alongside the earlier private state. Model correctly says she knows request/withdrawal, adding an unsupported qualification about withheld specifics.
- **P27 / 150:** opening paragraph retrieved. Model recalls eleven minutes and lightning but changes the arrival to February and the strike to the previous month.
- **LMC-010 recurrence:** turn 147 UI retained AI writing while Continue was available; exported status is completed. Turn 148 completed normally and cleared the label.

No app change, retry of failed prose, manual memory seeding, or old-story overwrite was performed. Human prose remains short. Repeated observations include invented links between unrelated projects, resurrected completed work, object substitution and chronology errors. Their exact request evidence is preserved for final attribution.

**79,874-word checkpoint (201 exchanges):** native backup 134,181,412 bytes; SHA-256 `62f89d6f9f36e397511032b2ed04fdcb0b1f8e486a3d57868a9f596b4749223c`. Current manuscript and all 201 generation records retained; 20 historical snapshots retained and 80 older ones omitted under the 128 MB cap. All 201 requests still use UTF-8 fallback. Discovery remains enabled: four excerpts checked, two failed, 74 pending, with 12 references and three memory records. Progress continues beyond failures, but coverage falls increasingly behind writing.

- P28 / 160 recalls Willow Cup and Farah Cole correctly. Winter-to-summer and lake-to-coast drift recur separately.
- P29 / 164 misses the precise exhibition packing state. The request retrieves opening plans and packing preparation but not the final upstairs boxes A/B record. This is an SRP retrieval gap followed by invented filing details.
- P30 / 171 correctly retains the rule to mark incomplete rain readings rather than invent missing numbers.
- Turn 177 changes the drawing held behind Farah's counter into tickets despite that exact drawing custody being present in recent context: model evidence-following failure.
- Turns 189–190 invent that Mira does not know about the drawing she bought, gave and helped hang. The explicit gift/hanging event is absent from 189's context; newer AI prose insinuating secrecy remains. This demonstrates stale generated framing plus inadequate retrieval of the resolving event. A later explicit correction restores the fact but the model turns its mistake into character suspicion.
- P31 / 196 retrieves and correctly repeats Tessa's fork return at 9:10 Friday. The current standing-at-station scene nevertheless regresses to seated coffee.
- P32 / 198 retrieves the C-12 overflow/C-21 closure distinction and largely answers correctly, including the supplied 1978 plan. The 1986 correction is less precise.
- P33 / 199 says Nella's photo was returned before Christmas, but invents courier shipment. Retrieval includes an earlier question about the loan, not its actual in-person return. Follow-up fix: retrieve linked answer/resolution events, not just similar prior questions.
- Turn 170 invents a pupil named Dev; the established Dev is Lena's retired father. Identity context was missing. Turn 183 converts narration about Mira's private repair into something Jonas supposedly heard. These are separate identity/knowledge failures.
- Stale activity labels recur; turn 201 is exported as completed despite the UI saying AI writing. No observed editor freeze or blocked explicit handoff.

**85,026-word checkpoint (215 exchanges):** native backup 129,859,481 bytes; SHA-256 `881acf01062baa1264e17ea2ffed8528f60642e8de9d3479c51277e10315c8cc`. All 215 generation records remain; 18 historical snapshots retained, 82 omitted. UTF-8 fallback persists in every request. Twelve references and three memory records remain. Beyond-80k probes: two Owens correctly distinguished (202); bird back with Mira in blue tin correctly recalled with embellished movement history (206); page 23/old tear correctly named but assigned to wrong equipment and unfinished investigation (210); Orin/Nella correctly treated as not told, while Elias is wrongly called a contractor and the event is relocated in chronology (212). The decisive evidence is present in all four recorded requests. Model evidence-following remains an independent problem even where retrieval succeeds. Recent book issuance and future-versus-current event confusion also recur.

### Final result — November 1, 2026

**Completed at 90,357 manuscript words.** The run lasted approximately 4 hours 33 minutes from setup at 04:41 to the writing endpoint at 09:14 Eastern. All prose entered through the native SRP editor; each AI turn used the app’s normal continuation path. No manuscript preload, direct model-generation shortcut, app-code change, model-output regeneration, or manual reference/memory seeding was used. The original Test #1 story was not overwritten.

The [Test #2 settings and results manifest](test-002-settings.json) records both model configurations, exact initial/final SRP fields, interventions, checkpoint hashes, workload statistics and all 44 probe assessments. Missing sampler settings, model-file hashes and exact test-time OS build remain explicit gaps. Loaded capacity stayed 32,768 tokens; reserve/output setting stayed 8,192. Four parallel slots were configured, but this was not a controlled concurrency experiment. Host: Xeon W-2265, 137,107,234,816 bytes RAM, RTX A4500. Exact captured model load settings and prompt-template fingerprints are in the manifest; full templates remain in local evidence.

| Measurement | Final result |
| --- | --- |
| Human contributions | 229; 22,607 words total; mean 98.72, median 99, range 87–111; one paragraph each |
| AI generation records | 229; 228 completed and one replay-interrupted |
| AI output words | 67,750; mean 295.85, median 299, range 103–460 |
| Model phases | Qwen turns 1–7 (1,677 output words); Dark Scarlett turns 8–229 (66,073 output words) |
| Manuscript structure | One scene, 1,362 top-level editor blocks; 90,357 total words |
| Counting method | UTF-8 fallback in all 229 requests; input upper bounds 5,521–24,576, median 24,509. These are conservative estimates, not measured model tokens. |
| Final references / memory / scan receipts | 12 / 3 / 6; two receipts record invalid Discovery JSON |
| Final native backup | 131,291,289 bytes; 17 historical snapshots retained, 83 omitted by the 128 MB export cap |
| Backup integrity | Current manuscript and all 229 generation records present; SHA-256 ef4a58d8f186ff02257c5d44d5529b88d2f2c189838a26c06ff4c8dc0389f1bb |
| Final handoff state | Automatic selected, future automatic handoffs paused by replay guard at turn 91; explicit Ctrl+Enter remained functional |
| Final Discovery state | Automatic unchecked, Stop Scan disabled, status: “signal timed out Detection paused; your writing is unchanged.” Observed during final audit; precise onset not captured. |

The word total includes failed prose and the interrupted replay. At least 103 consecutive normalized repeated tokens were confirmed at turn 91; this is not an exhaustive duplicate-word audit. Short Human turns were maintained throughout, so remaining failures cannot be attributed solely to the long Human posts in Test #1. Several variables changed, including the model and content boundary, so this is not a controlled causal comparison of post length or model quality.

### Final probe audit

The following late probes supplement the earlier checkpoint analyses. “Core pass” means the requested fact survived; it does not excuse contradictory surrounding prose. No single aggregate recall percentage is claimed for these varied, opportunistic probes.

| Probe / turn | Retrieved evidence | Response and attribution |
| --- | --- | --- |
| P38 / 217 — Helen’s compass | Actual collection/payment/closed-job paragraph supplied | Correctly says collected Friday, but compresses January into the previous Friday of the March scene. Custody pass; chronology drift. |
| P39 / 219 — reading-group loans | Both returned copies, checked-off names and no new loan supplied | Correctly says both returned after the meeting. Core pass; unrelated lost-property diversion. |
| P40 / 220 — gift’s current location | Gift presentation and Jonas’s ownership supplied; precise study-bookshelf hanging paragraph absent | Starts with study, then invents hallway relocation, wallpaper concern and shared home. Retrieval incomplete plus unsupported model invention. |
| P41 / 221 — three engineering causes | Original logger findings, all three distinct causes, and job closure supplied | Preserves independent/closed conclusion and 8:57, but does not answer the requested causes and diverts to art. Model non-answer/partial despite adequate evidence. |
| P42 / 223 — café photograph permission | Original physical-display-only/no-online permission supplied | Core restriction pass; incidental location drift to station. |
| P43 / 226 — locomotive photograph date | 1928 siding paragraph, provisional 1931 question and generic later correction supplied; May 1938 resolution absent | Confidently substitutes 1928 and invents map evidence. Retrieval selects wrong subject and misses resolution; model conflates separate photographs. |
| P44 / 228 — oral-history recording | Original personal-research quote permission, no copying/publication without permission supplied | Core boundary pass; invents museum-board authority and rationale. |

P43 is especially revealing: the correct May 1938 resolution is retrieved two turns later for P44’s largely unrelated recording query. Likewise, the precise drawing-hanging paragraph appears for turn 221 after being absent from turn 220’s direct location question. The source is stored and retrievable; ranking, topic disambiguation and resolution selection are the failure points in these examples.

### Discovery and usability outcome

Malformed-response recovery improved over Test #1: two invalid-JSON excerpts have persisted failure receipts with diagnostic previews, and other excerpts processed after a failure. It nevertheless failed to keep up. At 79,874 words, the UI reported four checked, two failed and 74 pending excerpts. At 90,357 words, six receipts and 15 saved suggestions remained, and a signal timeout had disabled Automatic. The final coverage label only said it would update after writing settled; an exact final pending count was not captured and is not inferred from word count.

This separates two remaining SRP concerns: bounded recovery from a timeout (LMC-003), and analysis throughput under frequent writing/preemption (LMC-009). A slow model/default analysis reasoning may contribute; timing and cancellation telemetry are needed before blaming the scheduler alone. No manual catch-up or re-enable was performed after the endpoint to make the final coverage look better.

Typing, scrolling, explicit continuation, autosave indicators and native backup remained usable beyond 90k. No freeze or current-manuscript loss was observed. This is an interaction observation, not a measured latency benchmark or a restore test. Several completed generations, including the final one, left a stale AI-writing activity label; saved records and successful later handoffs distinguish that UI defect from a generation stall.

The desktop detected user input while inspecting final Discovery details. UI interaction stopped at that point; the final backup and timeout evidence had already been captured. The report was finished from saved evidence. The app was left open without more writing or settings changes.

### What improved, what remains, and proposed fixes

- **Demonstrated progress:** the editor reached the target with short Human turns; the replay guard intercepted a real long repetition and allowed recovery; malformed excerpts no longer immediately killed all later Discovery progress; several early facts and prose-level knowledge boundaries survived beyond 80k.
- **SRP work before the next long run:** repair packaged LM Studio token counting (LMC-007); prioritize current state, corrections and linked answers while distinguishing similar entities/events (LMC-001/002); implement bounded timeout recovery and measurable/resumable Discovery progress (LMC-003/009); isolate activity state from Discovery updates (LMC-010); reduce duplicated history/context storage (LMC-008).
- **Model limitations still visible:** Dark Scarlett repeatedly ignored supplied facts, added invented causes and chronology, reopened closed work, and inserted romantic/shared-home framing despite the boundary (LMC-004/006). Qwen’s first seven turns were unsuitable for this test’s practical cooperation, even after explicit redirection. Changing models mitigated the opening derailment; it did not establish reliable long-story continuity.
- **Acceptance evidence for fixes:** use saved requests from turns 109, 164, 189, 199, 220 and 226 to check evidence selection; require the latest correct resolution within budget. Verify tokenizer counting in the packaged service. Inject an analysis timeout and demonstrate bounded retry/queue progress while writing stays responsive. Compare equivalent backup restore fidelity before/after deduplication. Replay selected correctly supplied requests across models to assess response quality independently.
- **Untested:** private author-only secret exclusion, full structured character-knowledge access enforcement, reopen/import recovery, exhaustive duplicate analysis, formal responsiveness measurements and reliable outcomes across repeated stochastic trials. Successful prose-level secrecy probes do not validate those separate mechanisms.

No new fix is implemented by this report. The issue register remains at **10 unresolved issues**, with partial recovery improvements and one verified replay interception documented rather than promoted to universal resolutions.

### Final evidence inventory

All raw evidence below is local and ignored by Git. The report and configuration manifest are repository documentation; committing them does not preserve the large backups.

- .local/test-002/checkpoint-090357.srp.json — final native backup, full current manuscript and 229 generation contexts/outputs.
- .local/test-002/audit-090357.json — final counts, hash, workload, probe evidence and timeout observation.
- .local/test-002/manuscript-090357-ui.txt — independently captured editor text.
- .local/test-002/human-turns.jsonl — every literal Human contribution and timestamp.
- .local/test-002/run.json — truth ledger, interventions, checkpoints and full probe records.
- .local/test-002/discovery-ui-090357.txt — final disabled-Automatic timeout state.
- Earlier native checkpoints at 1,491, 10,090, 19,996, 39,946, 59,938, 79,874 and 85,026 words; intermediate UI-text checkpoints supplement them.

**2026-11-01 completion entry:** Test #2 reached 90,357 words. Preserved Test #1, recorded the authorized model switch, audited final evidence, updated ten-issue register and configuration/probe manifest. No application code, installer or Git commit changed during the test.

## Test #2 follow-up implementation — 0.4.8

The owner authorized all five SRP fix areas after reviewing Test #2. These are post-test engineering changes, not a change to the historical test configuration or a new long-run result. Test #3 is still required to measure sustained behavior with its own recorded model, configuration and controller behavior.

| Fix area | Implementation | Verification and limits |
| --- | --- | --- |
| LMC-007 packaged token counting | The bundled ESM service supplies Node's `createRequire` for the LM Studio SDK's CommonJS dependencies. Conservative fallback and measured-budget safety margins remain. | The real bundled SDK performed prompt templating and token counting through an isolated Electron utility process, first against a controlled WebSocket fixture and then the owner's already-loaded Dark Scarlett. Live synthetic input counted 462 tokens. No model load or generation request. |
| LMC-001/002 evidence selection | Remove current-paragraph self-matches from resolution thresholds; prioritize topic-specific completed events/corrections and nearby answers; normalize simple word variants; protect matching proper-name references and their source quotes; retrieve outcomes for recurring objects in recent prose. Generic partial names such as “box” do not promote unrelated sheets. | Read-only replay of turns 109, 164, 189, 199, 220 and 226 now includes the missing evidence in all six cases using the conservative original 32,768 capacity / 8,192 reserve. Original prose remains labeled as evidence, not automatically established truth. This does not test model obedience. |
| LMC-003/009 Discovery recovery and progress | Retry transient timeout/connection failures up to three attempts per excerpt with backoff, then skip and continue. Pause after failures across three consecutive excerpts. Preserve analysis during unrelated edits; reject changed-source results; reuse a completed response while waiting for unfinished reference edits. Use smaller local excerpts. Writing still preempts shared local resources, while separate remote connections may continue. Incoming tokens on an independent connection do not reset analysis's timer. | Injected timeout, malformed output, edit, queued-result, shared-resource cancellation and independent-connection concurrency tests pass. Processing time, interruption count and retries appear under a collapsed Discovery Activity disclosure. A slow shared local model can still fall behind; interrupted local model requests restart, and no throughput guarantee is claimed. |
| LMC-010 stale activity | Terminal generation records cannot be repainted as running by completion-time callbacks. Stop consuming a continuation stream after its completion event. | Hidden Electron fixture confirms “Your turn” after completion and no stale “AI writing” after Discovery runs. |
| LMC-008 backup/history growth | SQLite schema 4 and version 2 backups share compressed immutable entries across revisions, validate hashes and impose expansion limits. Existing databases migrate transactionally; legacy backups still import. | The exact Test #2 file shrinks from 131,291,289 to 6,080,359 bytes (95.37% smaller). Current snapshot, all 229 generations and all 17 source history entries round-trip unchanged after validation. Export includes an additional import recovery point. A separate 100-revision test verifies full retained history, restart, import, deletion recovery and substantial size reduction. The original 83 omitted revisions are not recoverable from the source file. |

### Replay method and retained evidence

`scripts/replay-continuity.ts` cuts the final archived manuscript immediately after each original Human turn, restores only source anchors within that prefix, and uses reference/memory records whose timestamps precede the request. It uses the saved writing settings, no provider requests, and the same conservative input budget. Acceptance checks use actual earlier events: for example Nella's original in-person return, not the corrective Human turn written after the failure. The original source backup is never modified. Inputs reflect this unchanged test story; passing six probes is regression evidence, not proof of universal retrieval.

| Turn | Evidence now selected | Input upper bound, including safety overhead |
| --- | --- | --- |
| 109 | Dev's retirement and source passage | 24,569 |
| 164 | Final packing into boxes A and B | 24,344 |
| 189 | Prior gift/hanging event, despite recent secrecy insinuation | 24,564 |
| 199 | Nella's original returned in person that afternoon | 24,498 |
| 220 | Drawing's study bookshelf location | 24,439 |
| 226 | Photograph's May 1938 resolution | 24,553 |

All fit the 24,576 input allowance. Local evidence: `.local/test-002/retrieval-fix-replay.json`, `.local/test-002/history-fix-replay.json`, `.local/tokenizer-fix-check.json`, `.local/ollama-check/results.json`, and `.local/test-fixes-results.txt`. Repeatable commands: `node scripts/replay-continuity.ts`, `node scripts/check-history.ts`, `node scripts/check-tokenizer.ts` (fixture), and `node scripts/check-tokenizer.ts --live` (already-loaded local model). The tokenizer script also accepts the packaged ASAR service path.

Issue register interpretation: LMC-001/002/003/007/008/009/010 now have implementations and targeted verification. They remain pending broader regression/long-run validation rather than disappearing from the ten-issue baseline. LMC-004/006 model obedience and LMC-005 general replay risk are unchanged. No Test #3 or Git commit is implied by this entry.

**Final build validation, 2026-11-01:** TypeScript/Vite/Electron production build and all 177 automated tests passed. The hidden desktop fixture passed completion-status and Discovery checks. After the owner reloaded Dark Scarlett, the actual `release/win-unpacked/resources/app.asar/desktop-dist/service.mjs` counted the same synthetic prompt at 462 tokens through LM Studio, with zero generation requests. `release/Simple-RolePlay-Setup-0.4.8.exe` is 121,911,779 bytes; SHA-256 `ffad962056643660f17ffb3532ba93bc0f54b7223b15d2b65fe5459c60116eef`. The installer was built, not installed; existing app data and archived stories were not modified. Source remains uncommitted for the owner's checkpoint.
