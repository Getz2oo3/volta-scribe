import type { StudioDocument, PassageSnapshot } from './editor/document.ts';
import { editActions } from './providers/editing.ts';
import type { PassageEdit } from './providers/editing.ts';

export const paragraphToolsMarkup = `<dialog id="paragraph-tools" aria-labelledby="paragraph-tools-title">
  <div class="paragraph-tools-heading"><div><span class="eyebrow" id="paragraph-author"></span><h2 id="paragraph-tools-title">Paragraph actions</h2></div><button id="paragraph-close" aria-label="Close paragraph actions">×</button></div>
  <div class="paragraph-tools-body"><p id="paragraph-excerpt"></p><div class="paragraph-action-list">${Object.entries(editActions).map(([key, action]) => `<button data-edit-action="${key}">${action.label}${key === 'custom' ? '…' : ''}</button>`).join('')}</div>
  <div id="paragraph-custom" hidden><label for="paragraph-instruction">Instruction for this paragraph</label><textarea id="paragraph-instruction" maxlength="1000" rows="2" placeholder="e.g. Keep the dialogue, but make the description more concise."></textarea><button id="paragraph-custom-run" class="primary">Apply instruction</button></div>
  <p id="paragraph-message" role="status" class="small"></p>
  <div id="paragraph-history" hidden><button id="paragraph-previous">Restore previous version</button><details><summary>Version history</summary><label for="paragraph-version">Saved version</label><select id="paragraph-version"></select><pre id="paragraph-version-text"></pre><button id="paragraph-restore">Restore selected version</button></details></div>
  <p class="small">A finished action replaces this paragraph and keeps its previous version. Stopping leaves it unchanged. AI revisions use plain text; previous versions retain formatting. These alternatives save with your story.</p></div>
</dialog>`;

export function setupParagraphTools(options: {
  document: () => StudioDocument;
  busy: () => boolean;
  run: (snapshot: PassageSnapshot, action: PassageEdit['action'], instruction: string) => Promise<void>;
  restored: () => void;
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
    el('paragraph-author').textContent = `${snapshot.node.attrs.author === 'ai' ? 'AI' : 'Human'} origin${snapshot.node.attrs.humanEdited ? ' · edited by you' : ''}${snapshot.node.attrs.revised ? ` · ${snapshot.node.attrs.revised}` : ''}`;
    el('paragraph-excerpt').textContent = snapshot.node.textContent.slice(0, 280) + (snapshot.node.textContent.length > 280 ? '…' : '');
    el('paragraph-custom').hidden = true; el<HTMLTextAreaElement>('paragraph-instruction').value = '';
    el('paragraph-message').textContent = options.busy() ? 'Stop the current AI operation before revising or restoring a paragraph.' : '';
    const versions = options.document().versions.get(id) ?? [];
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
  dialog.onclose = () => { if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); };
  return { open, close: () => dialog.close() };
}
