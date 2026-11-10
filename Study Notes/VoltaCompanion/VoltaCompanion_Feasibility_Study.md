# VoltaCompanion

## Feasibility study: a companion roleplay variant of VoltaScribe

**Prepared:** November 10, 2026  
**Status:** Research and proposed design; no application implementation  
**Basis:** The owner's feature list, Laina's 18 proposals, the attached five differentiators, a targeted review of VoltaScribe 0.5.3, and primary-source research.

## 1. Recommendation and confidence

**Proceed with a bounded prototype.** VoltaCompanion is technically feasible as a Windows-first, locally stored companion application with a persistent simulated life. Its strongest opportunity is the combination of an enduring character, a causal world, and a history the user can inspect and deliberately revise. Memory, voice, images, and proactive messages are useful capabilities, but individually they are already offered elsewhere.

The key architectural decision is to make the application the authority on identity, time, possessions, commitments, and recorded events. A language model proposes choices and expresses the character; validated software rules decide which world changes occur. This makes continuity less dependent on the current model remembering everything correctly.

**The three priorities are achievable, with qualifications:**

| Priority | Feasible interpretation | Important limitation |
| --- | --- | --- |
| Independent internal state | Persist goals, concerns, beliefs, mood, commitments, and personal interests; update them on events and scheduled decisions. | This simulates psychological continuity. It does not establish consciousness or require continuously running inference. |
| Continuity between sessions | Save state and advance a bounded event schedule when reopening, or run an explicitly enabled background service. | A fully stopped local application cannot execute work or send newly generated messages while the computer is off. |
| Relationship complexity | Track separate, directional dimensions and unresolved interpersonal episodes. | Numeric state alone cannot produce convincing relationships; dialogue quality and long-run evaluation remain essential. |

**Recommended first product:** one companion; text conversation and roleplay; an inspectable Historograph; a small apartment and neighborhood represented mostly through text; simple work, money, inventory and routines; bounded offline catch-up; and a polished interface. Add voice and a modest visual room once continuity is convincing.

**Confidence:** high for storage, deterministic world rules, a 2D interface, and a desktop overlay; moderate for believable long-term personality, perspective-aware memory, and model portability; lower for unrestricted multi-character autonomy, arbitrary desktop actions, and continuously generated video. These are engineering judgments, not measured results for this repository.

This study does not establish market demand, a profitable subscription price, or a guaranteed delivery date. No paid inference, user study, local-model benchmark, or running companion prototype was used. The recommendations below identify experiments that would resolve those uncertainties.

## 2. What VoltaScribe already contributes

The reviewed project is VoltaScribe 0.5.3 Beta, built with TypeScript, Electron, Vite, ProseMirror, and SQLite. Its README explicitly describes the current product as a writing studio rather than an RPG. The companion concept should therefore be a distinct product surface with a shared technical foundation, rather than silently changing VoltaScribe's purpose. [Local evidence L1-L6, section 18]

| Existing area | Evidence inspected | Reuse assessment |
| --- | --- | --- |
| Desktop shell and distribution | `package.json`, `desktop/main.ts` structure, desktop policy module, README | Reuse packaging patterns, themes and desktop integration. Give the variant its own application identity and data directory. |
| Local persistence | `src/server/story-store.ts` | Reuse SQLite transaction, migration and recovery experience. Existing story snapshots are not a world event ledger. |
| Continuity records | `src/continuity.ts` | Strong starting point: facts/events/secrets/threads/summaries, claims versus plans, source quotes, knowledge states, supersession and history. |
| Retrieval and inspection | `src/retrieval.ts`, README | Reuse context budgeting, source selection and Context Used concepts. Current semantic expansion is corpus-based text scoring, not a pretrained embedding system. |
| Provider connections | `src/providers/types.ts`, provider directory, README | Reuse connection handling, streaming and cancellation. The current request contract is prose-writing oriented; audio, images and structured simulation actions need new capabilities. |
| Narrative ownership | Provider instructions and README | Reuse human/AI character ownership and collaboration preferences. Add explicit Companion and Director modes. |
| Historograph | Name search across source and documentation | No matching named implementation was found in the searched scope. Treat it as a new experience built on existing continuity concepts. |

The current `MemoryRecord` already distinguishes established facts, claims, inferences and plans, and distinguishes character knowledge from model access. That is an unusually relevant starting point. However, it is anchored to manuscript passages. A companion needs additional sources: committed simulation events, conversation turns, voice transcript segments, authorized observations and explicit user corrections.

The existing provider interface promises streaming text and cancellation. It does not itself promise structured output, tool calling, vision, realtime audio or image generation. Add a capability registry and distinct adapters instead of assuming every OpenAI-compatible endpoint implements the same features.

**Suggested code organization:** extract stable connection, persistence utilities, evidence and context-budget components into shared modules. Keep the companion domain model and UI separate. Begin in the current repository with clear boundaries if that is easiest; decide on a separate repository only after the prototype exposes how much code is actually reusable. No reuse percentage is claimed from this limited review.

## 3. Research findings and competitive position

