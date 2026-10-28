# Simple RolePlay

A personal cooperative storytelling editor with local story storage, a continuity database, and replaceable AI connections.

New Story opens directly into an elegant writing surface. Start with prose and let the AI continue; configuring a plot, characters or world is optional and can happen later. Visual quality and a low barrier to writing are first-version requirements.

The first version is defined in [PROJECT_PLAN.md](PROJECT_PLAN.md). This is a writing tool, not an RPG or game. Milestone 1 now has a working editor/provider experiment; it is not yet a durable writing application. See the [checkpoint and verification notes](docs/milestones/MILESTONE_1.md).

The [visual design brief](docs/design/VISUAL_DESIGN.md) records the writing-studio direction: literary typography, Midnight and Paper themes, collapsible panels, Focus Mode, and a discreet AI presence within the manuscript. Supplied design references are preserved beside the brief.

Everyday writing tools, optional typewriter scrolling, passage notes and invisible authorship support the manuscript. Authorship never restricts editing. AI rewrite assistance is explicitly invoked; persistent unsolicited improvement suggestions are excluded.

Connections include ChatGPT plan sign-in where supported, LM Studio, saved OpenAI-compatible APIs, and Anthropic's native Messages API. Manuscripts and continuity remain independent of the chosen provider; remote connections receive the context used for generation.

## Development workflow

Work proceeds through the checkpoints in the project plan. The owner reviews changes and handles commits and pushes through GitHub Desktop. Plan changes and implementation remain uncommitted until the owner chooses to commit them.

Keep credentials, runtime story databases, backups, and personal manuscripts out of this source repository. The application's user-data location will be finalized during implementation.

## Run the first prototype

Requires Node.js 24 or later. From this folder:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. New Story opens directly into prose. The default connection is LM Studio at `http://127.0.0.1:1234/v1`; enable its local server, open Settings → AI connection, find available models and choose a text model. Continue or Ctrl+Enter requests the next contribution. Escape or Stop writing ends the active request. The writer may edit elsewhere while text arrives; editing the active AI contribution cancels it first.

LM Studio uses its native `/api/v1` API internally (verified with LM Studio 0.4.20). Models that advertise reasoning support show a **Thinking** setting. It defaults to **Off · write directly** when supported; selecting On or Model default is optional. This changes only the SRP request, not LM Studio’s global settings. Loading, reading and thinking activity are visible without inserting reasoning text into the manuscript. Active streams can continue past two minutes; two minutes without activity or ten minutes total stops the request and retains partial prose.

**Writing in this prototype is not saved.** Use Manuscript → Download manuscript to keep a plain-text copy of the fiction. Notes and paragraph version history are excluded from manuscript exports and remain transient. Closing the tab or starting a new story discards the session after the browser's confirmation. SQLite, autosave, reopen and persistent revision recovery belong to Milestone 2. This prototype limits generation input to a short scene (16,000 characters); it has no long-story context retrieval yet.

Midnight and Paper, Focus Mode, optional story notes, basic formatting, browser spellcheck, word counts and text spacing controls are available. Automatic handoff is the default: after writing, Enter creates a normal paragraph; pressing Enter again on the empty final paragraph yields one AI turn. Enter elsewhere and Shift+Enter remain writing actions. Typing pauses never trigger generation, and AI output never triggers another AI turn.

Switch to Manual for ordinary Enter behavior everywhere and use Continue / Ctrl+Enter to hand off explicitly. Pause auto disables future handoffs while current writing continues. Stop writing ends the current contribution, keeps partial prose and pauses automatic handoffs; Resume auto re-enables them without starting a request. Continue remains available while auto is paused and does not silently resume it. These controls are part of the initial prototype and will be refined through use.

Settings → Collaboration → **Write together** controls who the AI may write, independently of Automatic/Manual handoff. **Roleplay** is the default for every new story. Optional **I write** and **AI writes** fields accept names or descriptions, such as “the woman at the bar” and “the bartender.” Empty assignments never block writing: the AI is instructed to infer cautiously, use NPCs/environment when ownership is unclear, and leave the human character's response open. Both writers may introduce supporting NPCs.

