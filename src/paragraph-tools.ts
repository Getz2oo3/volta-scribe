import type { StudioDocument, PassageSnapshot } from './editor/document.ts';
import { editActions } from './providers/editing.ts';
import type { PassageEdit } from './providers/editing.ts';

const directionIcon = `<svg class="paragraph-row-icon direction-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h4M15 4h3a2 2 0 0 1 2 2v4M9 3h6v4H9zM8 11h6M8 15h3M14 20l1-4 5-5 3 3-5 5-4 1z"/></svg>`;
const historyIcon = `<svg class="paragraph-row-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 0 3-6M3 3v5h5M12 7v5l3 2"/></svg>`;
const rowChevron = (down = false) => `<svg class="paragraph-row-chevron${down ? ' history-chevron' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${down ? 'm6 9 6 6 6-6' : 'm9 6 6 6-6 6'}"/></svg>`;

export const paragraphToolsMarkup = `<dialog id="paragraph-tools" aria-labelledby="paragraph-tools-title">
  <div class="paragraph-tools-heading"><div><span class="eyebrow" id="paragraph-author"></span><h2 id="paragraph-tools-title">Paragraph Actions</h2></div><button id="paragraph-close" aria-label="Close paragraph actions">×</button></div>
  <div class="paragraph-tools-body"><blockquote id="paragraph-excerpt"></blockquote>
  <section aria-labelledby="paragraph-revise-title"><h3 id="paragraph-revise-title" class="paragraph-section-title">Revise paragraph</h3><div class="paragraph-action-list">${Object.entries(editActions).map(([key, action]) => `<button data-edit-action="${key}">${action.label}${key === 'custom' ? '…' : ''}</button>`).join('')}</div>
  <div id="paragraph-custom" hidden><label for="paragraph-instruction">Instruction for this paragraph</label><textarea id="paragraph-instruction" maxlength="1000" rows="2" placeholder="e.g. Keep the dialogue, but make the description more concise."></textarea><button id="paragraph-custom-run" class="primary">Apply instruction</button></div>
  </section>
  <button id="paragraph-direction" class="paragraph-direction" aria-haspopup="dialog" aria-labelledby="paragraph-direction-title" aria-describedby="paragraph-direction-description">${directionIcon}<span class="paragraph-direction-copy"><strong id="paragraph-direction-title">Writing Directions</strong><span id="paragraph-direction-description">Attach guidance for future AI contributions</span></span>${rowChevron()}</button>
  <p id="paragraph-message" role="status" class="small"></p>
  <details id="paragraph-records" class="paragraph-records" hidden><summary>${historyIcon}<span>History &amp; Details</span>${rowChevron(true)}</summary><p class="small">Revisions keep the previous version. Stopping leaves this paragraph unchanged.</p><div class="paragraph-record-actions"><button id="paragraph-request" hidden>AI Request Details</button><button id="paragraph-range-history" hidden>Selected-Text History</button></div>
  <div id="paragraph-history" hidden><button id="paragraph-previous">Restore Previous Version</button><label for="paragraph-version">Saved version</label><select id="paragraph-version"></select><pre id="paragraph-version-text"></pre><button id="paragraph-restore">Restore Selected Version</button><p class="small">AI revisions use plain text. Saved originals retain formatting.</p></div></details></div>
</dialog>`;

