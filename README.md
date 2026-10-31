# Simple RolePlay

A personal cooperative storytelling editor with local story storage, a continuity database, and replaceable AI connections.

**Desktop first:** Windows/Electron is the primary delivery target. The desktop app packages the existing editor, SQLite storage and AI connections together. Ordinary writing needs no terminal, separately installed Node.js or browser tab. Public web hosting is deferred. See the [desktop checkpoint](docs/milestones/DESKTOP.md) for packaging, storage and verification details.

**Help / 0.4.5:** The native **Help** menu opens **About Simple RolePlay** and **Submit Bug Report…**. About shows the running version, build information, offline privacy and terms, and HyperDoughnut Labs contact details. Reports submit inside the app through Web3Forms to `hyperdoughnutlabs@protonmail.com`. The application diagnostic report covers runtime/storage/connection state, editor size, display settings and bounded error codes. Diagnostics and provider/model sharing are separate opt-ins with an exact preview; no manuscript, account secrets or raw logs are automatically attached. Drafts remain in memory during the app session, including after failure. Screenshot attachments are excluded from this free implementation. See [Help and reporting](docs/HELP_AND_REPORTING.md) for service configuration, privacy audit and validation.

New Story opens directly into an elegant writing surface. Start with prose and let the AI continue; configuring a plot, characters or world is optional and can happen later. Visual quality and a low barrier to writing are first-version requirements.

The first version is defined in [PROJECT_PLAN.md](PROJECT_PLAN.md). This is a writing tool, not an RPG or game. Milestone 1 is committed at `2e933009b36ec690be762e23fa2272cdf3fd4efa`. Milestone 2's local story storage and everyday writing tools are owner-accepted as complete; its implementation and desktop conversion are committed at `915c0377adbd450af325ecb8933d74da799a7d05`. See the [Milestone 2 checkpoint](docs/milestones/MILESTONE_2.md) for verification and limits.

The [visual design brief](docs/design/VISUAL_DESIGN.md) records the writing-studio direction: literary typography, Midnight and Paper themes, collapsible panels, Focus Mode, and a discreet AI presence within the manuscript. Supplied design references are preserved beside the brief.

Everyday writing tools, optional typewriter scrolling, passage notes and invisible authorship support the manuscript. Authorship never restricts editing. AI rewrite assistance is explicitly invoked; persistent unsolicited improvement suggestions are excluded.

Connections include ChatGPT plan sign-in where supported, LM Studio, saved OpenAI-compatible APIs, and Anthropic's native Messages API. Manuscripts and continuity remain independent of the chosen provider; remote connections receive the context used for generation.

**M4 continuity / 0.4.0:** Continuation and selected/paragraph revisions now retrieve relevant original passages across the manuscript, alongside recent prose, applicable reference sheets and story memory. Retrieval works even with Discovery off. Focused queries, relation vocabulary and related introduction/latest-state passages improve indirect callbacks and object custody. Long verbatim replay during continuation stops with partial prose retained and received output available in AI History. A bounded request does not shorten the saved manuscript. **AI History → a request → Context Used** shows the saved evidence, instructions, budget and omitted records, with links to correct current records.

In **Settings → Story Discovery**, bind an analysis model with **Use Selected Writing Model**, then enable **Automatically detect in this open story** or choose **Scan New / Changed Text**. Analysis waits for 12 seconds of quiet writing and yields to generation; switching/reopening stories pauses it. It proposes characters, locations, lore and plot threads in the existing reference sheets/X-Ray, plus source-linked facts, events, knowledge, secrets and excerpt summaries in **Review Story Memory**. Suggestions remain provisional. Invalid or untraceable entries are discarded; completed responses with rejected entries are recorded without switching Automatic off. Each unchanged excerpt is attempted once; **Retry Skipped Excerpts** optionally retries failed excerpts or those with rejected entries. Unreadable/incomplete responses retry once, then the failed excerpt is saved with diagnostics and the queue continues. Checked/failed/pending coverage is shown; Retry Skipped Excerpts includes failed responses. Connection or configuration failures still pause detection. **Saved Suggestions** links directly to pending reference or memory records; **Why items were discarded** explains the latest partial response. Review is optional, not a gate for restarting detection. Changing the writing model does not silently change the bound analysis model.

