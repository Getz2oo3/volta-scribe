import { saveDownload } from './desktop.ts';
import { paneResize } from './pane-resize.ts';
import { RecordDrafts, draftPosition, restoreDraftPosition } from './record-drafts.ts';
import { TextSelection } from 'prosemirror-state';
import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { confirmAction } from './confirm.ts';
import { referenceCategories, referenceIndex, indexLetter } from './reference-index.ts';
import type { ReferenceKind } from './reference-index.ts';
import { noteTimestamp, referenceQuote } from './notes.ts';
import { applyDiscoveries, discoveryLabel, discoveryStale, mergeDiscovery, visibleReference } from './discovery.ts';
import type { DiscoveryCandidate } from './discovery.ts';
export const referencesMarkup = `<dialog id="references" class="studio-dialog" aria-labelledby="references-title">
  <header><h2 id="references-title">Story Reference</h2><div class="reference-header-actions"><button id="reference-memory-open" aria-haspopup="dialog" aria-controls="memory-dialog">Story Memory ↗</button><button id="references-close" aria-label="Back to manuscript">Back to Manuscript</button><button id="references-dismiss" class="dialog-close" aria-label="Close Story Reference" title="Close Story Reference">×</button></div></header>
  <div class="reference-tabs" role="tablist" aria-label="Reference categories">${referenceCategories.map((c, i) => `<button id="reference-tab-${c.kind}" role="tab" aria-selected="${i === 0}" aria-controls="reference-panel" tabindex="${i === 0 ? 0 : -1}" data-kind="${c.kind}">${c.title}<span class="category-count"></span></button>`).join('')}</div>
  <div class="dialog-body" id="reference-panel" role="tabpanel" aria-labelledby="reference-tab-character">
    <div class="reference-toolbar"><label>Search <input id="reference-search" type="search" placeholder="Search characters" aria-label="Search references"></label><label>Sort <select id="reference-sort"><option value="az">Name · A–Z</option><option value="za">Name · Z–A</option></select></label><button id="reference-new" class="primary">New character</button></div>
    <div class="reference-filter-row"><div id="reference-index" class="reference-index" aria-label="Alphabetical index"></div><label class="small"><input id="reference-dismissed" type="checkbox"> Show dismissed / merged</label></div><p id="reference-count" class="small" role="status"></p>
    <div class="reference-workspace"><nav id="reference-list" class="reference-list" aria-label="References"></nav>
      <div class="reference-detail"><p id="reference-empty">Select a character to view or edit it, or add a new one.</p>
        <form id="reference-form" hidden><h3 id="reference-form-title"></h3><section id="reference-discovery" class="discovery-evidence" hidden><strong id="reference-discovery-state"></strong><p id="reference-discovery-meta" class="small"></p><blockquote id="reference-discovery-quote"></blockquote><div class="dialog-actions"><button id="reference-discovery-confirm" type="button">Confirm</button><button id="reference-discovery-dismiss" type="button">Dismiss</button></div><details><summary>Merge into an existing sheet</summary><label for="reference-merge-target">Keep this reference</label><select id="reference-merge-target"></select><p class="small">Adds this suggestion’s notes and aliases to the chosen sheet. Its original evidence remains in dismissed / merged records.</p><button id="reference-discovery-merge" type="button">Merge References</button></details></section><p id="reference-timestamp" class="small" hidden></p><label for="reference-name">Name or title</label><input id="reference-name" maxlength="120" required><div id="reference-control-fields" hidden><label for="reference-owner">Character Control</label><select id="reference-owner"><option value="unassigned">Supporting / Unassigned</option><option value="human">Human Controlled</option><option value="ai">AI Controlled</option></select><p class="small">Used in Roleplay. Co-Writing retains assignments without restricting the cast.</p></div><label id="reference-text-label" for="reference-text">Notes</label><textarea id="reference-text" maxlength="10000" rows="7"></textarea>
          <details id="character-memory" hidden></details><div id="reference-alias-fields"><label for="reference-aliases">Aliases <span class="small">one per line</span></label><textarea id="reference-aliases" rows="2" maxlength="12000"></textarea></div>
          <fieldset id="reference-instruction-fields" hidden><legend>When to use this direction</legend><label><input id="reference-enabled" type="checkbox"> Use this direction in AI requests</label><label for="reference-scope">Applies to</label><select id="reference-scope"><option value="passage">Linked passage while present in the request</option><option value="story">Whole story</option></select><p class="small">Passage directions stop applying if their source quote changes or disappears. Private annotations are never sent.</p></fieldset>
          <details class="reference-source-details"><summary>Source passage</summary><p id="reference-source"></p><blockquote id="reference-quote" hidden></blockquote><button id="reference-jump" type="button">Go to passage</button><button id="reference-link" type="button">Link selected passage</button><button id="reference-unlink" type="button">Remove source link</button></details>
        </form>
        <div id="reference-actions" hidden><div class="dialog-actions"><button class="primary" type="submit" form="reference-form">Save Changes</button><button id="reference-discard" type="button">Discard Changes</button><button id="reference-save-copy" type="button" hidden>Save Draft as Copy</button><button id="reference-remove" class="danger-text" type="button">Delete reference</button></div><p id="reference-status" class="small" role="status"></p></div>
      </div>
    </div>
    <p class="reference-help small">Relevant characters, places, lore and plot records can enter writing context. Pinned notes, bookmarks and annotations remain private. Inspect each request in AI Activity → Context Used.</p>
  </div>
</dialog>`;
export function setupReferences(options: { document: () => StudioDocument; changed: () => void; focus: () => void; storyId:()=>string; ownership:(name:string)=>string; setOwnership:(name:string,owner:string)=>void; characterMemory?:(ref:StoryReference,host:HTMLElement)=>void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let records: StoryReference[] = []; let draft: StoryReference | null = null; let kind: ReferenceKind = 'character'; let letter = ''; let dirty = false; let checking = false; let returnFocus: HTMLElement | null;
  let draftOccurrence: { document: StudioDocument; anchorId: string } | undefined;
  const dialog = get<HTMLDialogElement>('references');
  paneResize({container:dialog,before:dialog.querySelector<HTMLElement>('.reference-tabs')!,after:get('reference-panel'),property:'--reference-nav-width',key:'reference-navigation',label:'Resize category navigation',initial:190,min:150,max:320,remaining:600});
  paneResize({container:dialog.querySelector<HTMLElement>('.reference-workspace')!,before:get('reference-list'),after:dialog.querySelector<HTMLElement>('.reference-detail')!,property:'--record-list-width',key:'reference-records',label:'Resize reference list',initial:300,min:180,max:600,remaining:300});
  const category = () => referenceCategories.find(c => c.kind === kind)!;
  const compact=document.createElement('label');compact.className='reference-category-picker';compact.textContent='Category';
  const categorySelect=document.createElement('select');categorySelect.id='reference-category';for(const c of referenceCategories)categorySelect.add(new Option(c.title,c.kind));compact.append(categorySelect);dialog.querySelector('.reference-tabs')!.after(compact);
  categorySelect.onchange=()=>{get('reference-tab-'+categorySelect.value).click();categorySelect.value=kind;};
  const back=document.createElement('button');back.type='button';back.className='back-to-records';back.textContent='← Back to Records';back.onclick=()=>{if(preserve()){dialog.classList.remove('record-detail-open');get('reference-list').querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus();}};dialog.querySelector('.reference-detail')!.prepend(back);
  const identity=document.createElement('div');identity.className='reference-identity';const nameField=document.createElement('div');get('reference-name').before(identity);nameField.append(dialog.querySelector('label[for=reference-name]')!,get('reference-name'));identity.append(nameField,get('reference-control-fields'));

  const drafts = new RecordDrafts<StoryReference>('reference', options.storyId, localStorage,message=>{let alert=get('reference-draft-error');if(!alert){alert=document.createElement('p');alert.id='reference-draft-error';alert.className='draft-error';alert.setAttribute('role','alert');get('references-title').parentElement!.after(alert);}alert.textContent=message;});
  let base:StoryReference|null=null, draftFailed=false;
  function capture() {
    if(!draft)return;
    draft.name=get<HTMLInputElement>('reference-name').value;
    draft.text=get<HTMLTextAreaElement>('reference-text').value;
    draft.aliases=get<HTMLTextAreaElement>('reference-aliases').value.split('\n').map(v=>v.trim()).filter(Boolean);
    draft.enabled=get<HTMLInputElement>('reference-enabled').checked;
    draft.scope=get<HTMLSelectElement>('reference-scope').value as 'story'|'passage';
  }
  const recovery=document.createElement('button');recovery.type='button';recovery.textContent='Download Draft';recovery.hidden=true;get('reference-actions').append(recovery);
  recovery.onclick=()=>{if(!draft)return;capture();void saveDownload(JSON.stringify({format:'voltascribe-form-draft',category:'reference',record:draft},null,2),'VoltaScribe-reference-draft.json');};
  function preserve() {
    if(!dirty||!draft)return !draftFailed;
    if(!options.storyId())options.changed(); // Give a new story its own durable draft scope.
    capture();
    try { drafts.put({value:draft,base,extra:{owner:get<HTMLSelectElement>('reference-owner').value},...draftPosition(get('reference-form'))});draftFailed=false;recovery.hidden=true;get('reference-status').textContent='Draft saved on this device · not yet applied';return true; }
    catch {draftFailed=true;recovery.hidden=false;get('reference-status').textContent='Draft could not be saved. Your edits remain here. Retry before leaving this record.';return false;}
  }
  async function leave() { return !checking&&preserve(); }
  function changed() { dirty=true;preserve(); }
  get('reference-discard').onclick=()=>{void(async()=>{if(!draft||!await confirmAction('Discard draft?','Return to the saved reference. Only this unfinished draft will be removed.','Discard Draft',false))return;try{drafts.remove(draft.id);draftFailed=false;const saved=records.find(r=>r.id===draft!.id);saved?edit(saved):clear();render();}catch{get('reference-status').textContent='Could not discard this draft. Try again.';}})();};
  get('reference-save-copy').onclick=()=>{if(!draft)return;draft={...draft,id:crypto.randomUUID()};base=null;get<HTMLFormElement>('reference-form').requestSubmit();};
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
  function evidence() {
    get('reference-discovery').hidden = !draft?.discovery;
    if (!draft?.discovery) return;
    const d = draft.discovery, stale = discoveryStale(draft, options.document());
    get('reference-discovery-state').textContent = discoveryLabel(draft, options.document());
    get('reference-discovery-meta').textContent = `${d.provider} · ${d.model} · ${new Date(d.time).toLocaleString()}${stale ? '. The analyzed passage changed. Review and relink the current passage before confirming.' : ''}`;
    get('reference-discovery-quote').textContent = referenceQuote(options.document(), draft);
    get<HTMLButtonElement>('reference-discovery-confirm').disabled = stale || d.status === 'confirmed' || d.status === 'merged';
    get<HTMLButtonElement>('reference-discovery-dismiss').disabled = d.status === 'dismissed' || d.status === 'merged';
    const select = get<HTMLSelectElement>('reference-merge-target'); select.replaceChildren(new Option('Choose a reference', ''));
    for (const r of records.filter(r => r.id !== draft!.id && r.kind === draft!.kind && visibleReference(r) && !discoveryStale(r, options.document()))) select.add(new Option(r.name, r.id));
    get<HTMLButtonElement>('reference-discovery-merge').disabled = stale || d.status === 'merged';
  }
  function edit(record?: StoryReference) {
    dialog.classList.add('record-detail-open');
    draftOccurrence = undefined;
    const retained=record?drafts.get(record.id):undefined;
    base=retained?retained.base:(record?structuredClone(records.find(r=>r.id===record.id)??null):null);
    draft = retained ? structuredClone(retained.value) : record ? structuredClone(record) : { id: crypto.randomUUID(), kind, name: '', text: '', passageId: '', quote: '' }; dirty = false;
    dirty=!!retained;draftFailed=false;get('reference-save-copy').hidden=true;
    get('reference-control-fields').hidden=kind!=='character';get<HTMLSelectElement>('reference-owner').value=retained?.extra?.owner??options.ownership(draft.name);
    get('reference-empty').hidden = true; get('reference-form').hidden = false; get('reference-actions').hidden = false;
    get<HTMLInputElement>('reference-name').value = draft.name; get<HTMLTextAreaElement>('reference-text').value = draft.text;
    get<HTMLTextAreaElement>('reference-aliases').value = (draft.aliases ?? []).join('\n');
    get('reference-alias-fields').hidden = !['character', 'location', 'lore', 'plot'].includes(kind);
    get('reference-instruction-fields').hidden = kind !== 'instruction';
    get<HTMLInputElement>('reference-enabled').checked = draft.enabled === true;
    get<HTMLSelectElement>('reference-scope').value = draft.scope ?? 'passage';
    get('reference-form-title').textContent = record ? draft.name : `New ${category().singular}`;
    get('reference-text-label').textContent = category().details; get<HTMLTextAreaElement>('reference-text').placeholder = category().hint;
    get('reference-remove').hidden = !record; get('reference-status').textContent = ''; source(); timestamp(); evidence(); render();
    get('reference-form').scrollTop = 0;
    const sourceDetails=dialog.querySelector<HTMLDetailsElement>('.reference-source-details')!;if(kind==='character')get('character-memory').after(sourceDetails);else get('reference-form').prepend(sourceDetails);sourceDetails.open=['note','annotation','bookmark','instruction'].includes(kind);
    if(retained){get('reference-status').textContent='Restored draft · not yet applied';restoreDraftPosition(get('reference-form'),retained);}
    get('character-memory').hidden=kind!=='character'||!record;
    if(record&&kind==='character') options.characterMemory?.(record,get('character-memory'));
  }
  function clear() { dialog.classList.remove('record-detail-open'); draft = null; dirty = false; get('reference-form').hidden = true; get('reference-actions').hidden = true; get('reference-empty').hidden = false; get('reference-empty').textContent = `Select ${kind === 'annotation' ? 'an' : 'a'} ${category().singular} to view or edit it, or add a new one.`; }
  function jump(id: string) {
    const passage = options.document().passage(id); if (!passage) return;
    if(!preserve())return;dirty = false; const doc = options.document(); doc.dispatch(doc.state.tr.setSelection(TextSelection.near(doc.state.doc.resolve(passage.pos + 1))).scrollIntoView()); dialog.close(); options.focus();
  }
  function render() {
    categorySelect.value=kind;
    dialog.querySelectorAll<HTMLButtonElement>('[role=tab]').forEach(tab => {
      const active = tab.dataset.kind === kind; tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
      tab.querySelector('.category-count')!.textContent = ` ${records.filter(r => r.kind === tab.dataset.kind && visibleReference(r)).length}`;
    });
    get('reference-panel').setAttribute('aria-labelledby', `reference-tab-${kind}`);
    get('reference-new').textContent = `New ${category().singular}`; get<HTMLInputElement>('reference-search').placeholder = `Search ${category().title.toLocaleLowerCase()}`;
    const query = get<HTMLInputElement>('reference-search').value; const sort = get<HTMLSelectElement>('reference-sort').value;
    const displayed=[...records];for(const entry of drafts.all()){if(!displayed.some(r=>r.id===entry.value.id))displayed.push(entry.value);}
    const active = displayed.filter(r => get<HTMLInputElement>('reference-dismissed').checked || visibleReference(r));
    const all = referenceIndex(active, kind, query, sort); const shown = referenceIndex(active, kind, query, sort, letter);
    get('reference-index').replaceChildren();
    for (const value of ['', ...new Set(all.map(r => indexLetter(r.name)).sort((a,b) => a.localeCompare(b)))]) {
      const button = document.createElement('button'); button.textContent = value || 'All'; button.setAttribute('aria-pressed', String(letter === value)); button.setAttribute('aria-label', value ? `Names beginning with ${value}` : 'All names'); button.onclick = () => { letter = value; render(); }; get('reference-index').append(button);
    }
    get('reference-count').textContent = `${shown.length} of ${active.filter(r => r.kind === kind).length} ${category().title.toLocaleLowerCase()}`;
    get('reference-list').replaceChildren();
    for (const r of shown) {
      const button = document.createElement('button'); button.className = 'reference-entry'; button.setAttribute('aria-pressed', String(draft?.id === r.id));
      const name = document.createElement('strong'); name.textContent = r.name; const excerpt = document.createElement('span'); excerpt.textContent = r.text || 'No notes yet';
      button.append(name, excerpt);if(drafts.get(r.id)){const badge=document.createElement('small');badge.className='draft-indicator';badge.textContent='Draft';button.append(badge);}
      if (r.discovery) { const badge = document.createElement('small'); badge.className = 'discovery-badge'; badge.textContent = discoveryLabel(r, options.document()); button.append(badge); }
      if (r.kind === 'note') { const time = document.createElement('time'); time.className = 'small'; time.textContent = noteTimestamp(r); button.append(time); }
      if (r.anchorId || r.passageId) { const linked = document.createElement('small'); linked.textContent = r.anchorId ? options.document().range(r.anchorId) ? 'Linked selection ↗' : 'Source changed' : options.document().passage(r.passageId) ? 'Linked passage ↗' : 'Source removed'; button.append(linked); }
      button.onclick = () => { void (async () => { if (await leave()) edit(r); })(); }; get('reference-list').append(button);
    }
    if (!shown.length) get('reference-list').textContent = records.some(r => r.kind === kind) ? 'No matches. Try another search or choose All in the index.' : `No ${category().title.toLocaleLowerCase()} yet. Add your first one above.`;
  }
  function linkSelection() {
    if (!draft) return;
    const doc = options.document(); const selection = doc.state.selection; const node = selection.$from.parent;
    if (draft.discovery && node.isTextblock && node.textContent.trim()) {
      const anchor = doc.anchor(selection.$from.start(), selection.$from.end())!;
      draft.discovery.sourceAnchorId = anchor.id; draft.discovery.edited = true; draft.discovery.status = 'suggested';
      draft.anchorId = anchor.id; draft.passageId = node.attrs.passageId ?? ''; draft.quote = anchor.quote.slice(0, 2000); evidence(); source(); changed(); return;
    }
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
  get('reference-dismissed').onchange = () => { letter = ''; render(); };
  for (const [id, status] of [['reference-discovery-confirm','confirmed'],['reference-discovery-dismiss','dismissed']] as const) get(id).onclick = () => {
    if (!draft?.discovery) return;
    if (dirty) { get('reference-status').textContent = 'Save your edits before reviewing this discovery.'; return; }
    if (status === 'confirmed' && discoveryStale(draft, options.document())) return;
    const record = records.find(r => r.id === draft!.id)!; record.discovery!.status = status; record.discovery!.edited = true; record.updatedAt = Date.now(); edit(record); options.changed();
  };
  get('reference-discovery-merge').onclick = () => { void (async () => {
    if (!draft?.discovery || checking) return;
    if (dirty) { get('reference-status').textContent = 'Save your edits before merging.'; return; }
    const targetId = get<HTMLSelectElement>('reference-merge-target').value, target = records.find(r => r.id === targetId), id = draft.id;
    if (!target) { get('reference-status').textContent = 'Choose the sheet to keep.'; return; }
    checking = true;
    try { if (await confirmAction('Merge these references?', `Keep “${target.name}” and add this suggestion’s notes and aliases? The original remains available under dismissed / merged.`, 'Merge References', false)) { mergeDiscovery(records, id, targetId, options.document()); options.changed(); edit(target); } }
    catch (error) { get('reference-status').textContent = (error as Error).message; }
    finally { checking = false; }
  })(); };
  get('reference-new').onclick = () => { void (async () => { if (await leave()) { letter = ''; get<HTMLInputElement>('reference-search').value = ''; edit(); get('reference-name').focus(); } })(); };
  get('reference-name').oninput = get('reference-text').oninput = changed;
  get('reference-owner').onchange=changed;
  get('reference-aliases').oninput = get('reference-enabled').onchange = get('reference-scope').onchange = changed;
  get('reference-remove').onclick = () => { void (async () => {
    if (!draft || checking) return; const record = draft; checking = true;
    try { if (await confirmAction('Delete reference?', `Delete “${record.name}” from ${category().title.toLocaleLowerCase()}? The manuscript passage will stay as it is.`, 'Delete reference')) { drafts.remove(record.id); records = records.filter(r => r.id !== record.id); options.changed(); clear(); render(); } }
    finally { checking = false; }
  })(); };
  get<HTMLFormElement>('reference-form').onsubmit = e => {
    e.preventDefault(); if (!draft) return; draft.name = get<HTMLInputElement>('reference-name').value.trim(); draft.text = get<HTMLTextAreaElement>('reference-text').value;
    if (!draft.name) return;
    if(drafts.conflicts(draft.id,records.find(r=>r.id===draft!.id))){get('reference-status').textContent='The saved reference changed while this draft was open. Keep both by saving this draft as a copy, or discard the draft.';get('reference-save-copy').hidden=false;return;}
    draft.aliases = [...new Set(get<HTMLTextAreaElement>('reference-aliases').value.split('\n').map(a => a.trim()).filter(Boolean))];
    if (draft.aliases.length > 100 || draft.aliases.some(a => a.length > 120)) { get('reference-status').textContent = 'Use at most 100 aliases, each up to 120 characters.'; return; }
    draft.enabled = get<HTMLInputElement>('reference-enabled').checked; draft.scope = get<HTMLSelectElement>('reference-scope').value as 'story' | 'passage';
    if (kind === 'instruction' && draft.enabled && draft.scope === 'passage' && !draft.passageId) { get('reference-status').textContent = 'Link a source passage, or choose Whole story.'; return; }
    if (draft.discovery) { draft.discovery.edited = true; draft.updatedAt = Date.now(); }
    const index = records.findIndex(r => r.id === draft!.id);
    if(index>=0&&kind==='character'&&records[index].name!==draft.name) draft.aliases=[...new Set([...draft.aliases,records[index].name])].slice(-100);
    try{drafts.remove(draft.id);}catch{get('reference-status').textContent='Draft storage is unavailable. Retry saving before leaving.';return;}
    if(kind==='character'&&index>=0&&records[index].name!==draft.name)options.setOwnership(records[index].name,'unassigned');
    if(kind==='character')options.setOwnership(draft.name,get<HTMLSelectElement>('reference-owner').value);
    if (index >= 0) records[index] = { ...draft }; else records.push({ ...draft });
    if (draft.kind === 'note') {
      const now = Date.now(); if (index < 0) draft.createdAt = now; draft.updatedAt = now;
      records[index >= 0 ? index : records.length - 1] = { ...draft }; timestamp();
    }
    if (draftOccurrence?.document === options.document() && draftOccurrence.document.range(draftOccurrence.anchorId)) {
      const doc = draftOccurrence.document;
      doc.occurrences = doc.occurrences.filter(o => o.anchorId !== draftOccurrence!.anchorId);
      doc.occurrences.push({ anchorId: draftOccurrence.anchorId, entityId: draft.id }); draftOccurrence = undefined;
    }
    dirty = false;base=structuredClone(draft); options.changed(); get('reference-form-title').textContent = draft.name; get('reference-remove').hidden = false; get('reference-status').textContent = 'Saved with your story'; evidence(); render();
    if(kind==='character'){get('character-memory').hidden=false;options.characterMemory?.(draft,get('character-memory'));}
  };
  async function close() { if (await leave()) { dirty = false; dialog.close(); } }
  get('references-close').onclick = get('references-dismiss').onclick = () => { void close(); }; dialog.oncancel = e => { e.preventDefault(); void close(); }; dialog.onclose = () => returnFocus?.focus({ preventScroll: true });
  window.addEventListener('beforeunload', e => { if (!preserve()) { e.preventDefault(); e.returnValue = ''; } });
  clear(); render();
  return { preserve, rekey:()=>drafts.all(), hasUnsaved: () => dirty, snapshot: () => structuredClone(records), load(value: StoryReference[]) { drafts.reset(); draftFailed=false; records = structuredClone(value); get<HTMLInputElement>('reference-dismissed').checked = false; clear(); render(); },
    discover(anchor: string, candidates: DiscoveryCandidate[], provider: string, model: string) { const added = applyDiscoveries(options.document(), records, anchor, candidates, provider, model); render(); if (added) options.changed(); return added; },
    addNote(note: StoryReference) { if (note.kind !== 'note') throw new Error('Expected a pinned note.'); if (records.length >= 10000) throw new Error('This story has reached its 10,000 reference limit. Remove an unused reference before adding a note.'); records.push({ ...note }); render(); options.changed(); },
    async openCategory(target: ReferenceKind) { if (!await leave()) return; returnFocus = document.activeElement as HTMLElement; kind = target; letter = ''; get<HTMLInputElement>('reference-search').value = ''; clear(); render(); if (!dialog.open) dialog.showModal(); },
    open(target?: 'bookmark' | 'annotation' | 'instruction', passageId?: string) {
      const passage = passageId ? options.document().passage(passageId) : undefined;
      if (passageId && !passage) return;
      if(!preserve())return;returnFocus = document.activeElement as HTMLElement; if (target) kind = target; letter = ''; get<HTMLInputElement>('reference-search').value = ''; clear(); render(); dialog.showModal();
      if (target) {
        edit();
        if (passage) { draft!.passageId = passageId!; draft!.quote = passage.node.textContent.slice(0, 2000); source(); }
        else linkSelection();
        changed(); get('reference-name').focus();
      }
    },
    async openRecord(id: string) { const record = records.find(r => r.id === id)??drafts.get(id)?.value; if (!record || !await leave()) return; if (!dialog.open) returnFocus = document.activeElement as HTMLElement; kind = record.kind; letter = ''; get<HTMLInputElement>('reference-search').value = ''; edit(record); if (!dialog.open) dialog.showModal(); if (record.discovery) { get('reference-discovery-state').tabIndex = -1; get('reference-discovery-state').focus({ preventScroll:true }); } else get('reference-name').focus(); },
    async create(target: ReferenceKind, name: string) { if (!await leave()) return; kind = target; edit(); const doc = options.document(), anchor = doc.anchor(); if (anchor) draftOccurrence = { document: doc, anchorId: anchor.id }; get<HTMLInputElement>('reference-name').value = name.slice(0, 120); linkSelection(); changed(); if (!dialog.open) dialog.showModal(); get('reference-name').focus(); },
    bookmarks: () => records.filter(r => r.kind === 'bookmark'), jump };
}