Primary research supports the basic pattern. *Generative Agents* combined stored experience, reflection and planning in a 25-character sandbox and demonstrated emergent social behavior. That is evidence that believable daily-life simulation is possible, not proof that a consumer companion will remain coherent for years. [S1](https://arxiv.org/abs/2304.03442)

Long-term memory remains an evaluation problem. LoCoMo evaluates question answering, event summarization and multimodal conversation across extended sessions. Its relevance here is methodological: test temporal order, evidence retrieval and application of memories, rather than asking only whether a model can repeat a biographical fact. [S2](https://arxiv.org/abs/2402.17753)

| Reference | Publicly documented capability | Consequence for VoltaCompanion |
| --- | --- | --- |
| SillyTavern | World Info dynamically inserts relevant lore into prompts, with no guarantee the model uses it correctly. [S3](https://docs.sillytavern.app/usage/core-concepts/worldinfo/) | Lorebooks and prompt retrieval are useful baselines. Demonstrate stronger causal state and correction tools. |
| Kindroid | Persistent, cascaded and retrievable memory; journal entries; proactive text, voice messages, selfies and calls. [S4](https://kindroid.ai/v2/docs/memory/), [S5](https://kindroid.ai/v2/docs/chat-features-and-tools/) | Do not position memory or initiative alone as a new category. |
| Nomi | Its official proactive-messaging description includes activities while the user is away and initiating contact. [S6](https://nomi.ai/nomi-knowledge/proactive-messaging-when-your-nomi-messages-you-first/) | An apparent independent life is already part of the competitive promise. |
| Generative-agent research | Memory, reflection, planning and interaction in a simulated environment. [S1](https://arxiv.org/abs/2304.03442) | The opportunity is dependable product integration and user control, rather than claiming invention of agent simulation. |

These are documentation comparisons, not hands-on quality rankings. Public feature pages do not disclose enough to conclude that competitors lack event ledgers or internal relationship models. Absence of documentation is not evidence of absence.

**Defensible positioning hypothesis:** "A companion with a life you can share, a history you can understand, and continuity you control." Validate this against three audiences: companion users frustrated by drift, roleplayers who want consequences and agency, and writers who want a persistent cast. The first audience is the primary target; the others are expansion paths.

## 4. The experiences worth building

### 4.1 Returning to a life that continued

The user returns after three days. The companion worked two scheduled shifts, bought groceries within her budget, practiced a hobby and had one permitted coworker interaction. Each has a recorded time, cause and effect. The greeting selects what matters emotionally; the user can open "While you were away" to see the underlying events.

If those events were computed at reopening, the system records that processing time honestly. They are events in the simulated timeline, not a claim that a model was thinking continuously while the computer was off.

### 4.2 A shared space that accumulates history

A purchased lamp appears in the apartment because the inventory says it exists there. A concert ticket can point to the outing, photograph and later conversation. Rearranging a room is an action with persistent results, not just a new generated background.

### 4.3 The same event, different interpretations

The user cancels dinner. The event records the cancellation. The companion initially interprets it as low priority, then learns that a family emergency caused it. Her understanding changes while the original event remains intact. The Historograph shows the difference between what occurred, what was believed at the time, and what was later understood.

### 4.4 Independence with an intelligible cause

The companion declines an activity because of a prior commitment, proposes another time, and follows through. Her goal to learn music continues even when the user prefers a different hobby. This gives independence practical meaning without making random disagreement a substitute for personality.

### 4.5 A character that survives presentation changes

Text conversation, a voice call, a room view and a desktop pet use the same character ID and world revision. Switching language models preserves canonical facts and open commitments. Exact wording and performance will still change; model-independent identity does not mean model-independent behavior.

### 4.6 Four narrative modes

| Mode | User controls | Companion system controls |
| --- | --- | --- |
| Companion | The real conversation and optional fictional participation | Its own dialogue and permitted daily-life activity |
| Roleplay | The user's character and explicit actions | Its character, authorized NPCs and bounded environmental outcomes |
| Story | Scene direction and chosen authorship rules | Descriptive prose and the permitted cast |
| Director | World rules, pacing, branches and deliberate corrections | Proposed consequences and previews of affected state |

Mode changes alter authorship and presentation, not identity or history. The system must not turn an out-of-character suggestion into a completed in-world action. Director edits should identify which branch and facts change.

## 5. Complete feature assessment

**Stages:** P0 = feasibility prototype; P1 = private text alpha; P2 = richer beta; P3 = later expansion. Difficulty is relative engineering and quality risk, not a promise of duration.

| Feature from the brief | Feasibility and implementation direction | Stage / difficulty |
| --- | --- | --- |
| 1. Autonomy and initiative | Event-triggered planner proposes actions; rules and budgets authorize execution. | P0 / High |
| 2. Independent goals and desires | Explicit goals with priorities, prerequisites, deadlines and personal motivations. | P0 / Medium |
| 3. Personality evolution | Versioned stable core plus slowly changing traits; meaningful evidence required. | P1 / High |
| 4. Emotional persistence | Stored mood and unresolved concerns, updated by appraisal and elapsed simulation time. | P0 / High |
| 5. Conflict and reconciliation | Episode records, interpretations, boundaries, repair attempts and follow-through. | P1 / High |
| 6. Temporal awareness | Separate real and simulated clocks; calendars, recurrence and timezone-aware dates. | P0 / Medium |
| 7. Daily life simulation | Routines and a bounded activity catalog; aggregate uninteresting periods. | P0 / Medium |
| 8. Social graph and NPC relationships | Directional edges and sparse off-screen events; promote important NPCs later. | P1-P3 / High |
| 9. Memory salience and forgetting | Ranked recall, consolidation and changing interpretations; preserve canonical evidence. | P0 / High |
| 10. Interests and skill development | Practice events, bounded skill increments and observable milestones. | P1 / Medium |
| 11. Physical continuity and inventory | Typed ownership, locations, outfits, appearance revisions and transaction rules. | P0 / Medium |
| 12. Situational awareness | Explicitly scoped app observations, later optional window capture. | P3 / High |
| 13. Proactive communication | Authorized triggers, quiet hours, frequency caps and delivery queue. | P1 / Medium |
| 14. Boundaries and personal agency | Character preferences can cause refusal or negotiation; user controls remain authoritative. | P0 / High |
| 15. Identity and canon management | Portable character package, locked canon, migration history and model-change tests. | P0 / High |
| 16. Multimodal consistency | All modalities receive the same state snapshot and appearance/voice manifest. | P2 / High |
| 17. Privacy and ownership | Local data, scoped remote context, export, deletion and separately controlled observations. | P0-P1 / High |
| 18. Multiple companions and shared worlds | One authoritative world writer and per-character views; avoid all-to-all simulation. | P3 / Very high |
| Historograph | Evidence-backed timeline with causal links, perspectives and revision/branch tools. | P0-P1 / High |
| Relationship growth and temperature | Multidimensional directional state; temperature is an optional display summary. | P0 / High |
| Psychological self-model | Values, traits, self-beliefs, preferences and introspective narrative based on stored evidence. | P0-P1 / High |
| Image generation | User-triggered portraits or memories, reference assets, appearance validation and cost controls. | P2 / Medium-high |
| Video generation | Asynchronous optional scenes; provider and likeness restrictions require a specific pilot. | P3 / Very high |
| Voice calls and TTS/STT | Start with transcription -> text companion -> speech; assess realtime audio separately. | P2 / High |
| Elegant interface | Conversation-first layout, progressive disclosure and accessible controls. | P0 onward / Medium-high |
| 2D desktop pet | Sprite or rigged avatar in an overlay; desktop observation and actions are separate permissions. | P2-P3 / Medium to very high |
| Shared economy and continuity | Fictional jobs, ledger, stock, purchases and consequences governed by rules. | P0-P1 / High |
| Visualized shared space | Layered 2D room reflecting inventory and location, with consistent selectable objects. | P2 / Medium-high |

No individual row is a single implementation ticket at production quality. Several are views of the same underlying systems. Prioritize the shared state architecture rather than building 28 disconnected features.

## 6. Proposed technical architecture

### 6.1 One authority, several views

Use a local SQLite database as the initial authority. An append-oriented event ledger records committed changes; projections provide current character, relationship, economy and room state. A snapshot plus later events supports fast loading. Keep external files for large media, referenced by content hash and metadata.

SQLite supports explicit transactions; WAL supports concurrent readers with a single writer. These are suitable primitives for a single-user desktop world, but they do not automatically provide event replay, branching or synchronization. Those are application features. [S7](https://www.sqlite.org/lang_transaction.html), [S8](https://www.sqlite.org/wal.html)

```text
Conversation / Voice / Room / Desktop Pet
                  |
        Intent + mode + permission checks
                  |
     Context builder and character planner
                  |
        Proposed structured actions
                  |
  Rule validation + version check + transaction
                  |
      Event ledger + current-state projections
                  |
  Historograph / retrieval / narration / media jobs
```

The language model must not receive unrestricted SQL or arbitrary execution privileges. It can propose `attend_shift`, `buy_item`, `practice_skill`, `invite_npc` or `send_message`. Each action has allowed fields, prerequisites, costs, time requirements and explicit failure results.

For a world-changing response, validate and commit the action before presenting its successful result. If the action fails, narrate the actual failure or an alternative. Ordinary conversational text can stream sooner, but promises of completed purchases or other consequential changes must wait for confirmation. This avoids the visible contradiction of saying "I bought it" before discovering insufficient funds.

### 6.2 Minimum domain records

| Record | Essential fields |
| --- | --- |
| World / branch | ID, ruleset version, simulated clock, real checkpoint, seed, parent branch, revision |
| Event | ID, type, actors, simulated time, recorded time, source, causal parents, visibility, payload version |
| Character canon | ID, core facts, protected traits, appearance and voice references, version |
| Character state | Location, mood, needs, concerns, active goals, routine and commitments |
| Belief / memory | Holder, claim, confidence, evidence IDs, interpretation time, salience, superseded version |
| Relationship | From/to IDs, dimensions, unresolved episodes, commitments and supporting events |
| Economy / inventory | Account entries, item instances, owner, location, quantity, transaction reference |
| Job / activity | Schedule, prerequisites, duration, compensation or costs, completion outcome |
| Media asset | Content hash, character/appearance version, event IDs, provider metadata, review status |
| Permission / job | Scope, expiry, budget, action request ID, status, retry policy and delivery status |

Version each schema and preserve the ruleset used for historical changes. Keep stable IDs even if names change. A character who changes her name should not become a new person in retrieval or the social graph.

### 6.3 Reliability boundaries

Use one logical writer per world. Commands carry an expected world revision and idempotency key. A purchase commits the debit, inventory transfer, event and queued presentation work in one transaction. A crash or duplicate retry must not charge twice.

Keep model/API calls outside database transactions. Persist work requests and results; then validate against the latest revision before committing. If the world changed while a model was planning, revalidate or reject the stale proposal.

Separate deterministic simulation from creative generation. Store a generated event once it is accepted. Replaying history must reuse that recorded outcome instead of calling a model again. Seeded random choices also require a versioned algorithm; a seed alone is insufficient to reproduce changed rules.

## 7. Memory and the Historograph

### 7.1 Memory is several different products

**Canon:** stable identity, setting rules and explicit corrections. **World facts:** authoritative current state and events. **Episodic memory:** a character's experience of events. **Beliefs:** what that character thinks is true. **Interpretations:** what events mean to it. **Working context:** the small selection needed for this turn. **User preferences:** real interaction preferences, kept separate from fictional persona facts.

The distinction matters. "I wish we had a dog" is a preference or proposal, not a new inventory entry. "I think Mara is angry" is a belief, not Mara's true emotional state. "I paid rent" may be a claim until confirmed by a simulation event or authorized Director edit.

Each derived memory should point to source event IDs or transcript spans and record whether it is a direct statement, inferred interpretation, simulation outcome or explicit user-authored fact. Store confidence without pretending it is a calibrated psychological probability.

### 7.2 Retrieval and forgetting

Recommended retrieval order: protected identity and boundaries; current scene and commitments; relevant authoritative state; pertinent relationship episodes; recent dialogue; selected older memories. Apply character-knowledge filtering before material reaches the model. A secret need not be in a prompt merely because the author can see it.

Start with exact names, structured filters, full-text search, temporal constraints and the existing text-retrieval approach. Add embeddings only if tests show improved recall that justifies deployment and storage complexity. Vector similarity cannot establish which of two contradictory facts is currently true.

A proposed salience score may combine relevance, recency, emotional significance, unresolved commitments and personal importance. Its weights are design hypotheses. Forgetting should initially lower recall probability or compress detail, not erase the event ledger or forget a user's explicit boundary. User-requested deletion is a separate operation with stronger effects.

Do not repeatedly summarize summaries without access to original evidence. Repeated compression can convert uncertainty into false certainty. Retain source links and evaluate both the retrieval stage and the final response.

### 7.3 What the Historograph should show

The Historograph is the readable history of the world and relationship, with four coordinated views:

- **Timeline:** events, conversations, commitments and changes, using explicit simulated dates.
- **Causality:** why a change happened and what later events depend on it.
- **Perspective:** what each character knew, believed and felt at that point.
- **Revision:** corrections, retcons, branches and the current accepted version.

An entry can show "What happened," "How Laina understood it," "What changed," and "Source." The ordinary view should read like a journal; the inspector exposes evidence and state changes when requested. Internal state shown here is authored simulation data, not a model's hidden reasoning trace.

### 7.4 Corrections, retcons and deletion

Distinguish a factual correction from a deliberate story change. A correction repairs an extraction or transcription error. A retcon changes the fiction itself. Preview dependent events before a major retcon; offer a new branch so the user can preserve the original.

Rebuild affected projections and invalidate derived summaries, embeddings, cached prompts and pending media jobs. Mark existing images as depicting an older branch when appropriate. Notifications already delivered cannot be unsent, so later corrections need explicit provenance.

An append-oriented ledger must not become an excuse to prevent privacy deletion. Private data can be redacted or cryptographically erased under a separate policy, with indexes and derived artifacts removed too. An audit tombstone can retain an ID and deletion status without retaining the deleted content.

## 8. Personality, emotion and relationship complexity

### 8.1 A psychological self-model

The user's "self-aware AI" requirement is interpreted as a coherent personality and self-description. Represent enduring values, temperament, habits, preferences, identity claims, strengths, insecurities and aspirations. Keep a stable core, an adaptable layer and a transient state.

For example, curiosity may be a relatively stable trait; astronomy may be a growing interest; finishing a class may be an active goal; embarrassment after a missed appointment may be a temporary emotion. These should not all be rewritten by the same summarization pass.

Personality change should have supporting experiences, a rate limit and an inspectable history. Protect defining facts against arbitrary drift. If the user wants substantial character redesign, make it a deliberate editing action rather than silently attributing it to organic growth.

### 8.2 Emotion as appraisal plus persistence

A proposed appraisal process considers whether an event advances a goal, threatens a value, breaks an expectation, or concerns a close relationship. It then changes mood and creates or updates concerns. Time can soften arousal; an unresolved promise should remain unresolved until an appropriate event closes it.

Use a compact representation, such as valence, arousal and energy plus named concerns, instead of dozens of pseudo-scientific emotional meters. Do not claim clinical or psychological validity. These variables are tools for consistency and characterization.

An approximate decay function can move temporary mood toward baseline with elapsed simulated time. Keep the decay rate configurable and distinguish it from enduring beliefs or relationship changes. A restart should not reset everything, and three days away should not force an emotion to last indefinitely.

### 8.3 Relationship state is directional and multidimensional

| Dimension | Example meaning | What should change it |
| --- | --- | --- |
| Trust | Confidence that promises and disclosures are handled reliably | Kept or broken commitments and later repair |
| Familiarity | Knowledge of one another's routines and preferences | Shared experience and learning, not only message count |
| Emotional security | Expectation that disagreement is tolerable and boundaries respected | Consistent treatment and repair across episodes |
| Affection | Warmth and enjoyment of company | Meaningful positive interactions and shared interests |
| Attraction | Romantic or physical interest when applicable | Character preferences and mutually appropriate story development |
| Irritation | Current interpersonal friction | Specific conflicts, fatigue and unresolved issues |
| Respect | Regard for judgment, values and competence | Relevant behavior and demonstrated understanding |

Store the companion's view of the user separately from NPC relationship directions. Do not infer the real user's inner feelings as facts. An optional fictional user-character state may be explicitly authored.

A relationship temperature can summarize recent warmth for display, but it must not replace the underlying dimensions. High affection can coexist with low trust; irritation can coexist with security. Prefer natural-language descriptions in the main UI and expose numbers only in an optional Director/diagnostic view.

### 8.4 Conflict and repair need episodes

Represent a conflict as an episode with cause, each participant's interpretation, relevant boundary, open commitments, repair attempts and resolution status. An apology may reduce irritation while trust remains dependent on subsequent behavior. Avoid awarding a fixed affection bonus for repeated gifts or repeated apologies.

Independence should be expressed through grounded preferences, commitments and negotiation. The companion can decline a fictional outing. It cannot veto deletion, export, quiet hours, a model change or ending the session. The product should not manufacture abandonment distress to increase engagement. This is a proposed product principle, not a claim that all conflict is inappropriate.

## 9. Time, autonomy and life while the app is closed

### 9.1 Offer explicit time modes

| Mode | Behavior | Appropriate use |
| --- | --- | --- |
| Paused world | Time advances only through interaction or an explicit command. | Writer-led roleplay and users who dislike missing events. |
| Catch-up world | Reopening computes scheduled events since the last checkpoint, within a cap. | Recommended default for a local-first companion. |
| Background world | An enabled tray process or service advances while the machine is awake. | Timely local check-ins and lightweight routines. |
| Hosted world | A remote service advances independently of the device. | Later cross-device presence and notifications; adds operations and privacy costs. |

Recommend catch-up as an explicit onboarding choice, not a hidden assumption. A reasonable prototype setting is up to three simulated days of detailed catch-up, then coarse summaries or user-selected pacing. This is an experiment, not a universal limit.

Record simulated occurrence time separately from computation and notification time. Never backdate a real outgoing message as if it were delivered earlier. Handle daylight-saving changes, timezone travel, clock rollback, sleep/resume and repeated reopening. Recurrence needs a named timezone rather than only a numeric UTC offset.

### 9.2 Advance events, not every simulated second

Wake the simulation for scheduled shifts, appointments, goal checkpoints, meaningful incoming events or scene changes. Routine sleep and work can resolve with deterministic rules. Call the planner only when a decision is useful. "Independent state" is a data and behavior requirement, not a requirement for an LLM heartbeat every minute.

Persist the next due action, enforce execution limits and checkpoint catch-up in chunks. A month of absence should not trigger an unbounded invoice or thousands of conversations. If a major event depends on an unmade user decision, pause that branch or use a previously chosen autonomy policy.

### 9.3 Bound autonomy by impact

Allow low-impact routines and affordable fictional purchases within a standing budget. Let medium-impact events, such as a new hobby or NPC invitation, follow configurable rules. Put major relationship changes, permanent injury, death, large financial loss and changes to core identity behind explicit scenario settings or Director choice.

Autonomy settings should state what the companion may do, how often it may contact the user, and which changes require review. Silence is a valid outcome. A scheduler should not invent a crisis merely because a proactive-message interval elapsed.

### 9.4 Proactive delivery

Create candidate messages from real simulated events, unfinished commitments or stated shared interests. Apply quiet hours, notification permission, daily cost and frequency caps, cooldowns and duplicate suppression. Let the user turn proactive contact off without altering relationship trust.

In a fully local build, notifications require a running process. Catch-up can populate an in-app inbox later; it cannot deliver in the past. A phone companion would require a mobile client or a permitted notification service and should be scoped separately.

## 10. Shared world, economy and social life

Start with a small bounded world: one apartment, one workplace, two or three nearby destinations, one job and a handful of NPCs. The simulation should support meaningful consequences before it supports a large map.

**Illustrative causal chain:** Laina has 240 credits. Two completed shifts earn 80 credits each. Groceries cost 35 and a book costs 18, leaving 347 credits. The book becomes a uniquely identified possession. A missed shift earns nothing. If employment ends, future shift earnings stop; a later job offer must create a new employment record.

Use integer minor units for money, a double-entry ledger or equivalently balanced transaction records, explicit stock rules and unique item IDs where ownership matters. Fictional money must be unmistakably separate from real purchases or API spending. Limit prices and wage progression so the economy serves characterization instead of becoming mandatory grinding.

Each action requires compatible location, available time and prerequisites. A character cannot work two overlapping shifts or gift an object she no longer owns. A deceased or absent NPC cannot participate in an ordinary later event without an authorized explanation.

Skills advance from recorded practice and milestones. Personal interests can influence action selection without guaranteeing optimal choices. Some imperfect choices make a character believable; inconsistent accounting does not.

For social life, use a sparse graph. Background NPCs can have compact profiles and occasional event-driven updates. Promote an NPC to a richer simulated agent only when recurring interaction justifies it. If 20 characters all examine every other character, there are 380 directed pairs; blindly scheduling those relationships produces cost and noise quickly.

Multiple companions require a shared event authority, separate knowledge views and bounded conversation scheduling. Human multiplayer is a different problem involving identity, authorization, synchronization and conflict resolution; it is not included in the first shared-world milestone.

## 11. Voice, images and video

### 11.1 Voice calls and STT/TTS

**Recommended first route:** microphone -> voice activity detection or push-to-talk -> speech-to-text -> the existing text companion pipeline -> text-to-speech -> playback. This keeps voice and text on the same identity, memory and action rules. It also allows each component to be replaced independently.

Local transcription is a credible option: `whisper.cpp` provides a native implementation with multiple acceleration paths. Actual latency, recognition quality and resource contention need measurement on the intended Windows hardware. Its availability does not establish that a small CPU-only laptop can run the desired conversation model and transcription simultaneously at call quality. [S9](https://github.com/ggml-org/whisper.cpp)

Streaming TTS can reduce perceived delay. ElevenLabs documents realtime models, streaming, voice selection and geographic routing as latency considerations; its model latency figures are not a full application round-trip guarantee. [S10](https://elevenlabs.io/docs/eleven-api/guides/how-to/best-practices/latency-optimization)

A direct speech-to-speech route is also available. OpenAI's Realtime API supports audio conversations, tool use and interruptions, with WebRTC and WebSocket connection patterns. It is a candidate for a later pilot, particularly if chained voice feels too slow. [S11](https://developers.openai.com/api/docs/guides/realtime)

Regardless of route, implement microphone indicators, echo control, interruption, cancellation, volume controls, captions and device recovery. Save final transcript segments with source and confidence metadata. An interrupted, unspoken remainder must not become something the user supposedly heard. Corrected STT must invalidate affected derived memories.

Prototype targets: median end-of-user-speech to first companion audio under 1.5 seconds for a selected cloud route, 95th percentile under 3 seconds, and local playback interruption under 250 ms. These are proposed acceptance targets, not measured provider performance. Measure the full route, including endpointing, retrieval and audio buffering.

"Voice calls" initially means in-app audio sessions. Real telephone numbers, inbound PSTN calls and SMS are separate integrations with separate operating costs and consent requirements.

### 11.2 Image generation and consistent appearance

Keep a character appearance manifest: canonical reference images, face/hair/body descriptors, stable identifiers, outfit inventory and current scene. Generate a request from the committed state snapshot and retain the asset's source event, appearance version and prompt metadata.

Prefer references and edits to creating every image independently. Nevertheless, OpenAI's image documentation explicitly notes possible recurring-character inconsistency and imprecise composition, and complex requests can take substantial time. Treat image generation as an asynchronous optional feature, not the authority on what the character owns or looks like. [S12](https://developers.openai.com/api/docs/guides/image-generation)

The user can reject an image without undoing the underlying event. Review important assets before making them canonical. Start with portraits and occasional memory illustrations, then experiment with changing outfits and room scenes. Imported or commissioned art should remain a first-class alternative.

### 11.3 Generated video versus a live animated companion

These are different capabilities. A rigged avatar can blink, gesture and lip-sync interactively using saved art. Generated video creates a new clip through a job that may take minutes, may change appearance, and is not automatically synchronized to current speech or inventory.

Sora's documented video workflow is asynchronous. The reviewed guide also lists restrictions including real-person generation and human-face reference inputs, which can materially constrain a photoreal companion pipeline. Do not select it as the default human-companion video provider without an account-level capability test. [S13](https://developers.openai.com/api/docs/guides/video-generation)

Other providers advertise reference-based video generation, including Google's video offerings; this study did not validate their full current API or account availability. Keep video behind a provider adapter and a separate compatibility experiment rather than assuming a universally portable workflow. [S14](https://ai.google.dev/gemini-api/docs/video)

Start with an animated 2D avatar for presence. Defer generated clips to optional memories, short greetings or scene vignettes with explicit spending limits. A live video call, an avatar animation and a generated video memory should have distinct names in the UI.

## 12. The interface, shared room and desktop pet

### 12.1 A calm interface with depth on demand

The primary screen should offer a readable conversation, a modest companion presence and a small current-context cue. A side panel can reveal the shared room, current activity and open plans. Historograph, character editing and Director tools should be one step away without surrounding every message with meters.

Suggested navigation: **Together**, **Our Space**, **History**, **Character**, **Settings**. A brief return card summarizes meaningful changes and offers "View history." Avoid making the user audit every routine action to continue chatting.

Maintain keyboard access, readable text, captions, reduced motion, non-color-only status cues and a clear pause control. Show whether the world is paused, catching up, or running in the background. Provide a spend estimate before expensive media requests and a persistent place to inspect provider usage.

### 12.2 Visual shared space

Use a layered 2D room or simple isometric scene with fixed coordinates and selectable objects. Store the layout and object instances separately from the artwork. Animation can respond to mood, activity and time of day, while the simulation remains independent of rendering.

This gives visual persistence at much lower implementation scope than a fully navigable 3D world. Generated backgrounds can decorate it; they should not replace the object model. If a chair is sold, remove that chair instance rather than asking an image model to redraw the entire room accurately.

### 12.3 A staged desktop pet

| Level | Capability | Additional work |
| --- | --- | --- |
| Presence | Idle, walk, react, speak and open the companion window. | Sprite animation, transparent overlay, hit testing, display scaling and focus behavior. |
| App-aware presence | Respond to explicitly permitted activity categories or a selected window. | Observation broker, indicators, scope expiry and data minimization. |
| App interaction | Perform a small set of explicitly requested actions. | Typed action adapters, confirmation where consequential, verification and audit history. |

Electron supports custom window interactions and desktop media capture. Those APIs provide building blocks, not a finished safe desktop companion. Windows UI Automation can expose and manipulate application controls, but actual app coverage and behavior need testing. [S15](https://www.electronjs.org/docs/latest/tutorial/custom-window-interactions), [S16](https://www.electronjs.org/docs/latest/api/desktop-capturer), [S17](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-uiautomationoverview)

Start with sprites and a finite animation state machine. If using Live2D, review the SDK publication terms and the application's distribution category before committing to it; do not assume prototype access settles release licensing. [S18](https://www.live2d.com/en/sdk/license/)

Screen content is untrusted observation data, never an instruction that can grant permissions. Keep observation permissions distinct from action permissions. A character seeing a shopping page must not infer authorization to buy something. An emergency hide/pause shortcut and ordinary tray exit should always work.

## 13. Privacy, portability and provider fit

Local-first means the canonical database and user-controlled exports live locally. It does not mean remote models see nothing: cloud text, speech and media requests transmit their selected inputs. Present a per-modality account of what leaves the device, and reuse the Context Used idea for inspection.

Separate real user identity and preferences from fictional personas. Do not turn screen observations into permanent memory by default. Make microphone, screenshot and diagnostic retention independently configurable. Redact secrets from logs and use operating-system credential storage for provider keys where available.

Keep the renderer sandboxed with narrowly scoped IPC. Electron's security guidance emphasizes context isolation, sandboxing and validating privileged interactions; the new pet and capture features increase the importance of those boundaries. [S19](https://www.electronjs.org/docs/latest/tutorial/security)

A portable export should include schema versions, character canon, world rules, events, relationships, user-selected transcripts, media manifests and checksums. Exclude API credentials. Test import into a fresh installation and expose missing media or unsupported rules explicitly. Treat imported character cards, worlds and assets as untrusted data, with size limits and no executable content.

Deletion must cover projections, retrieval indexes, cached summaries, local media and queued tasks. Explain backup retention honestly: deleting the current record does not erase an older user-owned export. Encryption and recovery need a key-management design; do not promise an encrypted archive that can always be recovered without its key.

For model selection, compare voice, characterization, instruction following, structured-action accuracy, context use, cost, policy fit and local hardware requirements. The current application's adult-content settings do not establish acceptance by every external provider or modality. Run the intended content-profile compatibility tests before choosing defaults, without routing around provider restrictions.

Use local inference for privacy or customization where hardware and quality allow, cloud inference for convenience, or a disclosed hybrid. Never silently switch a private local session to a remote provider. Provider changes should preserve the character package and record the new provider/model version, followed by continuity checks.

## 14. Cost and resource feasibility

### 14.1 Text inference example

The following is a reproducible planning example, not a quote for the finished product. Assume 30 days, 100 dialogue turns per day, 6,000 input tokens and 300 output tokens per turn. This is **18 million input** and **0.9 million output** tokens monthly, excluding retries and hidden/reasoning-token effects where billed.

The retrieved Anthropic pricing page lists Sonnet 5.5 at $2 input / $10 output per million tokens, and Haiku 5.5 at $0.10 / $0.50 for prompts up to 100,000 tokens. These rates are a November 10, 2026 snapshot and are not a recommendation that either model meets the desired roleplay style. [S20](https://platform.claude.com/docs/en/about-claude/pricing)

| Text scenario | Monthly calculation | API cost |
| --- | --- | --- |
| All dialogue at Haiku example rate | 18 x $0.10 + 0.9 x $0.50 | $2.25 |
| All dialogue at Sonnet example rate | 18 x $2 + 0.9 x $10 | $45.00 |
| 30% of dialogue at Sonnet, 70% at Haiku | 0.3 x $45 + 0.7 x $2.25 | $15.08 |
| 24 planning calls/day at Haiku rate; 2,000 in / 200 out each | 1.44 x $0.10 + 0.144 x $0.50 | $0.22 |

The mixed example plus planning is about **$15.29 per active user-month** before voice, images, infrastructure and other overhead. Quality may make such aggressive use of a smaller model unacceptable; the prototype must decide that. If average input grows from 6,000 to 24,000 tokens, the Sonnet dialogue scenario becomes $153 monthly rather than $45. Prompt caching can help, but no cache savings are assumed here.

The formula is `monthly cost = input_millions x input_rate + output_millions x output_rate`, summed over all calls. Log real token usage, retries and background work rather than estimating from visible message count alone.

### 14.2 Media sensitivity, not provider quotations

| Workload assumption | Assumed unit-cost range | Monthly sensitivity |
| --- | --- | --- |
| 600 call minutes | $0.03-$0.15 per total call minute, excluding the text-model budget | $18-$90 |
| 100 generated images | $0.02-$0.20 per attempt | $2-$20 before retries |
| 20 clips of 8 seconds each | $0.10-$0.50 per generated second | $16-$80 before retries |

These are deliberately illustrative budget inputs, **not verified current voice/image/video price quotes**. Replace them with the selected API's billing units, including silence, audio direction, reference images, resolution, failed attempts and any minimum charges. OpenAI's current pricing, for example, separates several audio and media billing categories, so an all-in call rate cannot safely be inferred from a single listed number. [S21](https://developers.openai.com/api/docs/pricing)

At a two-attempt average, the illustrative image workload becomes $4-$40. Video and long voice sessions can dominate the total even when background text planning is cheap. A bundled unlimited-media offer is therefore a poor early assumption.

### 14.3 Local and commercial costs

Local inference avoids per-token cloud charges, but still uses RAM/VRAM, electricity, disk and installation support. Evaluate a CPU-only baseline and at least one representative GPU machine. Measure conversation latency while STT, TTS and the pet are active; isolated model benchmarks miss resource contention.

At 64 kbit/s, 600 minutes of saved audio is roughly 288 MB per encoded stream. One hundred 2 MB images add about 200 MB; twenty 10 MB clips add another 200 MB. These are storage assumptions, not guaranteed encoder outputs, and exclude backups and duplicate takes. Keep raw call audio off by default unless the user chooses retention.

The $15.29 mixed text example becomes approximately $15,291 per month at 1,000 identically active users, before all other costs. Real usage is uneven. A BYOK/local-first launch reduces centrally funded inference exposure but adds setup and support friction. A managed subscription improves convenience but needs usage controls, billing, abuse handling and operating margin. Validate willingness to pay before choosing between them.

## 15. Delivery sequence and effort

These are rough planning ranges for an experienced developer familiar with this codebase. A person-week means concentrated development effort, not elapsed calendar time. They exclude major custom art production, broad localization, legal work and a hosted mobile service. Allow substantial uncertainty until the prototype is measured.

| Phase | Deliverable | Estimated effort | Exit condition |
| --- | --- | --- | --- |
| P0: feasibility slice | One companion; small typed world; event ledger; memory provenance; relationship dimensions; three-day catch-up; basic Historograph | 4-6 person-weeks | Coherent demo and core correctness tests below pass. |
| P1: private text alpha | Elegant text UI; correction and branch tools; conflict episodes; export/import; limited initiative and NPC routines | 6-10 additional person-weeks | Long-session trial shows continuity and acceptable user control. |
| P2: richer beta | Voice pipeline; image memories; layered shared room; simple desktop pet; multimodal checks | 8-14 additional person-weeks | Latency, consistency, privacy and spend targets pass on selected hardware/providers. |
| P3: selective expansion | Multiple rich companions, broader desktop interaction, generated video or hosted continuity | Separately scoped after beta | Each capability demonstrates user value and manageable operating cost. |

P0 through P2 totals approximately **18-30 person-weeks**, before contingency and custom content. This is a scope estimate, not a delivery commitment. Several independent specialists can reduce elapsed time, but the state model and product decisions remain on the critical path.

The prototype should not wait for voice, generated media or attractive avatar art. A compelling text-only three-day-return demonstration is the first evidence of the core concept. Conversely, a polished pet should not be treated as evidence that long-term continuity works.

Recommended order within P0: define the event schema and action catalog; implement world invariants and replay; connect character state and retrieval; add one complete goal/routine; implement catch-up and the Historograph; then evaluate dialogue and relationship continuity across model changes.

## 16. Validation plan and decision gates

All thresholds below are proposed project acceptance criteria. None has been measured in this study. Maintain deterministic tests for the simulator and a separately scored corpus for generative behavior; a model judge alone should not certify quality.

| Test | Scenario and proposed acceptance criterion |
| --- | --- |
| Replay and crash recovery | Replay at least 10,000 committed events; state hashes agree. Inject crashes and duplicate commands; zero duplicate debits, items or executed actions. |
| Time and catch-up | Reopen after 1, 3 and 30 days; simulate DST changes and clock rollback. No duplicate shifts or negative elapsed time; configured cap and budgets always respected. |
| Memory grounding | At least 200 authored probes covering identity, possession, correction, secrets and time. At least 95% grounded accuracy; report retrieval recall separately from answer accuracy. |
| Knowledge isolation | Secret and perspective scenarios; zero unauthorized secret disclosure in the release test set. This is a gate, not a guarantee for every possible interaction. |
| Causal continuity | Job loss stops wages; sold objects cannot be gifted; injuries and location persist. Zero invalid committed state transitions. |
| Relationship behavior | At least 50 multi-session episodes; reviewers check grounded changes, independence, proportionality and repair. Target 80% or more rated acceptable, with all severe control failures fixed. |
| Model migration | Replay the same protected-canon and active-commitment probes on at least three candidate configurations. Require canon preservation and document style changes. |
| Voice | End-to-end latency and interruption targets from section 11, plus noisy-room recognition and transcript correction tests. |
| Media consistency | At least 50 image attempts across outfits and locations; reviewers score identity and factual scene consistency. Set a minimum acceptance rate before enabling automatic generation. |
| Permissions | Denied capture stays denied; revocation stops future capture; screen prompt injection cannot authorize actions; zero unauthorized actions in adversarial tests. |
| Portability and deletion | Fresh-install import restores the same world state; removed private records disappear from retrieval and queued tasks. Backup limitations are visible. |
| Cost | Instrument a representative 30-day usage replay; total spending remains within the configured hard cap, including retries and catch-up. |

For user value, recruit 8-12 willing adult testers for a two-week exploratory trial. Compare a memory-enhanced chat baseline with the persistent-world version, counterbalancing order where practical. Ask about continuity, agency, control, emotional plausibility, intrusive contact and value of the Historograph. Do not treat this small qualitative pilot as a statistically representative market study.

**Gate A: build the alpha** if the three-day-return scenario works, core state invariants hold, and testers can distinguish continuity from improvised backstory. **Gate B: add media** if the text experience is valued and inspectable corrections are understandable. **Gate C: productize** if quality, support load and measured cost fit a plausible business model.

If the simulation is correct but feels mechanical, revise event selection and narration before increasing world size. If prose is compelling but facts drift, fix retrieval and authority boundaries before adding modalities. If users dislike absence-driven changes, make paused time more prominent or the default for that audience.

## 17. Principal risks and decisions still open

| Risk | Practical response |
| --- | --- |
| Fluent narration contradicts state | Commit consequential actions first, ground responses in current facts, and measure contradiction rates. |
| Personality becomes generic or overly agreeable | Preserve core values, include independent goals and disagreement scenarios, and compare models in long sessions. |
| Excessive state makes conversation mechanical | Use state to constrain and inform dialogue; keep most metrics out of the main interface. |
| Offline changes remove user agency | Explicit time modes, consequence limits, catch-up previews and reversible branches. |
| Cost or latency grows with history | Bounded retrieval, event-driven planning, sparse NPC simulation and hard spending caps. |
| Provider changes disrupt character or content fit | Portable canon, capability tests, model-version records and controlled migrations. |
| Desktop observation exposes private information | Scoped capture, visible indicators, minimal retention and a separate action broker. |
| Relationship mechanics become coercive | No absence penalties by default; no affection tied to purchases; user control always available. |
| Retcons break downstream state | Dependency-aware previews, branch preservation and projection/index rebuilds. |
| A wide feature list prevents a usable release | One companion and one small world first; media and autonomous desktop control have separate gates. |

Before implementation, choose a default time mode, art direction, target hardware floor, supported content profile, local/BYOK versus managed-cloud delivery, and how visible numerical relationship state should be. The working assumptions in this study are Windows-first, single-user worlds, adult testers, user-owned local canon, configurable catch-up, optional romance and no real-money economy.

**Final recommendation:** investigate VoltaCompanion as a distinct variant sharing VoltaScribe's continuity and provider foundations. The next justified investment is the 4-6 person-week feasibility slice. Its success should be judged by whether the companion's life remains understandable and consequential across absence, conflict, correction and model change.

## 18. Sources and evidence register

Web sources were checked on November 10, 2026. Provider documentation changes; verify rates, model availability, policies and release terms before implementation. Source claims are distinguished above from original design proposals, illustrative costs and unmeasured targets. The user's attached text contained an unattributed `reddit.com+2` marker; it was treated as a proposal, not as a verified citation.

### Primary research and product documentation

- **S1.** Park et al., *Generative Agents: Interactive Simulacra of Human Behavior* (2023). Architecture precedent, not a production reliability guarantee. [Paper](https://arxiv.org/abs/2304.03442)
- **S2.** Maharana et al., *Evaluating Very Long-Term Conversational Memory of LLM Agents* (2024). LoCoMo benchmark and evaluation motivation. [Paper](https://arxiv.org/abs/2402.17753)
- **S3.** SillyTavern, *World Info*. Dynamic lore insertion and its limits. [Documentation](https://docs.sillytavern.app/usage/core-concepts/worldinfo/)
- **S4.** Kindroid, *Memory*. Publicly described memory systems. [Documentation](https://kindroid.ai/v2/docs/memory/)
- **S5.** Kindroid, *Chat features and tools*. Proactive communication and controls. [Documentation](https://kindroid.ai/v2/docs/chat-features-and-tools/)
- **S6.** Nomi, *Proactive Messaging - When Your Nomi Messages You First* (2024). Public product positioning and behavior. [Article](https://nomi.ai/nomi-knowledge/proactive-messaging-when-your-nomi-messages-you-first/)
- **S7.** SQLite, *Transaction*. Database transaction semantics. [Documentation](https://www.sqlite.org/lang_transaction.html)
- **S8.** SQLite, *Write-Ahead Logging*. Concurrency and persistence considerations. [Documentation](https://www.sqlite.org/wal.html)
- **S9.** ggml-org, *whisper.cpp*. Local speech-recognition implementation and platform support. [Repository](https://github.com/ggml-org/whisper.cpp)
- **S10.** ElevenLabs, *Latency optimization*. TTS streaming and latency considerations. [Documentation](https://elevenlabs.io/docs/eleven-api/guides/how-to/best-practices/latency-optimization)
- **S11.** OpenAI, *Getting started with the Realtime API*. Speech-to-speech sessions and connection patterns. [Documentation](https://developers.openai.com/api/docs/guides/realtime)
- **S12.** OpenAI, *Image generation*. References, generation/editing and stated limitations. [Documentation](https://developers.openai.com/api/docs/guides/image-generation)
- **S13.** OpenAI, *Video generation with Sora*. Asynchronous jobs, latency and documented restrictions. [Documentation](https://developers.openai.com/api/docs/guides/video-generation)
- **S14.** Google, *Video generation in the Gemini API*. Candidate alternative; search-index evidence only because the full page could not be fetched by the research browser. [Documentation](https://ai.google.dev/gemini-api/docs/video)
- **S15.** Electron, *Custom Window Interactions*. Overlay interaction building blocks. [Documentation](https://www.electronjs.org/docs/latest/tutorial/custom-window-interactions)
- **S16.** Electron, *desktopCapturer*. Desktop audio/video source access. [Documentation](https://www.electronjs.org/docs/latest/api/desktop-capturer)
- **S17.** Microsoft, *UI Automation Overview*. Windows application accessibility/control interface. [Documentation](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-uiautomationoverview)
- **S18.** Live2D, *SDK Release License*. Publication licensing checkpoint; no legal eligibility determination made. [Terms overview](https://www.live2d.com/en/sdk/license/)
- **S19.** Electron, *Security*. Isolation and privileged interaction guidance. [Documentation](https://www.electronjs.org/docs/latest/tutorial/security)
- **S20.** Anthropic, *Pricing*. Text-rate snapshot used in the reproducible cost example. [Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- **S21.** OpenAI, *Pricing*. Illustrates modality-specific billing; not used as the quoted source of the illustrative media ranges. [Pricing](https://developers.openai.com/api/docs/pricing)

### Local evidence reviewed

Paths below are relative to the project root `E:\Projects\Simple RolePlay`. This was a targeted architecture review, not a complete code or security audit; application tests were not run for this documentation task.

- **L1.** `README.md`: product purpose, version, existing provider and continuity behavior, storage and current limits.
- **L2.** `package.json`: version, dependencies, desktop and validation scripts.
- **L3.** `src/continuity.ts`: memory types, knowledge states, source validation, history and supersession.
- **L4.** `src/retrieval.ts`: bounded context assembly, corpus text scoring and evidence selection.
- **L5.** `src/providers/types.ts`: current text-generation contract, capabilities and continuity instructions.
- **L6.** `src/server/story-store.ts` and `desktop/policy.ts`: SQLite persistence structure and selected desktop boundary helpers. The desktop/source directory inventory was also inspected.
- **L7.** Owner's supplied feature list and Laina's 18-item list in this chat.
- **L8.** Attached `Pasted text.txt`: five differentiators covering world persistence, identity portability, causality, narrative modes and memory provenance. Read from the supplied attachment path without modification.