**Characters, places & notes → Story Memory** opens the full continuity workspace directly from the Story Reference header. Closing it returns to the same reference view. **Character sheet → Knowledge & Secrets** opens shared, editable memory for that character. Keep **who knows/believes/suspects**, **Available to AI / Author only**, and **disclosure guidance** separate. Permitted secrets known by the active AI character receive retrieval priority; budget omissions remain visible. Author-only excludes the record, not the same information independently written in prose or directions, and cannot retract past requests. No model can be guaranteed to obey every disclosure instruction.

**Settings → Story Discovery → Writing Context** controls capacity, output/reasoning reserve and local semantic expansion for the selected connection/model. Catalog capacity is used where supplied; otherwise the fallback is explicitly unverified and editable. LM Studio and native Anthropic can count the prepared input using the selected model/provider tokenizer. Verified requests retain a 5% plus 256-token safety margin; unavailable counting rebuilds the conservative UTF-8 byte request. Context Used records the counting method. LM Studio output is capped at the configured reserve. Local semantic expansion uses vocabulary relationships learned from this manuscript with a text-only fallback; it is not a pretrained embedding model. See [M4 implementation and limits](docs/milestones/MILESTONE_4.md).

## Development workflow

The [Large Manuscript Continuity testing methodology and results](docs/testing/LARGE_MANUSCRIPT_CONTINUITY_TESTS.md) records numbered test runs, exact recovered settings, evidence, proposed fixes, and a persistent issue register. Test #1 is suspended at 40,297 words; subsequent tests will compare against that baseline before claiming beyond-80k continuity.

Work proceeds through the checkpoints in the project plan. The owner normally reviews changes and handles commits and pushes through GitHub Desktop. On October 29 the owner authorized the agent to commit and push the current Milestone 2 progress and desktop conversion. The checkpoint includes source, build configuration, tests and documentation; installers and personal runtime data remain outside Git.

Keep credentials, runtime story databases, backups, and personal manuscripts out of this source repository. The desktop app uses `%APPDATA%\Simple RolePlay`; desktop development uses `%APPDATA%\Simple RolePlay Development`. The optional browser development server uses ignored `.local` storage. These stores are separate. The owner chose a fresh desktop start; earlier test stories and credentials are not migrated.

## Run the desktop app

Run `release/Simple-RolePlay-Setup-0.4.4.exe` to install for your Windows account, then open **Simple RolePlay** from the desktop or Start menu. The installer bundles the required runtime. This is an unsigned development build; code signing and automatic updates are not configured yet.

For a local unpacked test, run `release/win-unpacked/Simple RolePlay.exe`. Keep the whole `win-unpacked` folder together. Unpacked and installed builds share the same desktop data directory.

## Develop and build

Requires Node.js 24 or later. From this folder:

```powershell
npm.cmd ci
node node_modules/electron/install.js
npm.cmd run dev
```

The explicit Electron install step ensures its runtime is available even when npm blocks dependency install scripts. This opens an Electron development window with editor hot reload configured. Restart the command after changing desktop or backend code. `npm.cmd run desktop:dist` builds the Windows x64 installer; `npm.cmd run desktop:pack` builds an unpacked desktop folder. `npm.cmd run dev:web` retains the browser workflow at `http://127.0.0.1:5173`. All use the same editor and provider code.

New Story opens directly into prose. The default connection is LM Studio at `http://127.0.0.1:1234/v1`; enable its local server, open Settings → AI connection, find available models and choose a text model. Continue or Ctrl+Enter requests the next contribution. Escape or Stop writing ends the active request. The writer may edit elsewhere while text arrives; editing the active AI contribution cancels it first.