**Co-writing** allows the AI to write the whole cast. Ownership fields are disabled but retained for switching back to Roleplay. Changes apply to the next contribution; they do not alter a request already running. New Story resets collaboration to Roleplay and clears ownership. These are model instructions, not a guaranteed output filter; compliance depends on the model. Collaboration settings are transient like the current scene and are not included in plain-text manuscript downloads.

**Settings → AI Writing** controls response length, initiative, pacing and creative freedom independently. Start with **Follow my lead** to keep the AI on the current interaction. **Next contribution** supplies a one-turn instruction; Story Notes supply background and future plans. Voice and content boundaries expand below the main controls. Settings apply to the next request. A completed reply consumes its one-turn instruction; interruption or an output limit keeps it, and newer edits are never cleared by an older reply.

Choice defaults are remembered in this browser. Written style, boundaries and direction stay in the current story session, clear with New Story and are not included in the manuscript download. These preferences guide the model rather than guarantee its behavior.

Under **Voice & content boundaries**, Romance & intimacy includes **18+ / NSFW allowed**, and Violence includes **No app limit · 18+**. Selecting these removes the app's non-graphic instructions for that category. The selected model's own rules, character ownership and any written boundaries still apply. Permission does not request escalation. These choices work with every connection and are remembered like the other defaults; existing preferences are preserved.

## Check the implementation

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

Credentials live in the ignored `.local/chatgpt` directory. Windows encrypts them with DPAPI for the current Windows user; Unix stores them with owner-only file permissions. The development server denies browser access to `.local`. Tokens never enter browser storage, manuscript exports or application logs. Keep this directory out of backups shared with others; do not copy credentials from Codex or ChatGPT files. Story autosave is still a separate, unfinished milestone.

LM Studio remains selectable without restarting. `SRP_LM_STUDIO_URL` overrides its local endpoint. The older `SRP_PROVIDER=openai-compatible`, `SRP_BASE_URL`, and `SRP_ACCESS_TOKEN` environment configuration still appears as **API · server environment** when configured. Never use a `VITE_` prefix for secrets. ChatGPT uses its own OAuth connection rather than an API key.

## Connect other API models

1. Open **Settings → AI connection → Writing partner → API connection**.
2. Choose **＋ Add a connection** and a service preset: OpenAI API, OpenRouter, DeepSeek, Anthropic, or a custom compatible API. Enter a name, the service's API base URL, and its API key. Local compatible servers can omit the key if authentication is disabled.
3. **Save connection** stores it locally and discovers its model catalog. Choose the model you want. This model choice is remembered separately for each connection; saving never starts generation.
4. If the service has no model catalog, expand **Advanced connection settings**, enter its exact **Model ID**, and save. This bypasses discovery; access is verified by the first writing request.

Saved connection details collapse behind **Edit connection**. A blank key field retains the saved key at the same endpoint; replacing the endpoint or API format requires a new key or explicit clearing. **Remove connection** deletes this app's local copy, not the key at the provider. Keys never return in status responses or enter browser storage. On Windows, API profiles use DPAPI in ignored `.local/api-connections`; the shared store uses owner-only permissions on Unix. Story storage is still unfinished.

Compatible connections use `/models` and streamed `/chat/completions`. Anthropic uses its native paginated `/models` and streamed `/messages`, with API version `2026-10-21`. Its required output token ceiling defaults to 4,096 and is editable; this is separate from the prose-length preference. Anthropic thinking currently reports activity only. Neither adapter assumes universal sampling settings, tool support, or model access. API billing belongs to the selected service and is separate from ChatGPT plan usage. No automatic switch to another service occurs on errors.

Protocol references: [OpenRouter quickstart](https://openrouter.ai/docs/quickstart), [DeepSeek API setup](https://api-docs.deepseek.com/), [Anthropic streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [Anthropic model catalog](https://platform.claude.com/docs/en/api/models/list), and [Anthropic API versions](https://platform.claude.com/docs/en/api/versioning).

The integration follows OpenAI’s [local registration flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) and [account/session lifecycle](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions). Automated tests use synthetic accounts and signed fixture tokens. Live account-backed inference is a separate checkpoint from passing these tests.

The locally bundled Libre Baskerville and Manrope fonts retain their [license notices](docs/licenses).
