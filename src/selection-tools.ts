import type { StudioDocument } from './editor/document.ts';
import type { TextAnchor } from './editor/ranges.ts';
import { editActions } from './providers/editing.ts';
import type { PassageEdit } from './providers/editing.ts';

export const selectionToolsMarkup = `<section id="selection-tools" class="floating-tools" hidden aria-label="Selected text tools">
 <header><strong>Selected Text</strong><button id="selection-close" aria-label="Close selected text tools">×</button></header>
 <p class="small">Revise only the highlighted text, or pin a private note to it.</p>
 <blockquote id="selection-original"></blockquote>
 <div class="dialog-actions">${Object.entries(editActions).map(([key, a]) => `<button data-selection-action="${key}">${a.label}</button>`).join('')}</div>
 <button id="selection-pin-note" class="selection-pin-note">Pin Note <span aria-hidden="true">↗</span></button>
 <div id="selection-custom" hidden><label for="selection-instruction">Custom instruction</label><textarea id="selection-instruction" maxlength="1000" rows="2"></textarea><button id="selection-custom-run">Prepare alternative</button></div>
 <div id="selection-preview" hidden><h3>Alternative</h3><pre id="selection-alternative"></pre><button id="selection-accept" class="primary">Accept</button><button id="selection-discard">Discard</button></div>
 <p id="selection-status" class="small" role="status"></p>
 <details><summary>Selected-text revision history</summary><div id="selection-history"></div></details>
</section>`;

export function setupSelectionTools(options: { document: () => StudioDocument; busy: () => boolean; run: (range: TextAnchor, action: PassageEdit['action'], instruction: string) => void; changed: () => void; focus: () => void; pinNote: (range: TextAnchor) => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let target: TextAnchor | undefined, source: StudioDocument | undefined, alternative = '', label = '', generationId = '';
  const status = (text: string) => { get('selection-status').textContent = text; };
  function refresh() {
    get<HTMLButtonElement>('selection-pin-note').disabled = !target || source !== options.document() || !source?.range(target.id);
    get('selection-accept').toggleAttribute('disabled', options.busy() || !target || source !== options.document() || !source?.range(target.id));
    get('selection-history').replaceChildren();
    for (const version of options.document().rangeRevisions.slice().reverse()) {
      const row = document.createElement('div'); row.className = 'range-history-row';
      const description = document.createElement('span'); description.textContent = `${version.label} · ${new Date(version.time).toLocaleString()}`;
      const button = document.createElement('button'); button.textContent = version.restored ? 'Reapply alternative' : 'Restore previous text';
      button.disabled = options.busy() || !options.document().range(version.anchorId);
      button.onclick = () => { const ok = options.document().restoreRange(version.id); status(ok ? 'Selected text restored. Surrounding prose is unchanged.' : 'This range changed. Restoration is unavailable to protect your newer edits.'); options.changed(); refresh(); };
      const details = document.createElement('details'), summary = document.createElement('summary'), preview = document.createElement('pre'); summary.textContent = 'View retained versions';
      const text = (slice: any): string => (slice?.content ?? []).map((n: any) => n.text ?? text(n)).join('\n');
      preview.textContent = `Previous:\n${text(version.before)}\n\nAlternative:\n${text(version.after)}`; details.append(summary, preview);
      row.append(description, button, details); get('selection-history').append(row);
    }
    if (!options.document().rangeRevisions.length) get('selection-history').textContent = 'No selected-text revisions yet.';
  }
  function close() { get('selection-tools').hidden = true; target = undefined; alternative = ''; }
  function open() {
    source = options.document(); target = source.anchor(); alternative = '';
    get('selection-original').textContent = target?.quote ?? 'Highlight words or sentences in the manuscript to revise them.';
    get('selection-preview').hidden = true; get('selection-custom').hidden = true; get<HTMLTextAreaElement>('selection-instruction').value = ''; status('');
    get('selection-tools').hidden = false; refresh();
  }
  get('selection-close').onclick = close;
  get('selection-pin-note').onclick = () => { if (target && source === options.document() && source.range(target.id)) options.pinNote(target); };
  function run(action: PassageEdit['action']) {
    if (options.busy()) { status('Finish or stop the current AI request first.'); return; }
    if (!target || !source?.range(target.id) || source !== options.document()) { status('Highlight the passage again and reopen Selected text.'); return; }
    const instruction = get<HTMLTextAreaElement>('selection-instruction').value.trim();
    if (action === 'custom' && !instruction) { get('selection-instruction').focus(); status('Add an instruction first.'); return; }
    get('selection-preview').hidden = true; status('Preparing an alternative…'); options.run(target, action, instruction);
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-selection-action]')) button.onclick = () => {
    const action = button.dataset.selectionAction as PassageEdit['action'];
    if (action === 'custom') { get('selection-custom').hidden = false; get('selection-instruction').focus(); }
    else run(action);
  };
  get('selection-custom-run').onclick = () => run('custom');
  get('selection-discard').onclick = () => { alternative = ''; get('selection-preview').hidden = true; status('Alternative discarded. Your prose is unchanged.'); };
  get('selection-accept').onclick = () => {
    if (options.busy() || !target || source !== options.document()) return;
    const ok = source.reviseRange(target.id, alternative, label, generationId);
    status(ok ? 'Selection revised. Its previous version is in history below.' : 'The selection changed or the wording is identical. Nothing was replaced.');
    get('selection-preview').hidden = true; options.changed(); refresh(); options.focus();
  };
  return { open, close, refresh, preview(id: string, result: string, action: string, requestId = '') {
    if (target?.id !== id || source !== options.document()) return;
    alternative = result; label = action; generationId = requestId; get('selection-alternative').textContent = result;
    get('selection-preview').hidden = false; get('selection-tools').hidden = false;
    status(source.range(id) ? 'Review, then accept or discard.' : 'Source text changed. This alternative cannot overwrite your edits.'); refresh();
  } };
}
