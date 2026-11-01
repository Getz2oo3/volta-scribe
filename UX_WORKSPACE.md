# M6 UX/UI design workspace

Created November 1, 2026. Branch: `ux/m6-redesign`.

This workspace starts from planning checkpoint `15b7fb2cf0620778ff6776320d5b2f47b26c764c`, following the M5 application checkpoint `f865e992486c9d66ca6f93424cecccca8968a11e`. Its setup does not implement the proposed redesign or draft persistence. Begin UX work only when the owner requests it.

## Run this checkout

Open PowerShell in this worktree and run `npm.cmd run dev` for Electron with hot reload, or `npm.cmd run desktop:start` to build and run the compiled desktop preview. The worktree has its own installed dependencies and build directories. Main's checkout is `E:\Projects\Simple RolePlay`.

The ignored `.local/workspace.json` configures this checkout:

```json
{ "profile": "ux-profile", "devPort": 5175 }
```

- Stories, revisions, accounts, settings and browser storage live in this checkout's `.local/ux-profile/`.
- Development uses loopback port **5175**; the main development checkout retains **5174**.
- The local application service retains its automatically assigned port.
- The desktop resolves this configuration before normal development/profile defaults, including when launched directly from the unpackaged checkout. Invalid configuration fails instead of silently opening the main profile.
- No existing stories, credentials or settings were copied. Connect accounts independently or import an explicitly chosen test backup later.
- Keep `.local/workspace.json` in place before launching this checkout. Without it, normal app profile defaults apply. All `.local/` data stays outside Git.

## Installer boundary

Use unpackaged previews for UX work. **Do not install a UX build over the working application.** Packaged builds deliberately ignore checkout-local configuration and use the normal installed profile. A distributable UX preview requires a separately approved app identity, installer destination and packaged data profile; that is not part of this workspace setup.

## Integration

Commit UX implementation only on `ux/m6-redesign`; keep main authoritative. Update this branch from main when needed, resolve conflicts here, and review/test the final changes before merging back. Never copy the whole worktree onto main.

The small checkout-profile support is mergeable: without local configuration it preserves existing profile/port defaults, and installed builds do not consult it. The actual `.local/workspace.json`, profile, dependencies and generated output do not merge. Keep the UX plan and requirement updates with the source history. Do not push or merge without the owner's instruction.

See [the M6 UX plan](docs/design/M6_UX_REVIEW_AND_PLAN.md), particularly UX-10's mandatory preservation of unfinished reference drafts across navigation and app restart. That requirement is planned, not implemented by this setup.
