# Manuscript Export

Version 0.4.6 — November 1, 2026.

## Writer workflow

Open **File → Export Manuscript…** / **Ctrl+Shift+S**, or use **Export Manuscript…** in the Manuscript sidebar. Choose PDF, Word DOCX, Markdown, or plain text and save with the native file picker. Canceling retains the dialog's current choices. Opening the dialog takes a snapshot of current prose, including unsaved edits; later AI arrivals do not silently change the export. Reopen the window to take a fresh snapshot.

PDF and DOCX share these controls:

- Reading preset: Georgia 12 pt, 1.5 line spacing, 6 pt paragraph spacing, no first-line indentation.
- Standard Manuscript preset: Times New Roman 12 pt, double spacing, no extra paragraph spacing, half-inch first-line indentation.
- Font choices: Georgia, Times New Roman, Cambria, Arial; 10–18 pt in half-point increments.
- Letter/A4, uniform margins from 0.5–1.5 inches, line spacing from 1–2.5, paragraph spacing 0–18 pt and first-line indentation 0–0.75 inches.
- Optional title and author, separate title page, chapter page breaks, page numbers, and no/title/author-and-title running header.

The title page counts as page 1, with its header and number hidden. Clearing title and author omits the title block. Changing export fields does not rename the story or change editor typography. Layout choices stay in the open app session; author resets when reopening the dialog. Fonts use installed system fonts, so DOCX font availability can differ on another computer.

**Preview PDF** shows the actual typeset PDF. DOCX offers **Preview Layout (PDF)**, explicitly labeled as an approximation because Word and other word processors can paginate differently. PDF uses white pages regardless of the editor's theme.

Markdown/plain text hide the page-layout controls. Markdown preserves chapter/scene headings, bold/italics, hard line breaks and scene dividers. Underline uses inline HTML; strikethrough uses the common `~~` extension. Markdown reader support varies. Plain text retains prose and headings as text but omits formatting.

Story Backup stays separate: **Stories → a story's menu → Export Story Backup**, or **Current open draft → Export Story Backup**. Manuscript exports omit private notes, references, continuity/secret records, author-origin metadata, AI reasoning, generation records, and saved alternatives. Backups retain those story structures as before.

## Implementation and boundaries

- `src/manuscript-export.ts` creates a deliberately restricted representation from the editor's structured manuscript, validates bounds, strips metadata, and generates Markdown/plain text and escaped print HTML.
- `desktop/export-docx.ts` creates real OOXML with the `docx` library and editable Normal, Title, Heading 1, Heading 2 and scene styles, native text formatting, page setup, headers and page-number fields.
- `desktop/export-manuscript.ts` prints local HTML through Electron into a searchable, tagged PDF. The print renderer has JavaScript disabled, blocks external requests, and loads only its generated local document. Generated text cannot inject executable markup or arbitrary CSS.
- Desktop IPC requires the trusted main application frame. Format/font/options are allowlisted and text/count limits are validated again in the main process. The pipeline supports up to 20 million text characters, 100,000 blocks and 500,000 runs; these are export bounds, not model context limits.
- PDF preparation has a two-minute timeout. Only one export is prepared at a time. Completed files are written to a temporary sibling and renamed into place, avoiding truncation of an existing export if generation or writing fails.
- Temporary print/preview files are local and removed after rendering or preview close. A process crash can leave temporary files for OS cleanup. Exports never call an AI provider or remote conversion service.
- Desktop PDF/DOCX use the native bridge. Browser development retains Markdown/plain text; hosted PDF/DOCX delivery remains deferred.

## Validation

- TypeScript/build checks, all 155 unit/regression tests, and the isolated Electron export integration checks passed.
- Unit checks cover representation/metadata exclusion, markup escaping, Markdown formatting, native DOCX ZIP/XML styles and fields, A4/custom dimensions, and a synthetic 90,000-word text/DOCX export without truncation.
- `npm run test:export` exercises the production desktop IPC in an isolated profile: all four file types, native menu entry, shared controls, save cancellation, PDF preview, both themes, narrow-window layout, and unchanged editor prose. Files and screenshots go to `.local/export-check/`.
- Four-page PDF and DOCX fixtures were visually inspected page by page after corrections. PDF text, embedded fonts, page size and headers were also checked. DOCX was rendered by installed Microsoft Word, then rasterized with bundled Poppler; the skill's LibreOffice renderer was attempted but LibreOffice is not installed here.
- The long-manuscript AI continuity test remains suspended. The 90,000-word export fixture is synthetic and makes no AI requests.

The installer is built for owner acceptance; the agent does not overwrite the installed app or commit this checkpoint automatically.

Installer: `release/Simple-RolePlay-Setup-0.4.6.exe` (121,906,561 bytes). SHA-256: `37da7a2802e432680337f4f899d45f6b3bc4a120cc8f77959f2f0c9f97d7b919`. Packaged archive inspection confirmed version 0.4.6, the native export handler, PDF engine, DOCX dependency and shared window.
