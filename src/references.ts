import { TextSelection } from 'prosemirror-state';
import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { confirmAction } from './confirm.ts';
import { referenceCategories, referenceIndex, indexLetter } from './reference-index.ts';
import type { ReferenceKind } from './reference-index.ts';
import { noteTimestamp, referenceQuote } from './notes.ts';
export const referencesMarkup = `<dialog id="references" class="studio-dialog" aria-labelledby="references-title">
  <header><h2 id="references-title">Story reference</h2><button id="references-close" aria-label="Close story reference">×</button></header>
  <div class="reference-tabs" role="tablist" aria-label="Reference categories">${referenceCategories.map((c, i) => `<button id="reference-tab-${c.kind}" role="tab" aria-selected="${i === 0}" aria-controls="reference-panel" tabindex="${i === 0 ? 0 : -1}" data-kind="${c.kind}">${c.title}<span class="category-count"></span></button>`).join('')}</div>
  <div class="dialog-body" id="reference-panel" role="tabpanel" aria-labelledby="reference-tab-character">
    <div class="reference-toolbar"><label>Search <input id="reference-search" type="search" placeholder="Search characters" aria-label="Search references"></label><label>Sort <select id="reference-sort"><option value="az">Name · A–Z</option><option value="za">Name · Z–A</option></select></label><button id="reference-new" class="primary">New character</button></div>
    <div id="reference-index" class="reference-index" aria-label="Alphabetical index"></div><p id="reference-count" class="small" role="status"></p>
    <div class="reference-workspace"><nav id="reference-list" class="reference-list" aria-label="References"></nav>
      <div class="reference-detail"><p id="reference-empty">Select a character to view or edit it, or add a new one.</p>
        <form id="reference-form" hidden><h3 id="reference-form-title"></h3><p id="reference-timestamp" class="small" hidden></p><label for="reference-name">Name or title</label><input id="reference-name" maxlength="120" required><label id="reference-text-label" for="reference-text">Notes</label><textarea id="reference-text" maxlength="10000" rows="7"></textarea>
          <div id="reference-alias-fields"><label for="reference-aliases">Aliases <span class="small">one per line</span></label><textarea id="reference-aliases" rows="2" maxlength="12000"></textarea></div>
          <fieldset id="reference-instruction-fields" hidden><legend>When to use this direction</legend><label><input id="reference-enabled" type="checkbox"> Use this direction in AI requests</label><label for="reference-scope">Applies to</label><select id="reference-scope"><option value="passage">Linked passage while present in the request</option><option value="story">Whole story</option></select><p class="small">Passage directions stop applying if their source quote changes or disappears. Private annotations are never sent.</p></fieldset>
          <details class="reference-source-details"><summary>Source passage</summary><p id="reference-source"></p><blockquote id="reference-quote" hidden></blockquote><button id="reference-jump" type="button">Go to passage</button><button id="reference-link" type="button">Link selected passage</button><button id="reference-unlink" type="button">Remove source link</button></details>
        </form>
        <div id="reference-actions" hidden><div class="dialog-actions"><button class="primary" type="submit" form="reference-form">Save reference</button><button id="reference-remove" class="danger-text" type="button">Delete reference</button></div><p id="reference-status" class="small" role="status"></p></div>
      </div>
    </div>
    <p class="reference-help small">References stay local. Only enabled writing directions and “Keep in mind” notes enter AI requests. X-Ray connects known names and aliases to these same sheets.</p>
  </div>
</dialog>`;
export function setupReferences(options: { document: () => StudioDocument; changed: () => void; focus: () => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let records: StoryReference[] = []; let draft: StoryReference | null = null; let kind: ReferenceKind = 'character'; let letter = ''; let dirty = false; let checking = false; let returnFocus: HTMLElement | null;
  let draftOccurrence: { document: StudioDocument; anchorId: string } | undefined;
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
    const quote = referenceQuote(options.document(), draft);
    get('reference-quote').textContent = quote; get('reference-quote').hidden = !quote;
    get<HTMLButtonElement>('reference-jump').disabled = !passage; get('reference-jump').hidden = !draft.passageId; get('reference-unlink').hidden = !draft.passageId;
    if (draft.anchorId) {
      const range = options.document().range(draft.anchorId);
      get('reference-source').textContent = range ? 'Linked to the selected text in this manuscript.' : 'The selected text changed or was removed. Its original quote is kept below. Select text in the manuscript to relink this note.';
      get('reference-jump').hidden = false; get<HTMLButtonElement>('reference-jump').disabled = !range; get('reference-unlink').hidden = false;
    }
  }
  function timestamp() {
    get('reference-timestamp').hidden = draft?.kind !== 'note';
    get('reference-timestamp').textContent = !draft ? '' : draft.updatedAt !== undefined ? `Last saved · ${noteTimestamp(draft)}` : draft.createdAt !== undefined ? `Pinned · ${noteTimestamp(draft)}` : 'No recorded date';
    get('reference-timestamp').title = draft?.createdAt === undefined ? '' : `Created ${new Date(draft.createdAt).toLocaleString()}`;
  }
  function edit(record?: StoryReference) {
    draftOccurrence = undefined;
    draft = record ? { ...record } : { id: crypto.randomUUID(), kind, name: '', text: '', passageId: '', quote: '' }; dirty = false;
    get('reference-empty').hidden = true; get('reference-form').hidden = false; get('reference-actions').hidden = false;
    get<HTMLInputElement>('reference-name').value = draft.name; get<HTMLTextAreaElement>('reference-text').value = draft.text;
    get<HTMLTextAreaElement>('reference-aliases').value = (draft.aliases ?? []).join('\n');
    get('reference-alias-fields').hidden = !['character', 'location', 'lore', 'plot'].includes(kind);
    get('reference-instruction-fields').hidden = kind !== 'instruction';
    get<HTMLInputElement>('reference-enabled').checked = draft.enabled === true;
    get<HTMLSelectElement>('reference-scope').value = draft.scope ?? 'passage';
    get('reference-form-title').textContent = record ? draft.name : `New ${category().singular}`;
    get('reference-text-label').textContent = category().details; get<HTMLTextAreaElement>('reference-text').placeholder = category().hint;
    get('reference-remove').hidden = !record; get('reference-status').textContent = ''; source(); timestamp(); render();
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
      button.append(name, excerpt);
      if (r.kind === 'note') { const time = document.createElement('time'); time.className = 'small'; time.textContent = noteTimestamp(r); button.append(time); }
      if (r.anchorId || r.passageId) { const linked = document.createElement('small'); linked.textContent = r.anchorId ? options.document().range(r.anchorId) ? 'Linked selection ↗' : 'Source changed' : options.document().passage(r.passageId) ? 'Linked passage ↗' : 'Source removed'; button.append(linked); }
      button.onclick = () => { void (async () => { if (await leave()) edit(r); })(); }; get('reference-list').append(button);
    }
    if (!shown.length) get('reference-list').textContent = records.some(r => r.kind === kind) ? 'No matches. Try another search or choose All in the index.' : `No ${category().title.toLocaleLowerCase()} yet. Add your first one above.`;
  }
  function linkSelection() {
    if (!draft) return;
    const doc = options.document(); const selection = doc.state.selection; const node = selection.$from.parent;
    if (draft.kind === 'note' && !selection.empty) {
      const anchor = doc.anchor(); if (!anchor) return;
      draft.anchorId = anchor.id; draft.passageId = node.attrs.passageId ?? ''; draft.quote = anchor.quote.slice(0, 2000); source(); changed(); return;
    }
    if (!node.attrs.passageId) { get('reference-source').textContent = 'Place the cursor in a paragraph before opening Story reference.'; return; }
    delete draft.anchorId;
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
  get('reference-unlink').onclick = () => { if (draft) { draft.passageId = draft.quote = ''; delete draft.anchorId; source(); changed(); } };
  get('reference-jump').onclick = () => { void (async () => {
    if (!draft || !await leave()) return;
    if (!draft.anchorId) { jump(draft.passageId); return; }
    const doc = options.document(), range = doc.range(draft.anchorId); if (!range) { source(); return; }
    dirty = false; returnFocus = null; doc.dispatch(doc.state.tr.setSelection(TextSelection.between(doc.state.doc.resolve(range.from), doc.state.doc.resolve(range.to))).scrollIntoView()); dialog.close(); options.focus();
  })(); };
  get('reference-search').oninput = () => { letter = ''; render(); }; get('reference-sort').onchange = render;
  get('reference-new').onclick = () => { void (async () => { if (await leave()) { letter = ''; get<HTMLInputElement>('reference-search').value = ''; edit(); get('reference-name').focus(); } })(); };
  get('reference-name').oninput = get('reference-text').oninput = changed;
  get('reference-aliases').oninput = get('reference-enabled').onchange = get('reference-scope').onchange = changed;
  get('reference-remove').onclick = () => { void (async () => {
    if (!draft || checking) return; const record = draft; checking = true;
    try { if (await confirmAction('Delete reference?', `Delete “${record.name}” from ${category().title.toLocaleLowerCase()}? The manuscript passage will stay as it is.`, 'Delete reference')) { records = records.filter(r => r.id !== record.id); options.changed(); clear(); render(); } }
    finally { checking = false; }
  })(); };
  get<HTMLFormElement>('reference-form').onsubmit = e => {
    e.preventDefault(); if (!draft) return; draft.name = get<HTMLInputElement>('reference-name').value.trim(); draft.text = get<HTMLTextAreaElement>('reference-text').value;
    if (!draft.name) return;
    draft.aliases = [...new Set(get<HTMLTextAreaElement>('reference-aliases').value.split('\n').map(a => a.trim()).filter(Boolean))];
    if (draft.aliases.length > 100 || draft.aliases.some(a => a.length > 120)) { get('reference-status').textContent = 'Use at most 100 aliases, each up to 120 characters.'; return; }
    draft.enabled = get<HTMLInputElement>('reference-enabled').checked; draft.scope = get<HTMLSelectElement>('reference-scope').value as 'story' | 'passage';
    if (kind === 'instruction' && draft.enabled && draft.scope === 'passage' && !draft.passageId) { get('reference-status').textContent = 'Link a source passage, or choose Whole story.'; return; }
    const index = records.findIndex(r => r.id === draft!.id); if (index >= 0) records[index] = { ...draft }; else records.push({ ...draft });
    if (draft.kind === 'note') {
      const now = Date.now(); if (index < 0) draft.createdAt = now; draft.updatedAt = now;
      records[index >= 0 ? index : records.length - 1] = { ...draft }; timestamp();
    }
    if (draftOccurrence?.document === options.document() && draftOccurrence.document.range(draftOccurrence.anchorId)) {
      const doc = draftOccurrence.document;
      doc.occurrences = doc.occurrences.filter(o => o.anchorId !== draftOccurrence!.anchorId);
      doc.occurrences.push({ anchorId: draftOccurrence.anchorId, entityId: draft.id }); draftOccurrence = undefined;
    }
    dirty = false; options.changed(); get('reference-form-title').textContent = draft.name; get('reference-remove').hidden = false; get('reference-status').textContent = 'Saved with your story'; render();
  };
  async function close() { if (await leave()) { dirty = false; dialog.close(); } }
  get('references-close').onclick = () => { void close(); }; dialog.oncancel = e => { e.preventDefault(); void close(); }; dialog.onclose = () => returnFocus?.focus({ preventScroll: true });
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  clear(); render();
  return { hasUnsaved: () => dirty, snapshot: () => records.map(r => ({ ...r })), load(value: StoryReference[]) { records = value.map(r => ({ ...r })); clear(); render(); },
    addNote(note: StoryReference) { if (note.kind !== 'note') throw new Error('Expected a pinned note.'); if (records.length >= 10000) throw new Error('This story has reached its 10,000 reference limit. Remove an unused reference before adding a note.'); records.push({ ...note }); render(); options.changed(); },
    async openCategory(target: ReferenceKind) { if (!await leave()) return; returnFocus = document.activeElement as HTMLElement; kind = target; letter = ''; get<HTMLInputElement>('reference-search').value = ''; clear(); render(); if (!dialog.open) dialog.showModal(); },
    open(target?: 'bookmark' | 'annotation' | 'instruction', passageId?: string) {
      const passage = passageId ? options.document().passage(passageId) : undefined;
      if (passageId && !passage) return;
      returnFocus = document.activeElement as HTMLElement; if (target) kind = target; letter = ''; get<HTMLInputElement>('reference-search').value = ''; clear(); render(); dialog.showModal();
      if (target) {
        edit();
        if (passage) { draft!.passageId = passageId!; draft!.quote = passage.node.textContent.slice(0, 2000); source(); }
        else linkSelection();
        dirty = false; get('reference-status').textContent = ''; get('reference-name').focus();
      }
    },
    async openRecord(id: string) { const record = records.find(r => r.id === id); if (!record || !await leave()) return; if (!dialog.open) returnFocus = document.activeElement as HTMLElement; kind = record.kind; letter = ''; get<HTMLInputElement>('reference-search').value = ''; edit(record); if (!dialog.open) dialog.showModal(); get('reference-name').focus(); },
    async create(target: ReferenceKind, name: string) { if (!await leave()) return; kind = target; edit(); const doc = options.document(), anchor = doc.anchor(); if (anchor) draftOccurrence = { document: doc, anchorId: anchor.id }; get<HTMLInputElement>('reference-name').value = name.slice(0, 120); linkSelection(); changed(); if (!dialog.open) dialog.showModal(); get('reference-name').focus(); },
    bookmarks: () => records.filter(r => r.kind === 'bookmark'), jump };
}
