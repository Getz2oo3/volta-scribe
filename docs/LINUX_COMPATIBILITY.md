# Linux compatibility work

Created November 5, 2026 on `codex/linux-compatibility`, based on Windows signing checkpoint `bb301c138e141cb1aab894a1c99eb9e6f7476fe7`.

## Branch and release policy

- All Linux compatibility implementation, packaging and validation takes place on this branch until accepted for integration.
- `main` remains the Windows release authority during this work. Bring subsequent main changes into this branch as needed to avoid divergent application behavior.
- After Linux validation, merge the compatibility work into main and maintain Windows and Linux builds from the same application source with platform-specific packaging and integrations. This branch is an integration workspace, not a permanent Linux product fork.
- A successful package build alone does not establish supported Linux functionality. Do not advertise tested provider or distribution support without corresponding evidence.

## Workspace isolation

This chat reuses the previous UX checkout at `C:\Users\Admin\.codex\worktrees\srp-m6-ux\Simple RolePlay`; its directory name is historical. The active branch is now `codex/linux-compatibility`. The UX branch and its history remain available. The main checkout stays at `E:\Projects\Simple RolePlay` on `main`.

The ignored `.local/workspace.json` selects `linux-profile` and development port `5176`. Development stories, settings and accounts live in `.local/linux-profile/`, separate from the former UX profile and installed Windows application. This profile isolation applies to development launches; packaged builds ignore the workspace file. Do not launch packaged experiments against the production profile. Use an isolated Linux test account/environment for packaged validation.

## Initial scope

1. Audit platform-dependent paths, native dialogs, icons, application menus, browser authentication and credential protection. Replace the current non-Windows plaintext credential fallback with appropriate secure storage and defined behavior when no secure keyring is available.
2. Validate LM Studio and Ollama separately on Linux: catalog/model selection, streamed writing and reasoning, cancellation, paragraph/selection revisions, Discovery scheduling, context limits/token counting, provider restarts and actionable failure messages. Existing HTTP/WebSocket adapters are candidates for reuse, not proof of compatibility.
3. Validate saved stories, recovery, reference drafts, exports, backups and import in the packaged Linux application.
4. Establish a Linux build environment and package configuration. AppImage and Debian x64 packages are initial candidates; final supported targets depend on testing. Preserve the Windows signed-release workflow.
5. Record tested distributions, desktop sessions, provider versions and hardware/inference configuration. Separate VS defects from provider installation, driver and model behavior.
6. Prepare distribution and update instructions once packages pass validation. Public hosting or release publication is a separate release action; source remains private.

## Current status

Branch and development-profile setup only. No Linux compatibility changes or Linux support claims are included in this checkpoint. Windows 0.5.3 signing remains intact.