export function setupParagraphTools(options: {
  document: () => StudioDocument;
  busy: () => boolean;
  run: (snapshot: PassageSnapshot, action: PassageEdit['action'], instruction: string) => Promise<void>;
  restored: () => void;
  inspectGeneration: (id: string) => void;
  inspectSelections: () => void;
  writingDirections: (passageId: string) => void;
}) {
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = el<HTMLDialogElement>('paragraph-tools');
  let snapshot: PassageSnapshot | undefined; let returnFocus: HTMLElement | undefined;
  let previous = -1;
  function showVersion() {
    const version = snapshot && options.document().versions.get(snapshot.id)?.[Number(el<HTMLSelectElement>('paragraph-version').value)];
    el('paragraph-version-text').textContent = version ? version.node.textBetween(0, version.node.content.size, '', '\n') : '';
  }
  function open(id: string, source?: HTMLElement) {
    snapshot = options.document().snapshot(id); if (!snapshot || !snapshot.node.textContent.trim()) return;
    returnFocus = source;
    el('paragraph-author').textContent = `${snapshot.node.attrs.mixed ? 'Human + AI (mixed)' : snapshot.node.attrs.author === 'ai' ? 'AI' : 'Human'} origin${snapshot.node.attrs.humanEdited ? ' · edited by you' : ''}${snapshot.node.attrs.revised ? ` · ${snapshot.node.attrs.revised}` : ''}`;
    el('paragraph-request').hidden = !snapshot.node.attrs.generationId;
    el('paragraph-range-history').hidden = !options.document().rangeRevisions.length;
    el('paragraph-excerpt').textContent = snapshot.node.textContent.slice(0, 280) + (snapshot.node.textContent.length > 280 ? '…' : '');
    el('paragraph-custom').hidden = true; el<HTMLTextAreaElement>('paragraph-instruction').value = '';
    el('paragraph-message').textContent = options.busy() ? 'Stop the current AI operation before revising or restoring a paragraph.' : '';
    const versions = options.document().versions.get(id) ?? [];
    el('paragraph-records').hidden = !versions.length && !snapshot.node.attrs.generationId && !options.document().rangeRevisions.length;
    el<HTMLDetailsElement>('paragraph-records').open = false;
    previous = versions.findLastIndex(version => !version.node.content.eq(snapshot!.node.content));
    el('paragraph-history').hidden = !versions.length;
    const select = el<HTMLSelectElement>('paragraph-version');
    select.replaceChildren(...versions.map((version, index) => new Option(`${index + 1}. ${version.label} · ${new Date(version.time).toLocaleTimeString()}`, String(index))));
    if (versions.length) select.value = String(previous >= 0 ? previous : versions.length - 1);
    showVersion();
    dialog.querySelectorAll<HTMLButtonElement>('[data-edit-action],#paragraph-restore,#paragraph-custom-run').forEach(button => { button.disabled = options.busy(); });
    el<HTMLButtonElement>('paragraph-previous').disabled = options.busy() || previous < 0;
    dialog.showModal();
  }
  async function run(action: PassageEdit['action']) {
    if (!snapshot || options.busy()) return;
    const instruction = el<HTMLTextAreaElement>('paragraph-instruction').value.trim();
    if (action === 'custom' && !instruction) { el('paragraph-message').textContent = 'Add an instruction first.'; return; }
    const target = snapshot; dialog.close(); await options.run(target, action, instruction);
  }
  dialog.querySelectorAll<HTMLButtonElement>('[data-edit-action]').forEach(button => {
    button.onclick = () => {
      const action = button.dataset.editAction as PassageEdit['action'];
      if (action === 'custom') { el('paragraph-custom').hidden = false; el('paragraph-instruction').focus(); }
      else void run(action);
    };
  });
  el('paragraph-custom-run').onclick = () => { void run('custom'); };
  function restore(index: number) {
    if (snapshot && !options.busy() && options.document().restore(snapshot, index)) { dialog.close(); options.restored(); }
    else el('paragraph-message').textContent = 'This paragraph changed. Close and reopen its actions before restoring.';
  }
  el('paragraph-previous').onclick = () => restore(previous);
  el('paragraph-restore').onclick = () => restore(Number(el<HTMLSelectElement>('paragraph-version').value));
  el('paragraph-version').onchange = showVersion;
  el('paragraph-close').onclick = () => dialog.close();
  el('paragraph-request').onclick = () => { const id = snapshot?.node.attrs.generationId; if (id) { dialog.close(); options.inspectGeneration(id); } };
  el('paragraph-range-history').onclick = () => { dialog.close(); options.inspectSelections(); };
  el('paragraph-direction').onclick = () => {
    if (!snapshot || !options.document().passage(snapshot.id)) { el('paragraph-message').textContent = 'This paragraph was removed. Open another paragraph’s margin controls.'; return; }
    const id = snapshot.id; returnFocus = undefined; dialog.close(); options.writingDirections(id);
  };
  dialog.onclose = () => { if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); };
  return { open, close: () => dialog.close() };
}