LM Studio uses its native `/api/v1` API internally (verified with LM Studio 0.4.20). Models that advertise reasoning support show a **Thinking** setting. It defaults to **Off · write directly** when supported; selecting On or Model default is optional. This changes only the SRP request, not LM Studio’s global settings. Loading, reading and thinking activity are visible without inserting reasoning text into the manuscript. Active streams can continue past two minutes; two minutes without activity or ten minutes total stops the request and retains partial prose.

**Stories save locally as you write.** The footer confirms **Saved on this device** after SQLite acknowledges the save. Reopening returns to the last story; **Stories** opens the library and recovery history. New Story saves the outgoing story before opening an untitled manuscript. Saving normally waits 700 ms after editing, with a two-second maximum debounce during continuous editing. Ctrl+S retries/flushes immediately. Normal desktop close stops generation and flushes pending writing; failed saves or unfinished reference edits keep the window open. An unexpected shutdown can still lose changes marked unsaved. Desktop exports and imports use Windows file dialogs.

**Stories** is the library entry in the top toolbar. Select a story to see its clearly labeled history directly beneath that row; **Open** enters the manuscript. Every row has a **⋯** menu for **Copy to New**, **Export** and **Delete**, plus a subdued delete ×. Delete confirms the story name and moves it to **Recently deleted**, where it can be restored with notes and history intact. Deleting the open story clears the editor; an older tab cannot silently recreate it. Copy to New keeps prose, settings, notes and paragraph alternatives in a separate story with fresh saved history.

**Stories → ⋯ → Export** exports that row's structured manuscript, paragraph alternatives, references, settings and retained snapshots as `.srp.json`. Import selects a separate copy for inspection without changing the open manuscript. **Current open draft** contains copy/export recovery actions for unsaved writing. **Manuscript → Download manuscript** exports prose only as plain text. Keep backups outside the project folder. The latest 100 database snapshots are retained per story; recovery creates a new version. Backups include the newest history that fits the 128 MB import limit and report any omitted older snapshots. Normal save requests are limited to 32 MB. If storage is unavailable, the open-draft export can still download the draft without older database snapshots.

Writing remains usable without AI. From 0.3.1 onward, a long manuscript no longer blocks continuation or revisions: continuation sends up to the latest 16,000 manuscript characters, while revisions include the exact target and its nearest preceding/following prose within a shared 16,000-character source budget. A single revision target is limited to 16,000 characters; select a smaller passage if needed. Omitted context is disclosed during activity, in AI History request settings, and to the model. The full saved manuscript is unchanged. This is a bounded fallback, not full long-story memory or a model's token-window size; model-aware retrieval is still forthcoming. Notes, character assignments and enabled Writing Directions continue to accompany requests.

Midnight and Paper, Focus Mode, optional story notes, basic formatting, browser spellcheck, word counts and text spacing controls are available. Automatic handoff is the default: after writing, Enter creates a normal paragraph; pressing Enter again on the empty final paragraph yields one AI turn. Enter elsewhere and Shift+Enter remain writing actions. Typing pauses never trigger generation, and AI output never triggers another AI turn.

Switch to Manual for ordinary Enter behavior everywhere and use Continue / Ctrl+Enter to hand off explicitly. Pause auto disables future handoffs while current writing continues. Stop writing ends the current contribution, keeps partial prose and pauses automatic handoffs; Resume auto re-enables them without starting a request. Continue remains available while auto is paused and does not silently resume it. These controls are part of the initial prototype and will be refined through use.

Settings → Collaboration → **Write together** controls who the AI may write, independently of Automatic/Manual handoff. **Roleplay** is the default for every new story. Optional **I write** and **AI writes** fields accept names or descriptions, such as “the woman at the bar” and “the bartender.” Empty assignments never block writing: the AI is instructed to infer cautiously, use NPCs/environment when ownership is unclear, and leave the human character's response open. Both writers may introduce supporting NPCs.

