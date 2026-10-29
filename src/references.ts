import { TextSelection } from 'prosemirror-state';
import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { confirmAction } from './confirm.ts';
import { referenceCategories, referenceIndex, indexLetter } from './reference-index.ts';
import type { ReferenceKind } from './reference-index.ts';
export const referencesMarkup = `<dialog id="references" class="studio-dialog" aria-labelledby="references-title">
  <header><h2 id="references-title">Story reference</h2><button id="references-close" aria-label="Close story reference">×</button></header>
  <div class="reference-tabs" role="tablist" aria-label="Reference categories">${referenceCategories.map((c, i) => `<button id="reference-tab-${c.kind}" role="tab" aria-selected="${i === 0}" aria-controls="reference-panel" tabindex="${i === 0 ? 0 : -1}" data-kind="${c.kind}">${c.title}<span class="category-count"></span></button>`).join('')}</div>
  <div class="dialog-body" id="reference-panel" role="tabpanel" aria-labelledby="reference-tab-character">
    <div class="reference-toolbar"><label>Search <input id="reference-search" type="search" placeholder="Search characters" aria-label="Search references"></label><label>Sort <select id="reference-sort"><option value="az">Name · A–Z</option><option value="za">Name · Z–A</option></select></label><button id="reference-new" class="primary">New character</button></div>
    <div id="reference-index" class="reference-index" aria-label="Alphabetical index"></div><p id="reference-count" class="small" role="status"></p>
    <div class="reference-workspace"><nav id="reference-list" class="reference-list" aria-label="References"></nav>
      <div class="reference-detail"><p id="reference-empty">Select a character to view or edit it, or add a new one.</p>
        <form id="reference-form" hidden><h3 id="reference-form-title"></h3><label for="reference-name">Name or title</label><input id="reference-name" maxlength="120" required><label id="reference-text-label" for="reference-text">Notes</label><textarea id="reference-text" maxlength="10000" rows="7"></textarea>
          <details class="reference-source-details"><summary>Source passage</summary><p id="reference-source"></p><blockquote id="reference-quote" hidden></blockquote><button id="reference-jump" type="button">Go to passage</button><button id="reference-link" type="button">Link selected passage</button><button id="reference-unlink" type="button">Remove source link</button></details>
        </form>
        <div id="reference-actions" hidden><div class="dialog-actions"><button class="primary" type="submit" form="reference-form">Save reference</button><button id="reference-remove" class="danger-text" type="button">Delete reference</button></div><p id="reference-status" class="small" role="status"></p></div>
      </div>
    </div>
    <p class="reference-help small">References save with your story. To give the AI background for its next contribution, use “Keep in mind” in Story notes.</p>
  </div>
</dialog>`;
export function setupReferences(options: { document: () => StudioDocument; changed: () => void; focus: () => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let records: StoryReference[] = []; let draft: StoryReference | null = null; let kind: ReferenceKind = 'character'; let letter = ''; let dirty = false; let checking = false; let returnFocus: HTMLElement | null;
  const dialog = get<HTMLDialogElement>('references');
  const category = () => referenceCategories.find(c => c.kind === kind)!;
  async function leave() {
    if (checking) return false;
    if (!dirty) return true;
    checking = true;
    try { return await confirmAction('Discard unsaved reference changes?', 'Your changes to this reference have not been saved. Save it first to keep them, or discard these changes.', 'Discard changes', false); }
    finally { checking = false; }
  }
  function changed() { dirty = true; get('reference-status').textContent = 'Unsaved changes'; }
  function source() {
    if (!draft) return;
    const passage = draft.passageId && options.document().passage(draft.passageId);
    get('reference-source').textContent = !draft.passageId ? 'No source linked. Place your cursor in the manuscript, then link that passage here.' : !passage ? 'Source passage was removed. Its original quote is kept below.' : draft.quote && !passage.node.textContent.includes(draft.quote) ? 'Source text has changed. Review the passage alongside its original quote.' : 'Linked to a passage in this manuscript.';
    get('reference-quote').textContent = draft.quote; get('reference-quote').hidden = !draft.quote;
    get<HTMLButtonElement>('reference-jump').disabled = !passage; get('reference-jump').hidden = !draft.passageId; get('reference-unlink').hidden = !draft.passageId;
  }
  function edit(record?: StoryReference) {
    draft = record ? { ...record } : { id: crypto.randomUUID(), kind, name: '', text: '', passageId: '', quote: '' }; dirty = false;
    get('reference-empty').hidden = true; get('reference-form').hidden = false; get('reference-actions').hidden = false;
    get<HTMLInputElement>('reference-name').value = draft.name; get<HTMLTextAreaElement>('reference-text').value = draft.text;
    get('reference-form-title').textContent = record ? draft.name : `New ${category().singular}`;
    get('reference-text-label').textContent = category().details; get<HTMLTextAreaElement>('reference-text').placeholder = category().hint;
    get('reference-remove').hidden = !record; get('reference-status').textContent = ''; source(); render();
  }
  function clear() { draft = null; dirty = false; get('reference-form').hidden = true; get('reference-actions').hidden = true; get('reference-empty').hidden = false; get('reference-empty').textContent = `Select ${kind === 'annotation' ? 'an' : 'a'} ${category().singular} to view or edit it, or add a new one.`; }
  function jump(id: string) {
    const passage = options.document().passage(id); if (!passage) return;
    dirty = false; const doc = options.document(); doc.dispatch(doc.state.tr.setSelection(TextSelection.near(doc.state.doc.resolve(passage.pos + 1))).scrollIntoView()); dialog.close(); options.focus();
  }
  function render() {
    dialog.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach(tab => {
      const active = tab.dataset.kind === kind; tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
      tab.querySelector('.category-count')!.textContent = ` ${records.filter(r => r.kind === tab.dataset.kind).length}`;
    });
    get('reference-panel').setAttribute('aria-labelledby', `reference-tab-${kind}`);
    get('reference-new').textContent = `New ${category().singular}`; get<HTMLInputElement>('reference-search').placeholder = `Search ${category().title.toLocaleLowerCase()}`;
    const query = get<HTMLInputElement>('reference-search').value; const sort = get<HTMLSelectElement>('reference-sort').value;
    const all = referenceIndex(records, kind, query, sort); const shown = referenceIndex(records, kind, query, sort, letter);
    get('reference-index').replaceChildren();
    for (const value of ['', ...new Set(all.map(r => indexLetter(r.name)).sort((a,b) => a.localeCompare(b)))]) {
      const button = document.createElement('button'); button.textContent = value || 'All'; button.setAttribute('aria-pressed', String(letter === value)); button.setAttribute('aria-label', value ? `Names beginning with ${value}` : 'All names'); button.onclick = () => { letter = value; render(); }; get('reference-index').append(button);
    }
    get('reference-count').textContent = `${shown.length} of ${records.filter(r => r.kind === kind).length} ${category().title.toLocaleLowerCase()}`;
    get('reference-list').replaceChildren();
    for (const r of shown) {
      const button = document.createElement('button'); button.className = 'reference-entry'; button.setAttribute('aria-pressed', String(draft?.id === r.id));
      const name = document.createElement('strong'); name.textContent = r.name; const excerpt = document.createElement('span'); excerpt.textContent = r.text || 'No notes yet';
      button.append(name, excerpt); if (r.passageId) { const linked = document.createElement('small'); linked.textContent = options.document().passage(r.passageId) ? 'Linked passage ↗' : 'Source removed'; button.append(linked); }
      button.onclick = () => { void (async () => { if (await leave()) edit(r); })(); }; get('reference-list').append(button);
    }
    if (!shown.length) get('reference-list').textContent = records.some(r => r.kind === kind) ? 'No matches. Try another search or choose All in the index.' : `No ${category().title.toLocaleLowerCase()} yet. Add your first one above.`;
  }
  function linkSelection() {
    if (!draft) return;
    const doc = options.document(); const selection = doc.state.selection; const node = selection.$from.parent;
    if (!node.attrs.passageId) { get('reference-source').textContent = 'Place the cursor in a paragraph before opening Story reference.'; return; }
    draft.passageId = node.attrs.passageId; draft.quote = (selection.empty ? node.textContent : doc.state.doc.textBetween(selection.from, Math.min(selection.to, selection.$from.end()), '', '\n')).slice(0, 2000); source(); changed();
  }
  async function switchCategory(next: ReferenceKind) {
    if (next === kind || !await leave()) return;
    kind = next; letter = ''; get<HTMLInputElement>('reference-search').value = ''; clear(); render(); get(`reference-tab-${kind}`).focus();
  }
  const tabs = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[role=tab]'));
  tabs.forEach((tab, index) => {
    tab.onclick = () => { void switchCategory(tab.dataset.kind as ReferenceKind); };
    tab.onkeydown = e => { const next = e.key === 'ArrowRight' ? (index + 1) % tabs.length : e.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1; if (next >= 0) { e.preventDefault(); void switchCategory(tabs[next].dataset.kind as ReferenceKind); } };
  });
  get('reference-link').onclick = linkSelection;
  get('reference-unlink').onclick = () => { if (draft) { draft.passageId = draft.quote = ''; source(); changed(); } };
  get('reference-jump').onclick = () => { void (async () => { if (draft && await leave()) jump(draft.passageId); })(); };
  get('reference-search').oninput = () => { letter = ''; render(); }; get('reference-sort').onchange = render;
  get('reference-new').onclick = () => { void (async () => { if (await leave()) { letter = ''; get<HTMLInputElement>('reference-search').value = ''; edit(); get('reference-name').focus(); } })(); };
  get('reference-name').oninput = get('reference-text').oninput = changed;
  get('reference-remove').onclick = () => { void (async () => {
    if (!draft || checking) return; const record = draft; checking = true;
    try { if (await confirmAction('Delete reference?', `Delete “${record.name}” from ${category().title.toLocaleLowerCase()}? The manuscript passage will stay as it is.`, 'Delete reference')) { records = records.filter(r => r.id !== record.id); options.changed(); clear(); render(); } }
    finally { checking = false; }
  })(); };
  get<HTMLFormElement>('reference-form').onsubmit = e => {
    e.preventDefault(); if (!draft) return; draft.name = get<HTMLInputElement>('reference-name').value.trim(); draft.text = get<HTMLTextAreaElement>('reference-text').value;
    if (!draft.name) return;
    const index = records.findIndex(r => r.id === draft!.id); if (index >= 0) records[index] = { ...draft }; else records.push({ ...draft });
    dirty = false; options.changed(); get('reference-form-title').textContent = draft.name; get('reference-remove').hidden = false; get('reference-status').textContent = 'Saved with your story'; render();
  };
  async function close() { if (await leave()) { dirty = false; dialog.close(); } }
  get('references-close').onclick = () => { void close(); }; dialog.oncancel = e => { e.preventDefault(); void close(); }; dialog.onclose = () => returnFocus?.focus({ preventScroll: true });
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  clear(); render();
  return { hasUnsaved: () => dirty, snapshot: () => records.map(r => ({ ...r })), load(value: StoryReference[]) { records = value.map(r => ({ ...r })); clear(); render(); },
    open(target?: 'bookmark' | 'annotation') { returnFocus = document.activeElement as HTMLElement; if (target) kind = target; letter = ''; get<HTMLInputElement>('reference-search').value = ''; clear(); render(); dialog.showModal(); if (target) { edit(); linkSelection(); dirty = false; get('reference-status').textContent = ''; get('reference-name').focus(); } },
    bookmarks: () => records.filter(r => r.kind === 'bookmark'), jump };
}
