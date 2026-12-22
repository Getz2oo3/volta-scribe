# Developing VoltaScribe

For the signed Windows installer, see the [public beta](../README.md). Below are the steps to run the Electron app from source on Windows. Some paths and environment variables still use the original project name, Simple RolePlay.

## Run the editor

Install Node.js 24 or later. From the repository root in PowerShell, run

```powershell
npm.cmd ci
node node_modules/electron/install.js
npm.cmd run dev
```

The second command installs the Electron runtime even when npm blocks dependency install scripts. The editor supports hot reload. Restart the command after changing desktop or backend code.

Keep credentials, databases, backups and personal manuscripts out of Git.

| Environment | Default data location |
| --- | --- |
| Desktop development | `%APPDATA%\Simple RolePlay Development` |
| Installed and unpacked Windows builds | `%APPDATA%\Simple RolePlay` |
| Browser development | `.local` in the checkout |

**Unpacked builds share the installed app’s data.** Use the development profile for disposable test stories.

## Build and test

| PowerShell command | Purpose |
| --- | --- |
| `npm.cmd test` | Run unit tests with synthetic data. |
| `npm.cmd run check` | Check TypeScript. |
| `npm.cmd run dev:web` | Start the browser development server on `127.0.0.1:5173`. |
| `npm.cmd run build` | Check TypeScript and build the web assets. The editor needs the local provider service. |
| `npm.cmd run desktop:build` | Build web assets and desktop code. |
| `npm.cmd run desktop:pack` | Create an unpacked Windows x64 build. |
| `npm.cmd run desktop:dist` | Build the standard Windows x64 installer. |
| `npm.cmd run test:beta` | Run desktop beta checks. |
| `npm.cmd run test:recovery` | Exercise recovery and exit handling. |
| `npm.cmd run benchmark` | Measure headless editor transactions on 80,000 words. Rendering is outside this benchmark. |

For a signed release, follow the [Windows signing and verification procedure](WINDOWS_SIGNING.md). Publish only verified artifacts from `release/signed/`. The public beta has no automatic updater.

## Check a local model

`npm.cmd run probe` lists available models without generating. To send a synthetic opening to a specific LM Studio model, substitute the installed model ID in these commands.

```powershell
$env:SRP_MODEL='qwen3-4b-instruct-2507'
npm.cmd run probe -- --generate
npm.cmd run probe -- --generate --stop
```

Generation may cause LM Studio to load the model. The probe times out after 60 seconds. See [AI setup](WRITING.md#connect-an-ai-partner) for the in-app steps.

### Connection details

- **LM Studio** uses the native `/api/v1` interface. Set `SRP_LM_STUDIO_URL` to override the local endpoint.
- **Ollama** defaults to `http://127.0.0.1:11434`. Set `SRP_OLLAMA_URL` to override it. See [model and context checks](OLLAMA.md).
- **OpenAI-compatible APIs** use `/models` and streamed `/chat/completions`. Existing server configurations can use `SRP_PROVIDER=openai-compatible`, `SRP_BASE_URL` and `SRP_ACCESS_TOKEN`. Never prefix secrets with `VITE_`.
- **Anthropic** uses its native catalog and streamed Messages API. Its required output ceiling is separate from the prose length setting.
- **ChatGPT** uses a browser sign-in and a loopback callback. Automated tests use synthetic accounts and fixture tokens. Test live account access separately.

The app stores credentials in the profile’s `chatgpt` and `api-connections` folders. Windows uses DPAPI for the current user. Keep these directories out of shared backups. Use Story Backup to transfer writing without credentials.

For provider protocols, see [OpenRouter quickstart](https://openrouter.ai/docs/quickstart), [DeepSeek API setup](https://api-docs.deepseek.com/), [Anthropic streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [Anthropic model catalog](https://platform.claude.com/docs/en/api/models/list), and [Anthropic API versions](https://platform.claude.com/docs/en/api/versioning).

The integration follows OpenAI’s [local registration flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) and [account/session lifecycle](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions).

## Further reading

- [Beta features and validation](releases/VOLTASCRIBE_0_5_BETA.md) · [Desktop packaging](milestones/DESKTOP.md) · [Help and bug reports](HELP_AND_REPORTING.md)
- [Storage and migration](STORAGE_FORMAT.md) · [Manuscript export](MANUSCRIPT_EXPORT.md)
- [Continuity and request limits](milestones/MILESTONE_4.md) · [Large manuscript test reports](testing/LARGE_MANUSCRIPT_CONTINUITY_TESTS.md)
- [Project plan](../PROJECT_PLAN.md) · [Visual design](design/VISUAL_DESIGN.md) · [Third-party notices](licenses)