**Co-writing** allows the AI to write the whole cast. Ownership fields are disabled but retained for switching back to Roleplay. Changes apply to the next contribution; they do not alter a request already running. New Story resets collaboration to Roleplay and clears ownership. These are model instructions, not a guaranteed output filter; compliance depends on the model. Collaboration settings save with the story and its structured backup; plain-text downloads contain prose only.

**Settings → AI Writing** controls response length, initiative, pacing and creative freedom independently. Start with **Follow my lead** to keep the AI on the current interaction. **Next contribution** supplies a one-turn instruction; Story Notes supply background and future plans. Voice and content boundaries expand below the main controls. Settings apply to the next request. A completed reply consumes its one-turn instruction; interruption or an output limit keeps it, and newer edits are never cleared by an older reply.

Choice defaults are remembered in this browser. Written style, boundaries and direction save with the story, clear with New Story and are included in structured backups. These preferences guide the model rather than guarantee its behavior.

Under **Voice & content boundaries**, Romance & intimacy includes **18+ / NSFW allowed**, and Violence includes **No app limit · 18+**. Selecting these removes the app's non-graphic instructions for that category. The selected model's own rules, character ownership and any written boundaries still apply. Permission does not request escalation. These choices work with every connection and are remembered like the other defaults; existing preferences are preserved.

## Check the implementation

**Milestone 3 / 0.2.4:** Highlight prose and choose **AI edit** (or **Ctrl+Shift+E**) to prepare a selected-text alternative. Accept/Discard leaves the decision with you. The panel stays open while you write elsewhere; overlapping changes prevent stale replacements. Selected-text history retains previous versions and restores only unchanged ranges. Unchanged text and formatting outside the selection are preserved.

**Pin Note** is available on the highlight toolbar and in Selected Text. Write a private note beside the original quote; a local suggestion fills its editable title from the opening words. Story Notes shows the five most recently saved notes with short previews and timestamps. Click one to review/edit it in **Pinned Notes**, or choose **View All**. Notes save with the story and its backups. Exact selection links follow unrelated edits; changed/deleted source text is flagged and the original quote remains available. These personal notes are not sent to the AI.

**X-Ray** highlights known names and aliases locally: dotted suggestions, gold ambiguous names, and solid confirmed occurrence links. Click a highlight to inspect its record, correct/link/ignore that occurrence, open the sheet or find mentions. **Link reference** on a selection / **Ctrl+Shift+X** also links unfamiliar wording or creates a character, location, lore or plot sheet. Sheets and aliases use the existing Story reference database. Changed links are shown as unresolved. Focus hides these decorations; plain-text export contains no highlights. M4 adds optional automatic discovery and relevant reference retrieval for AI context.

**Margin controls → Writing directions…** opens a new direction linked to that paragraph, even when the writing cursor is elsewhere. **Formatting → Writing directions** and the text-selection toolbar also provide access. Activate it explicitly in **Story reference → Writing directions**, with linked-passage or whole-story scope. Directions guide future AI requests without rewriting the paragraph. Passage scope applies while its source quote remains present (and, for revisions, only when editing that passage). Private annotations remain private. **AI history** retains request settings, provider/model, source editor revision, completion/interruption/failure and output; paragraph menus link to the relevant request. Mixed human/AI paragraph merges use both origin colors. These records, instructions, links and selected-text alternatives save locally and travel in structured backups.

**Formatting** includes headings, find/replace and passage annotations alongside the usual rich-text controls. Ctrl+F opens full-manuscript literal search; matches can be navigated and replaced individually or together. Replace operations are undoable. Undo's keystroke stack lasts for the open session; paragraph alternatives and story snapshots survive reopening.

**Manuscript → Organize manuscript** inserts named scene breaks or chapter headings after the current paragraph and adds bookmarks. Navigation follows those sections; counts show document, active section and selected words. **Story notes → Characters, places & notes** opens a separate reference window with editable characters, locations, plot threads, pinned notes, bookmarks and annotations. Sources link to stable passage IDs and retain a quote if the original is changed or removed. Relevant character, location, lore and plot sheets can enter AI context. Personal pinned notes, bookmarks and annotations stay private; **Keep in mind** supplies explicit background.

**Settings → Appearance** adds a typeface choice, paragraph spacing and optional typewriter scrolling. Appearance saves per story. Ctrl+O opens Stories, Ctrl+S saves, Ctrl+Shift+F toggles Focus Mode. Browser spellcheck stays enabled and autocorrect is disabled; spelling suggestions depend on the browser's dictionary.

**Story reference** has separate tabs for Characters, Locations, Plot threads, Pinned notes, Bookmarks and Annotations. Each category has search across names, notes and source quotes, an alphabetical index, A–Z/Z–A sorting and a browse/edit layout. New entries inherit the active category. Tab counts and selection highlighting identify the current view; arrow keys navigate category tabs. Unsaved reference edits are protected when changing entries, tabs or closing the window.

Paragraphs have **gold human-origin** and **blue AI-origin** margin markers. Hover over a marker or tab to its button for **Redo, Expand, Correct grammar, Polish wording, or Custom instruction**. You can also place the cursor in a paragraph and use **Paragraph actions** below the editor. A completed action updates only that paragraph, marks it Revised and keeps its previous version. **Restore previous version** and the expandable **Version history** retain both directions of recovery. Human-origin text remains gold after AI assistance. Manual edits remain allowed. Stop, failure, empty/truncated output, or a changed/deleted target leaves the paragraph untouched by the pending AI action. AI revisions use plain text; earlier versions retain their original formatting. Undo/redo works for revisions too. Actions pause automatic handoff, and do not consume a next-contribution direction.

The lower control area also has an **AI Writing** shortcut. **Thinking details** appears collapsed when a provider sends displayable content, separate from the prose. Its Show/Hide control stays above the independently scrolling output. Expanded output follows new text; scrolling up pauses following until you return to the bottom. Reopening jumps to the latest text, and incoming text never reopens a collapsed pane. LM Studio exposes its model-output stream; ChatGPT displays only public summary events when supplied, never raw private reasoning. Generic compatible providers currently show thinking activity only. The viewer is capped at 16,000 characters per operation, does not follow-scroll the manuscript, and resets on the next operation. No unsupported reasoning parameters are added to requests.

The studio fits the browser viewport. Prose scrolls inside the writing frame while the title, toolbar, generation controls and word count stay visible; side panels scroll independently. On narrow windows the side panels overlay the manuscript instead of stacking below it. Short windows use compact spacing. Settings → Appearance adjusts text size, line spacing and side margins (40 px by default). Story Notes contains the notes editor, a compact character summary and an Edit story settings shortcut. Collaboration and model controls live in the Settings dialog; Formatting keeps the everyday text-editing controls close to the manuscript. Escape closes Settings and restores focus without stopping generation behind the dialog.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run benchmark
npm.cmd run probe
```

Tests use synthetic data and a temporary loopback HTTP server; no paid API is contacted. The benchmark measures headless transactions on 80,000 words, not browser rendering. `build` checks TypeScript and builds the browser experiment; the development server currently supplies its local provider bridge, so the static build alone is not a distributable application.

`probe` lists available models without generating. To test a chosen local model explicitly:

```powershell
$env:SRP_MODEL='qwen3-4b-instruct-2507'
npm.cmd run probe -- --generate
npm.cmd run probe -- --generate --stop
```

Other installed text-model identifiers can be substituted. A generation request may load that model in LM Studio. The probe sends a fixed synthetic story opening and times out after 60 seconds.

## Connect ChatGPT

1. Open **Settings → AI connection** and choose **ChatGPT** under Writing partner.
2. Select **Add an account or workspace**, then **Continue with ChatGPT**.
3. In OpenAI’s browser page, select your account/workspace and authorize Simple RolePlay to use your ChatGPT plan. Eligibility and app/plan usage limits apply.
4. Return to the studio. A connected account and **Using ChatGPT plan** confirm the grant. Available models load automatically. Choose a model once, then continue writing; this browser remembers the provider and model for that connection/account across reloads and new tabs. **Find available models** manually refreshes the catalog without clearing a still-available selection. If a saved model is unavailable, choose another explicitly.

Sign-in stays in a separate tab. If the browser blocks the popup, use **Open sign-in page**. Cancel sign-in ends the pending attempt. **Manage usage** opens ChatGPT’s usage settings. Identity-only sign-in cannot generate; use **Enable ChatGPT plan usage** to request that permission. No API key is needed for this connection, and failures never switch to API billing or another provider.

Saved connections survive server restarts. Each account/workspace registration has its own label and credentials. **Sign out** stops its current request, attempts remote session revocation and clears its local tokens while retaining its registration for later sign-in. If revocation cannot be confirmed, the UI says so. A revoked/expired session requires sign-in again; temporary service failures preserve credentials.

ChatGPT credentials live in the app data directory's `chatgpt` folder (`.local/chatgpt` for browser development). Windows encrypts them with DPAPI for the current Windows user; Unix stores them with owner-only file permissions. The development server denies browser access to `.local`. Tokens never enter browser storage, manuscript exports or application logs. Keep this directory out of backups shared with others; do not copy credentials from Codex or ChatGPT files. Story backups do not include credentials. Desktop sign-in opens the system browser and returns through the existing loopback callback.

LM Studio remains selectable without restarting. `SRP_LM_STUDIO_URL` overrides its local endpoint. The older `SRP_PROVIDER=openai-compatible`, `SRP_BASE_URL`, and `SRP_ACCESS_TOKEN` environment configuration still appears as **API · server environment** when configured. Never use a `VITE_` prefix for secrets. ChatGPT uses its own OAuth connection rather than an API key.

## Connect other API models

1. Open **Settings → AI connection → Writing partner → API connection**.
2. Choose **＋ Add a connection** and a service preset: OpenAI API, OpenRouter, DeepSeek, Anthropic, or a custom compatible API. Enter a name, the service's API base URL, and its API key. Local compatible servers can omit the key if authentication is disabled.
3. **Save connection** stores it locally and discovers its model catalog. Choose the model you want. This model choice is remembered separately for each connection; saving never starts generation.
4. If the service has no model catalog, expand **Advanced connection settings**, enter its exact **Model ID**, and save. This bypasses discovery; access is verified by the first writing request.

Saved connection details collapse behind **Edit connection**. A blank key field retains the saved key at the same endpoint; replacing the endpoint or API format requires a new key or explicit clearing. **Remove connection** deletes this app's local copy, not the key at the provider. Keys never return in status responses or enter browser storage. On Windows, API profiles use DPAPI in the app data directory's `api-connections` folder (`.local/api-connections` for browser development); the shared store uses owner-only permissions on Unix.

Compatible connections use `/models` and streamed `/chat/completions`. Anthropic uses its native paginated `/models` and streamed `/messages`, with API version `2026-10-21`. Its required output token ceiling defaults to 4,096 and is editable; this is separate from the prose-length preference. Anthropic thinking currently reports activity only. Neither adapter assumes universal sampling settings, tool support, or model access. API billing belongs to the selected service and is separate from ChatGPT plan usage. No automatic switch to another service occurs on errors.

Protocol references: [OpenRouter quickstart](https://openrouter.ai/docs/quickstart), [DeepSeek API setup](https://api-docs.deepseek.com/), [Anthropic streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [Anthropic model catalog](https://platform.claude.com/docs/en/api/models/list), and [Anthropic API versions](https://platform.claude.com/docs/en/api/versioning).

The integration follows OpenAI’s [local registration flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) and [account/session lifecycle](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions). Automated tests use synthetic accounts and signed fixture tokens. Live account-backed inference is a separate checkpoint from passing these tests.

The locally bundled Libre Baskerville and Manrope fonts retain their [license notices](docs/licenses).
