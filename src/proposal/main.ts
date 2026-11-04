import { EditorView, Decoration, DecorationSet } from 'prosemirror-view';
import { Plugin, TextSelection } from 'prosemirror-state';
import { keymap } from 'prosemirror-keymap';
import { toggleMark, setBlockType } from 'prosemirror-commands';
import { undo, redo } from 'prosemirror-history';
import { StudioDocument, schema, insertLineBreak } from '../editor/document.ts';
import type { PassageSnapshot } from '../editor/document.ts';
import { passageView, newPassage } from '../editor/passages.ts';
import { initialData, newStory, opening, sampleReply } from './fixtures.ts';
import { commitDraft, draftConflict, persistProposal, readProposal } from './store.ts';
import type { Category, Draft, ProposalData, Reference } from './store.ts';
import '@fontsource/libre-baskerville/latin-400.css';
import '@fontsource/libre-baskerville/latin-400-italic.css';
import '@fontsource/libre-baskerville/latin-700.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-600.css';
import './style.css';
import sharedNib from './shared-nib.svg?raw';
const nib = (place: string) => sharedNib.replaceAll('shared-nib-cutout', `shared-nib-${place}`);

const icons: Record<string, string> = {
  book: '<path d="M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', arrow: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m12 5-7 7 7 7M5 12h15"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',
  focus: '<path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/>',
  note: '<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h5"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const icon = (name: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] ?? icons.arrow}</svg>`;
const button = (id: string, label: string, glyph?: string, cls = '') => `<button id="${id}" class="${cls}">${glyph ? icon(glyph) : ''}${label}</button>`;
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const on = (id: string, fn: () => void) => { $(id).onclick = fn; };
const categories: { id: Category; title: string; singular: string; group: string }[] = [
  { id: 'character', title: 'Characters', singular: 'Character', group: 'Story World' },
  { id: 'location', title: 'Locations', singular: 'Location', group: '' },
  { id: 'lore', title: 'Lore', singular: 'Lore', group: '' },
  { id: 'plot', title: 'Plot Threads', singular: 'Plot Thread', group: '' },
  { id: 'note', title: 'Pinned Notes', singular: 'Note', group: 'Your Notebook' },
  { id: 'annotation', title: 'Annotations', singular: 'Annotation', group: '' },
  { id: 'bookmark', title: 'Bookmarks', singular: 'Bookmark', group: '' },
  { id: 'direction', title: 'Writing Directions', singular: 'Direction', group: 'AI Collaboration' },
  { id: 'memory', title: 'Story Memory', singular: 'Memory', group: '' },
];
let data: ProposalData;
try { data = readProposal(localStorage) ?? initialData(); }
catch (error) {
  document.getElementById('proposal')!.textContent = `${(error as Error).message} The saved preview was not overwritten.`;
  throw error;
}
let story = data.stories.find(s => s.id === data.current)!;
let doc: StudioDocument;
let editor: EditorView;
let xrayed = false, automatic = true, paused = false, focused = false;
let category: Category = 'character', selectedId = '', activeDraft: Draft | undefined;
let generation: ReturnType<typeof setInterval> | undefined;
let currentGeneration = '', page: 'studio' | 'reference' | 'stories' = 'studio';
let manuscriptScroll = 0, savedSelection: { from: number; to: number } | undefined;
let returnRecord = '';
let storageFailure = false;
let toastTimer: ReturnType<typeof setTimeout>;
let dialogReturn: HTMLElement | null = null;

$('proposal').innerHTML = `
  <header class="studio-header">
    <div class="brand"><span class="brand-mark" aria-hidden="true">${nib('header')}</span><span>VoltaScribe</span></div><span class="header-divider"></span>
    ${button('stories-open', 'Stories', 'book')}<span class="muted">/</span>${button('header-title', escape(story.title), undefined, 'project-switch')}
    <span class="spacer"></span><span class="proposal-caption">Final Design Proposal 2.5</span>
    <div class="segmented" aria-label="Appearance"><button id="midnight">Midnight</button><button id="paper">Paper</button></div>
    <button id="settings" aria-label="Settings">${icon('settings')}</button>
  </header>
  <div id="error-banner" role="alert" hidden>Preview data could not be saved. Keep this window open. <button id="retry-save">Retry Save</button><button id="rescue">Download Preview Data</button></div>
  <section id="studio" class="view" aria-label="Writing Studio">
    <nav class="studio-tools" aria-label="Writing tools">
      ${button('navigator-toggle', 'Manuscript', 'panel')} ${button('insert', 'Insert', 'plus')} ${button('format-toggle', 'Aa · Formatting')}
      <span class="spacer"></span>${button('xray', 'X-Ray', 'eye')}${button('focus', 'Focus', 'focus')}${button('notes-toggle', 'Story Notes', 'note')}${button('reference-open', 'Story Reference', 'book')}
    </nav>
    <div class="studio-body">
      <aside id="navigator" class="side-panel" hidden><div class="panel-title row spread">Manuscript<button id="navigator-close" aria-label="Close Manuscript">${icon('close')}</button></div><span class="eyebrow">Current Story</span><div id="outline"></div><section><button id="new-story" class="link">＋ New Story</button><button id="export-open" class="link">Export Manuscript…</button><button id="backup-open" class="link">Story Backup…</button></section></aside>
      <main class="writing-column">
        <div id="formatting" class="format-bar" hidden aria-label="Text formatting"><button data-mark="strong" aria-label="Bold"><b>B</b></button><button data-mark="em" aria-label="Italic"><i>I</i></button><button data-mark="underline" aria-label="Underline"><u>U</u></button><button data-mark="strike" aria-label="Strikethrough"><s>S</s></button>${button('undo', 'Undo')}${button('redo', 'Redo')}<select id="style" aria-label="Change paragraph style"><option value="paragraph">Body Text</option><option value="chapter">Chapter Heading</option><option value="scene">Scene Heading</option></select>${button('find-toggle', 'Find & Replace', 'search')}</div>
        <div id="find-bar" class="search-bar" hidden><input id="find-query" placeholder="Find in manuscript" aria-label="Find in manuscript"><input id="replace-text" placeholder="Replace with" aria-label="Replace with">${button('find-next','Next')}${button('replace-one','Replace')}${button('replace-all','Replace All')}<small id="find-count"></small><button id="find-close" aria-label="Close Find & Replace">${icon('close')}</button></div>
        <div id="paper-scroll" class="paper-scroll"><div class="manuscript-meta"><div><span class="eyebrow">Story Title</span><button id="rename" class="title-action"><h1 id="manuscript-title"></h1></button><span id="location" class="location">Opening scene</span></div><span class="spacer"></span><span id="chapter-count" class="small"></span></div><div id="editor"></div></div>
        <div id="selection-tools" class="selection-bar" hidden aria-label="Selected text tools"><span id="selection-label" class="small"></span>${button('revise-selection','Revise Selection')}${button('pin-note','Pin Note')}${button('link-reference','Link Reference')}${button('selection-direction','Writing Directions')}</div>
        <div class="handoff"><div class="handoff-state"><strong id="writing-status" role="status">Your turn. Take your time.</strong><small>Demo partner · Sample responses, no model requests</small></div><button id="handoff-mode" class="mode-button">Automatic</button><button id="pause">Pause Automatic</button><button id="stop" hidden>Stop Writing</button>${button('continue','Continue →',undefined,'primary')}</div>
      </main>
      <aside id="notes" class="side-panel" hidden><div class="panel-title row spread">Story Notes<button id="notes-close" aria-label="Close Story Notes">${icon('close')}</button></div><label for="background">Story Background</label><p class="small">Included in writing requests in the full app.</p><textarea id="background" rows="6"></textarea><section><span class="eyebrow">Recent Pinned Notes</span><div id="recent-notes"></div><button id="all-notes" class="link">View All Notes ›</button></section><section><span id="collaboration-summary" class="eyebrow">Roleplay</span><p class="small" id="role-summary"></p><button id="roles" class="link">Manage Characters ›</button></section></aside>
    </div>
  </section>
  <section id="reference" class="view" hidden aria-label="Story Reference">
    <header class="view-header">${button('reference-back','Back to Manuscript','back')}<div><h2>Story Reference</h2><p id="reference-story" class="small"></p></div><span class="spacer"></span>${button('reference-history-back','Back to Character','back')}</header>
    <div class="reference-shell"><nav id="categories" class="reference-categories" aria-label="Reference categories"></nav>
      <section class="record-browser"><h3 id="category-title"></h3><input id="record-search" type="search" aria-label="Search reference records" placeholder="Search characters…"><div class="record-tools"><select id="record-sort" aria-label="Sort records"><option value="az">Name · A–Z</option><option value="recent">Recently Edited</option></select>${button('record-new','＋ New')}</div><div id="record-list" class="record-list"></div></section>
      <section id="record-detail" class="record-detail" aria-label="Reference detail"></section>
    </div>
  </section>
  <section id="stories" class="view" hidden><header class="view-header">${button('library-back','Back to Manuscript','back')}<div><h2>Your Stories</h2><p class="small">Design preview stories · stored only in this preview</p></div><span class="spacer"></span>${button('library-new','New Story','plus','primary')}</header><div class="library-content"><div class="row wrap"><input id="story-search" type="search" placeholder="Find a story…" aria-label="Search stories"><select id="story-sort" aria-label="Sort stories"><option value="recent">Recently Edited</option><option value="az">Title · A–Z</option></select></div><div id="story-list"></div></div></section>
  <footer class="studio-footer"><span id="word-count"></span><span>Local design preview</span><span class="spacer"></span><span id="save-status" role="status">Saved on this device</span><button id="about-proposal">About VoltaScribe</button></footer>
  <button id="leave-focus" hidden>Exit Focus · Esc</button><div id="toast" hidden role="status"></div>
  <dialog id="modal" aria-labelledby="modal-title"><div class="dialog-heading"><div><span id="modal-eyebrow" class="eyebrow"></span><h2 id="modal-title"></h2></div><button id="modal-close" aria-label="Close dialog">${icon('close')}</button></div><div id="modal-content" class="dialog-content"></div><div id="modal-footer" class="dialog-footer"></div></dialog>`;

function toast(text: string) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500); }
function persist(): boolean {
  try { persistProposal(localStorage, data); storageFailure = false; $('error-banner').hidden = true; $('save-status').textContent = 'Saved on this device'; return true; }
  catch { storageFailure = true; $('error-banner').hidden = false; $('save-status').textContent = 'Not saved · retry or download your work'; return false; }
}
function saveStory() { story.document = doc.serialize(); story.updated = Date.now(); persist(); }
function applyTheme(theme: ProposalData['theme']) { data.theme = theme; document.documentElement.dataset.theme = theme; for (const t of ['midnight','paper']) $(t).setAttribute('aria-pressed',String(t === theme)); persist(); }
function openModal(title: string, content: string, footer = '', eyebrow = '') {
  const modal = $<HTMLDialogElement>('modal');
  if (!modal.open) dialogReturn = document.activeElement as HTMLElement;
  $('modal-title').textContent = title; $('modal-eyebrow').textContent = eyebrow;
  $('modal-content').innerHTML = content; $('modal-footer').innerHTML = footer; $('modal-footer').hidden = !footer;
  if (!modal.open) modal.showModal();
  requestAnimationFrame(() => ($('modal-content').querySelector<HTMLElement>('input:not([type=checkbox]), textarea, button, select') ?? $('modal-close')).focus());
}
function closeModal() { $<HTMLDialogElement>('modal').close(); }
on('modal-close', closeModal);
$<HTMLDialogElement>('modal').addEventListener('close', () => { if (dialogReturn?.isConnected) dialogReturn.focus({preventScroll:true}); });

function configureDocument() {
  const xray = new Plugin({ props: {
    decorations(state) {
      if (!xrayed) return null;
      const marks: Decoration[] = [];
      state.doc.descendants((node, pos) => {
        if (!node.isText) return;
        for (const record of story.records.filter(r => ['character','location','lore'].includes(r.kind))) {
          const name = record.name.split(' ')[0]; let start = node.text!.indexOf(name);
          while (start >= 0) { marks.push(Decoration.inline(pos+start,pos+start+name.length,{class:'entity','data-record':record.id})); start=node.text!.indexOf(name,start+name.length); }
        }
      });
      return DecorationSet.create(state.doc,marks);
    },
    handleClick(_view, _pos, event) {
      const entity = (event.target as HTMLElement).closest<HTMLElement>('[data-record]');
      if (!entity) return false; recordPreview(entity.dataset.record!); return true;
    },
  }});
  doc = StudioDocument.load(story.document,[keymap({
    'Mod-Enter': () => { startGeneration(); return true; },
    'Shift-Enter': insertLineBreak,
    'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo,
    'Mod-b': toggleMark(schema.marks.strong), 'Mod-i': toggleMark(schema.marks.em),
    Enter: state => {
      const s = state.selection;
      if (automatic && !paused && !generation && s.empty && !s.$from.parent.content.size && s.$from.end() === state.doc.content.size - 1 && state.doc.textContent.trim()) { startGeneration(); return true; }
      return false;
    },
  }),xray]);
  editor?.destroy();
  editor = new EditorView($('editor'),{state:doc.state,dispatchTransaction:doc.dispatch,nodeViews:{
    paragraph:(node)=>passageView(node, id=>paragraphActions(id)),
    heading:(node)=>passageView(node,id=>paragraphActions(id)),
  },attributes:{'aria-label':'Manuscript','spellcheck':'true'}});
  doc.onChange = tr => { editor.updateState(doc.state); if(tr.docChanged) saveStory(); renderEditorState(); };
  doc.onInterrupt = () => stopGeneration();
  $<HTMLTextAreaElement>('background').value = story.background;
  renderEditorState();
}
function renderEditorState() {
  $('manuscript-title').textContent = story.title; $('header-title').textContent=story.title;
  const words=doc.text.trim().split(/\s+/).filter(Boolean).length;
  $('word-count').textContent=`${words.toLocaleString()} words`;
  const selection=doc.state.selection;
  const count=doc.state.doc.textBetween(selection.from,selection.to,' ').trim().split(/\s+/).filter(Boolean).length;
  $('selection-tools').hidden=selection.empty; $('selection-label').textContent=`${count} words selected`;
  $('outline').replaceChildren(); let chapter=0, current='Opening scene';
  doc.state.doc.forEach((node,pos)=>{
    if(node.type.name!=='heading'&&node.type.name!=='horizontal_rule')return;
    const title=node.textContent||'Scene Break'; if(pos<=selection.from)current=title;
    const b=document.createElement('button');b.className='nav-entry';
    b.innerHTML=`<small>${node.type.name==='horizontal_rule'?'Scene Break':node.attrs.level===1?`Chapter ${++chapter}`:'Scene Heading'}</small><span>${escape(title)}</span>`;
    b.onclick=()=>{doc.dispatch(doc.state.tr.setSelection(TextSelection.near(doc.state.doc.resolve(pos+1))).scrollIntoView());editor.focus();};$('outline').append(b);
  });
  if(!$('outline').children.length)$('outline').innerHTML='<p class="small">Your headings will appear here. Use Insert to add a chapter or scene.</p>';
  $('chapter-count').textContent=chapter?`${chapter} chapter${chapter===1?'':'s'}`:'';
  $('location').textContent=`Current Section · ${current}`;
  $<HTMLSelectElement>('style').value=selection.$from.parent.type.name==='heading'?selection.$from.parent.attrs.level===1?'chapter':'scene':'paragraph';
  renderNotes();
}
function togglePanel(id:string,control:string) { $(id).hidden=!$(id).hidden; $(control).setAttribute('aria-expanded',String(!$(id).hidden)); }
function setPage(next:typeof page) {
  if(page==='reference'&&!keepDraft())return;
  if(page==='studio'&&next!=='studio'){manuscriptScroll=$('paper-scroll').scrollTop;savedSelection={from:doc.state.selection.from,to:doc.state.selection.to};}
  page=next;for(const id of ['studio','reference','stories'])$(id).hidden=id!==next;
  if(next==='studio'){requestAnimationFrame(()=>{$('paper-scroll').scrollTop=manuscriptScroll;if(savedSelection){doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc,savedSelection.from,savedSelection.to)));savedSelection=undefined;}editor.focus();});}
  if(next==='reference')renderReference();
  if(next==='stories')renderStories();
}
function renderNotes() {
  $('collaboration-summary').textContent=story.collaboration==='co-writing'?'Co-Writing':'Roleplay';
  $('role-summary').textContent=story.collaboration==='co-writing'?'You and the AI can write any character. Roleplay assignments are kept for switching back.':story.records.filter(r=>r.kind==='character'&&r.control!=='unassigned').map(r=>`${r.control==='human'?'You':'AI'} · ${r.name}`).join(' / ')||'Characters can emerge as you write.';
  $('recent-notes').innerHTML='';
  for(const r of story.records.filter(r=>r.kind==='note').sort((a,b)=>b.updated-a.updated).slice(0,5)){
    const b=document.createElement('button');b.className='note-entry';b.innerHTML=`<strong>${escape(r.name)}</strong><span class="small">${escape(r.text)}</span><time class="small">${new Date(r.updated).toLocaleDateString()}</time>`;b.onclick=()=>openReference('note',r.id);$('recent-notes').append(b);
  }
  if(!$('recent-notes').children.length)$('recent-notes').innerHTML='<p class="small">Select a passage and choose Pin Note to leave yourself a thought.</p>';
}
function startGeneration(){
  if(generation||page!=='studio')return;
  if(!doc.text.trim()){toast('Write an opening first. This preview continues with a sample response.');return;}
  currentGeneration=crypto.randomUUID();doc.begin(currentGeneration);let offset=0;
  $('writing-status').textContent='Demo partner is writing…';$('stop').hidden=false;$<HTMLButtonElement>('continue').disabled=true;
  generation=setInterval(()=>{if(offset>=sampleReply.length){stopGeneration();return;}doc.append(currentGeneration,sampleReply.slice(offset,offset+7));offset+=7;},60);
}
function stopGeneration(){clearInterval(generation);generation=undefined;if(currentGeneration)doc.finish(currentGeneration);currentGeneration='';$('stop').hidden=true;$<HTMLButtonElement>('continue').disabled=false;$('writing-status').textContent='Your turn. Sample contribution kept.';saveStory();}
function renameStory(){openModal('Story Title',`<p class="small">This names the story. Chapter and scene headings are separate parts of the manuscript.</p><label>Title<input id="new-title" value="${escape(story.title)}" maxlength="120"></label>`,button('save-title','Save Title',undefined,'primary'));on('save-title',()=>{const value=$<HTMLInputElement>('new-title').value.trim();if(!value)return;story.title=value;saveStory();renderEditorState();closeModal();});}
function insertMenu(){openModal('Insert into Manuscript',`<p class="small">Adds a new block at the cursor. To restyle existing words, use Formatting.</p><div class="stack">${button('insert-chapter','Chapter Heading',undefined,'outline')}${button('insert-scene','Scene Heading',undefined,'outline')}${button('insert-break','Scene Break · * * *',undefined,'outline')}</div>`, '', 'Manuscript Structure');
  for(const kind of ['chapter','scene','break'])on(`insert-${kind}`,()=>{const node=kind==='break'?schema.nodes.horizontal_rule.create(newPassage()):schema.nodes.heading.create({...newPassage(),level:kind==='chapter'?1:2},schema.text(kind==='chapter'?'New Chapter':'New Scene'));doc.dispatch(doc.state.tr.replaceSelectionWith(node).scrollIntoView());closeModal();editor.focus();});
}

// The original editor supplies revision safety and retained versions; only model output is staged here.
let revisionTarget: { anchor?: string; passage?: PassageSnapshot; text: string } | undefined;
function selectionActions(){const a=doc.anchor();if(!a)return;revisionTarget={anchor:a.id,text:a.quote};showRevisionActions(false);}
function paragraphActions(id:string){const p=doc.snapshot(id);if(!p)return;revisionTarget={passage:p,text:p.node.textContent};showRevisionActions(true);}
function showRevisionActions(paragraph:boolean){
  const target=revisionTarget!;
  openModal(paragraph?'Paragraph Actions':'Revise Selection',`<div class="source-card">${escape(target.text)}</div><h3>${paragraph?'Revise This Paragraph':'Revise Selected Text'}</h3><div class="action-grid">${['Rewrite','Expand','Correct Grammar','Polish Wording','Custom Instruction…'].map((s,i)=>button(`revision-${i}`,s,undefined,i===4?'full':'')).join('')}</div><div class="action-section">${button('direction-from-revision',`<span><strong>Writing Directions</strong><small>Guidance for future contributions</small></span>`, 'note')}</div><details class="action-section"><summary>Passage Versions & Details</summary><p class="small">${paragraph?'A completed paragraph action replaces this paragraph and retains the previous version.':'Selection changes are previewed before you accept them.'} This design preview uses a sample alternative.</p><div id="passage-versions"></div></details>`, '',paragraph?`${target.passage!.node.attrs.author==='ai'?'AI':'Human'} Origin`:'Selected Text');
  for(let i=0;i<5;i++)on(`revision-${i}`,()=>previewRevision(['Rewrite','Expand','Correct Grammar','Polish Wording','Custom Instruction'][i],paragraph));
  on('direction-from-revision',()=>{closeModal();createLinked('direction',target.text);});
  if(paragraph){for(const [index,v] of (doc.versions.get(target.passage!.id)??[]).entries()){const b=document.createElement('button');b.textContent=`Restore · ${v.label}`;b.onclick=()=>{if(doc.restore(target.passage!,index)){saveStory();closeModal();toast('Passage version restored.');}else toast('The paragraph changed. Open its actions again.');};$('passage-versions').append(b);}}
  else for(const version of [...doc.rangeRevisions].reverse()) {
    const b=document.createElement('button'); b.textContent=`${version.restored?'Reapply':'Restore original'} · ${version.label}`;
    b.onclick=()=>{if(doc.restoreRange(version.id)){saveStory();closeModal();toast('Selection version restored.');}else toast('That passage has changed since its revision and cannot be safely restored here.');};
    $('passage-versions').append(b);
  }
}
function previewRevision(action:string,paragraph:boolean){
  const original=revisionTarget!.text;
  const supported=original.includes('The rain had stopped before dawn.');
  const replacement=supported?original.replace(opening[0],'The rain stopped before dawn. At the doorway, Mara listened for footsteps on the stairs.'):original;
  openModal(action,`<p class="preview-warning">Design preview · ${supported?'A hand-written sample alternative is shown below.':'No model is connected. Edit the replacement below to try the apply-and-restore flow.'} No AI request is made.</p><div class="source-card"><span class="eyebrow">Current Text</span>${escape(original)}</div>${action==='Custom Instruction'?'<label>Your instruction<input id="custom-instruction" placeholder="For example, make the tone more restrained"></label>':''}<label>${paragraph?'Replacement Paragraph':'Proposed Replacement'}<textarea id="replacement" rows="5">${escape(replacement)}</textarea></label><p class="small">${paragraph?'Completing this demo action applies the replacement directly. The previous paragraph stays in Passage Versions.':'Only this selection changes. You can accept it or leave the manuscript as it is.'}</p>`,`${button('revision-cancel','Keep Original')}${button('revision-accept',paragraph?'Complete Demo Action':'Accept Revision',undefined,'primary')}`,'Revision Preview');
  on('revision-cancel',closeModal);on('revision-accept',()=>{const text=$<HTMLTextAreaElement>('replacement').value;if(!text.trim())return;const target=revisionTarget!;const ok=target.anchor?doc.reviseRange(target.anchor,text,action):doc.revise(target.passage!,text,action);if(!ok){toast('The target changed. Select it again to revise safely.');return;}saveStory();closeModal();toast('Revision applied. Previous text retained.');});
}
function createLinked(kind:Category,quote?:string){
  if(!keepDraft())return;
  const anchor=doc.anchor();
  const record:Reference={id:crypto.randomUUID(),kind,name:'',text:'',control:'unassigned',access:kind==='note'||kind==='annotation'?'private':'context',source:quote??anchor?.quote??'',anchorId:anchor?.id,updated:Date.now()};
  if(kind==='note'){
    openModal('Pin a Note',`<div class="source-card"><span class="eyebrow">Selected Passage</span>${escape(record.source||'No passage selected')}</div><label>Your note<textarea id="pin-text" rows="4" placeholder="Leave a thought for later…"></textarea></label><label>Title <span class="small">suggested as you write · editable</span><input id="pin-title" maxlength="120"></label><p class="purpose">Private Note · Not sent to the AI</p>`,button('pin-save','Pin Note',undefined,'primary'),'Your Notebook');
    let titleEdited=false;$('pin-title').oninput=()=>{titleEdited=true;};$('pin-text').oninput=()=>{if(!titleEdited)$<HTMLInputElement>('pin-title').value=$<HTMLTextAreaElement>('pin-text').value.trim().split(/\s+/).slice(0,7).join(' ');};
    on('pin-save',()=>{record.text=$<HTMLTextAreaElement>('pin-text').value;record.name=$<HTMLInputElement>('pin-title').value.trim()||'Untitled Note';if(!record.text.trim())return;story.records.push(record);saveStory();renderNotes();closeModal();toast('Pinned to Story Reference.');});return;
  }
  record.name=kind==='direction'?'New Writing Direction':record.source.slice(0,60);
  story.drafts[record.id]={value:record,base:null,field:'record-name',start:0,end:record.name.length,scroll:0};persist();openReference(kind,record.id);
}
function recordPreview(id:string){const r=story.records.find(r=>r.id===id);if(!r)return;openModal(r.name,`<div class="source-card"><span class="eyebrow">${categories.find(c=>c.id===r.kind)!.singular} · Name Match</span><p>${escape(r.text)}</p></div><p class="small">X-Ray connects this name to its reference sheet. A name match does not confirm the information in the sheet.</p>`,button('open-sheet','Open Reference Sheet',undefined,'primary'),'X-Ray');on('open-sheet',()=>{closeModal();openReference(r.kind,r.id);});}

function openReference(kind:Category='character',id=''){
  if(!keepDraft())return;category=kind;selectedId=id;$<HTMLInputElement>('record-search').value='';setPage('reference');
}
function captureDraft(): Draft | undefined {
  if(!activeDraft||!$('record-name'))return activeDraft;
  const value=activeDraft.value;value.name=$<HTMLInputElement>('record-name').value;value.text=$<HTMLTextAreaElement>('record-text').value;
  if($('record-control'))value.control=$<HTMLSelectElement>('record-control').value as Reference['control'];
  if($('record-access'))value.access=$<HTMLSelectElement>('record-access').value as Reference['access'];
  const focus=document.activeElement;
  if(focus instanceof HTMLInputElement||focus instanceof HTMLTextAreaElement){if(focus.id.startsWith('record-')){activeDraft.field=focus.id;activeDraft.start=focus.selectionStart??0;activeDraft.end=focus.selectionEnd??0;}}
  activeDraft.scroll=$('record-scroll').scrollTop;
  return activeDraft;
}
function isDirty(draft:Draft){return JSON.stringify(draft.value)!==JSON.stringify(draft.base);}
function keepDraft():boolean{
  const draft=captureDraft();if(!draft)return !storageFailure||persist();
  if(isDirty(draft))story.drafts[draft.value.id]=structuredClone(draft);
  else delete story.drafts[draft.value.id];
  return persist();
}
function renderReference(){
  $('reference-story').textContent=story.title;$('reference-history-back').hidden=!returnRecord;
  $('categories').innerHTML=categories.map(c=>`${c.group?`<span class="eyebrow">${c.group}</span>`:''}<button data-category="${c.id}" aria-pressed="${category===c.id}">${c.title}<span class="count">${story.records.filter(r=>r.kind===c.id).length}</span></button>`).join('')+`<span class="eyebrow">Discovery</span><button id="discovery-open">Review & Scan ${icon('arrow')}</button>`;
  $('categories').querySelectorAll<HTMLButtonElement>('[data-category]').forEach(b=>{b.onclick=()=>{if(!keepDraft())return;category=b.dataset.category as Category;selectedId='';activeDraft=undefined;returnRecord='';$<HTMLInputElement>('record-search').value='';renderReference();};});
  on('discovery-open',showDiscovery);
  if(!$('category-compact')) {
    const label=document.createElement('label');label.id='category-compact';label.className='category-compact';label.innerHTML=`<span class="small">Browse</span><select id="category-select" aria-label="Reference category">${categories.map(c=>`<option value="${c.id}">${c.title}</option>`).join('')}<option value="discovery">Discovery · Review & Scan</option></select>`;
    $('categories').after(label);
    $('category-select').onchange=()=>{const next=$<HTMLSelectElement>('category-select').value;if(!keepDraft()){$<HTMLSelectElement>('category-select').value=category;return;}if(next==='discovery'){showDiscovery();$<HTMLSelectElement>('category-select').value=category;return;}category=next as Category;selectedId='';activeDraft=undefined;returnRecord='';$<HTMLInputElement>('record-search').value='';renderReference();};
  }
  $<HTMLSelectElement>('category-select').value=category;
  $('category-title').textContent=categories.find(c=>c.id===category)!.title;
  $<HTMLInputElement>('record-search').placeholder=`Search ${categories.find(c=>c.id===category)!.title.toLowerCase()}…`;
  renderRecordList();renderRecord();
}
function renderRecordList(){
  const query=$<HTMLInputElement>('record-search').value.toLowerCase();
  const all=new Map(story.records.map(r=>[r.id,r]));for(const draft of Object.values(story.drafts))all.set(draft.value.id,draft.value);
  const records=[...all.values()].filter(r=>r.kind===category&&`${r.name} ${r.text}`.toLowerCase().includes(query));
  records.sort((a,b)=>$<HTMLSelectElement>('record-sort').value==='recent'?b.updated-a.updated:a.name.localeCompare(b.name));
  $('record-list').replaceChildren();
  for(const r of records){const b=document.createElement('button');b.className=`record-entry${selectedId===r.id?' selected':''}`;b.setAttribute('aria-pressed',String(selectedId===r.id));b.innerHTML=`<strong>${escape(r.name||'Untitled Draft')}</strong><p>${escape(r.text||'No details yet.')}</p>${story.drafts[r.id]?'<span class="draft-label">Draft kept on this device</span>':`<small>${r.kind==='character'?r.control==='human'?'You control':r.control==='ai'?'AI controls':'Supporting character':r.access==='private'?'Private':'Available as AI Context'}</small>`}`;b.onclick=()=>{if(!keepDraft())return;selectedId=r.id;renderRecordList();renderRecord();};$('record-list').append(b);}
  if(!records.length)$('record-list').innerHTML='<p class="small">No matching records. Add one, or try a different search.</p>';
}
function renderRecord(){
  activeDraft=undefined;const saved=story.records.find(r=>r.id===selectedId);const kept=story.drafts[selectedId];
  $('reference').classList.toggle('has-record',!!saved||!!kept);
  if(!saved&&!kept){$('record-detail').innerHTML='<div class="empty"><span class="eyebrow">A Place for Every Detail</span><h2>Keep your story close.</h2><p class="small">Choose a record to explore its details, or create one. Unfinished edits stay with each record when you move around.</p></div>';return;}
  activeDraft=kept?structuredClone(kept):{value:structuredClone(saved!),base:structuredClone(saved!),field:'',start:0,end:0,scroll:0};
  const r=activeDraft.value;
  $('record-detail').innerHTML=`<div id="record-scroll" class="record-form-scroll"><span class="eyebrow">${categories.find(c=>c.id===r.kind)!.singular}</span><h2>${escape(r.name||'New Record')}</h2><p class="purpose">${r.access==='private'?'Private · Not sent to the AI':'Available as AI Context · Saved records only'}</p>${r.source?`<div class="source-card"><span class="eyebrow">Source Passage</span>${escape(r.source)}${r.anchorId?'<br><button id="source-jump" class="link">Go to Passage ›</button>':''}</div>`:''}<label>Name or Title<input id="record-name" value="${escape(r.name)}" maxlength="120"></label>${r.kind==='character'?`<label>Controlled By<select id="record-control"><option value="unassigned">Unassigned · Supporting Character</option><option value="human">You</option><option value="ai">AI</option></select></label><p class="small">${story.collaboration==='co-writing'?'Co-Writing is active. This assignment is kept for Roleplay; both writers can write this character.':'Ownership guides Roleplay. It does not set first- or third-person narration.'}</p>`:''}<label>${r.kind==='character'?'Biography & Character Notes':r.kind==='memory'?'What Is Known':r.kind==='direction'?'Guidance for the AI':'Notes'}<textarea id="record-text" rows="7">${escape(r.text)}</textarea></label>${r.kind==='memory'?`<label>AI Access<select id="record-access"><option value="context">Available as AI Context</option><option value="private">Author Only</option></select></label><p class="small">AI access is separate from character knowledge. It cannot conceal information already in the prose.</p>`:''}${r.kind==='character'?`<details open><summary>Knowledge & Secrets</summary><p class="small">Open a related memory without losing this biography’s unfinished edits.</p><div id="related-memories"></div><button id="new-memory" class="link">＋ Add a Memory</button></details>`:''}</div><div class="form-footer"><span id="draft-state" class="small" role="status">${kept?'Draft restored · not yet applied to the saved record':'No unsaved changes'}</span>${button('discard-draft','Discard Changes')}${button('record-save','Save Changes',undefined,'primary')}</div>`;
  if($('record-control'))$<HTMLSelectElement>('record-control').value=r.control;
  if($('record-access'))$<HTMLSelectElement>('record-access').value=r.access;
  const back=document.createElement('button');back.className='record-list-back';back.textContent='‹ Back to Records';back.onclick=()=>{if(!keepDraft())return;selectedId='';renderReference();};$('record-detail').prepend(back);
  if(r.kind==='character') {
    const name=$('record-name').closest('label')!, control=$('record-control').closest('label')!;
    const identity=document.createElement('div');identity.className='two-fields';name.before(identity);identity.append(name,control);
    const source=$('record-scroll').querySelector('.source-card');
    if(source){const details=document.createElement('details');details.innerHTML='<summary>Source Passage</summary>';details.append(source);$('record-scroll').append(details);}
  }
  for(const id of ['record-name','record-text','record-control','record-access'])if($(id))$(id).addEventListener('input',()=>{const success=keepDraft();$('draft-state').textContent=success?'Draft kept locally · not applied to the saved record':'Draft not saved · retry before leaving';renderRecordList();});
  for(const id of ['record-name','record-text']) {
    const field=$(id) as HTMLInputElement | HTMLTextAreaElement;
    field.addEventListener('select',()=>{if(activeDraft){activeDraft.field=id;activeDraft.start=field.selectionStart??0;activeDraft.end=field.selectionEnd??0;keepDraft();}});
    field.addEventListener('keyup',()=>{keepDraft();});
  }
  $('record-scroll').addEventListener('focusout',()=>{keepDraft();});
  on('record-save',saveReference);on('discard-draft',discardDraft);
  if($('source-jump'))on('source-jump',()=>{const range=r.anchorId&&doc.range(r.anchorId);if(!range){toast('The source changed. The original quote is still kept here.');return;}if(!keepDraft())return;savedSelection={from:range.from,to:range.to};setPage('studio');requestAnimationFrame(()=>doc.dispatch(doc.state.tr.scrollIntoView()));});
  if(r.kind==='character'){
    for(const memory of story.records.filter(m=>m.related===r.id)){const b=document.createElement('button');b.className='related-record';b.innerHTML=`<span>${escape(memory.name)}</span>${icon('arrow')}`;b.onclick=()=>{if(!keepDraft())return;returnRecord=r.id;openReference('memory',memory.id);};$('related-memories').append(b);}
    if(!$('related-memories').children.length)$('related-memories').innerHTML='<p class="small">No linked memories yet.</p>';
    on('new-memory',()=>{if(!keepDraft())return;returnRecord=r.id;newRecord('memory',r.id);});
  }
  requestAnimationFrame(()=>{if(!activeDraft||activeDraft.value.id!==r.id)return;$('record-scroll').scrollTop=activeDraft.scroll;const field=$(activeDraft.field);if(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement){field.focus({preventScroll:true});field.setSelectionRange(activeDraft.start,activeDraft.end);}});
}
function newRecord(kind=category,related?:string){if(!keepDraft())return;const value:Reference={id:crypto.randomUUID(),kind,name:'',text:'',control:'unassigned',access:['note','annotation','bookmark'].includes(kind)?'private':'context',source:'',updated:Date.now(),related};story.drafts[value.id]={value,base:null,field:'record-name',start:0,end:0,scroll:0};persist();activeDraft=undefined;category=kind;selectedId=value.id;renderReference();}
function saveReference(){
  const draft=captureDraft();if(!draft)return;if(!draft.value.name.trim()){toast('Give this record a name before saving.');$('record-name').focus();return;}
  if(draftConflict(draft,story.records.find(r=>r.id===draft.value.id))){openModal('The Saved Record Changed','<p>Your draft and the saved version are both preserved. Save this draft as a separate record to compare them.</p>',`${button('conflict-back','Keep Editing')}${button('conflict-copy','Save Draft as Copy',undefined,'primary')}`);on('conflict-back',closeModal);on('conflict-copy',()=>{const copy=structuredClone(draft);copy.value.id=crypto.randomUUID();copy.value.name+=' (draft copy)';copy.base=null;commitDraft(story,copy);if(persist()){closeModal();selectedId=copy.value.id;renderReference();}});return;}
  const previous=structuredClone(story);commitDraft(story,draft);
  if(!persist()){Object.assign(story,previous);return;}
  activeDraft=undefined;renderReference();renderNotes();toast('Reference saved.');
}
function discardDraft(){if(!activeDraft)return;const id=activeDraft.value.id;openModal('Discard These Changes?','<p>Only this record’s unfinished edits will be removed. Its saved version will remain.</p>',`${button('discard-cancel','Keep Editing')}${button('discard-confirm','Discard Changes',undefined,'danger outline')}`);on('discard-cancel',closeModal);on('discard-confirm',()=>{const prior=story.drafts[id];delete story.drafts[id];if(!persist()){if(prior)story.drafts[id]=prior;return;}activeDraft=undefined;closeModal();renderReference();});}

function renderStories(){
  const query=$<HTMLInputElement>('story-search').value.toLowerCase();
  const stories=data.stories.filter(s=>s.title.toLowerCase().includes(query)).sort((a,b)=>$<HTMLSelectElement>('story-sort').value==='az'?a.title.localeCompare(b.title):b.updated-a.updated);
  $('story-list').replaceChildren();
  for(const s of stories){const row=document.createElement('div');row.className='story-row';row.innerHTML=`<div class="story-info"><h3>${escape(s.title)}</h3><span class="small">${s.id===story.id?'Currently Open · ':''}${new Date(s.updated).toLocaleDateString()} · ${Object.keys(s.drafts).length} kept drafts</span></div><button data-open="${s.id}" class="outline">Open</button><button data-story-menu="${s.id}" aria-label="Actions for ${escape(s.title)}">•••</button>`;row.querySelector<HTMLButtonElement>('[data-open]')!.onclick=()=>loadStory(s.id);row.querySelector<HTMLButtonElement>('[data-story-menu]')!.onclick=()=>storyActions(s.id);$('story-list').append(row);}
  if(!stories.length)$('story-list').innerHTML='<p class="small">No stories match that title.</p>';
}
function loadStory(id:string){if(!keepDraft())return;if(generation)stopGeneration();story=data.stories.find(s=>s.id===id)!;data.current=id;activeDraft=undefined;selectedId='';returnRecord='';savedSelection=undefined;manuscriptScroll=0;configureDocument();persist();setPage('studio');}
function createStory(){if(!keepDraft())return;const next=newStory();data.stories.push(next);persist();loadStory(next.id);editor.focus();}
function storyActions(id:string){const s=data.stories.find(s=>s.id===id)!;openModal(s.title,`<div class="stack">${button('story-copy','Copy to New Story',undefined,'outline')}${button('story-export','Export Manuscript…',undefined,'outline')}${button('story-backup','Story Backup…',undefined,'outline')}${button('story-history','Story History',undefined,'outline')}${button('story-delete','Delete Story…',undefined,'danger outline')}</div>`,'','Story Actions');on('story-copy',()=>{const copy=structuredClone(s);copy.id=crypto.randomUUID();copy.title+=' — Copy';data.stories.push(copy);persist();closeModal();renderStories();});on('story-export',()=>exportWindow(id));on('story-backup',()=>backupWindow(id));on('story-history',()=>{openModal('Story History','<p class="preview-warning">Placement preview. The production app’s saved snapshots will appear here. This design preview keeps the current manuscript and passage versions, but does not create story snapshots.</p>', '',s.title);});on('story-delete',()=>{openModal('Delete This Preview Story?',`<p>Delete “${escape(s.title)}” and its kept drafts from this design preview? Download a preview backup first if you want to keep it.</p>`,`${button('delete-cancel','Keep Story')}${button('delete-confirm','Delete Story',undefined,'danger outline')}`);on('delete-cancel',closeModal);on('delete-confirm',()=>{data.stories=data.stories.filter(r=>r.id!==id);if(!data.stories.length)data.stories.push(newStory());closeModal();if(story.id===id)loadStory(data.stories[0].id);else{persist();renderStories();}});});}
function download(name:string,text:string,type='application/json'){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function backupWindow(id=story.id){const s=data.stories.find(s=>s.id===id)!;openModal('Story Backup',`<p>A readable manuscript export and a restorable project are different things.</p><p class="preview-warning">This preview can download its own local data, including unfinished reference drafts. Its file is design-preview data, not a production VoltaScribe backup.</p>`,button('download-backup','Download Preview Backup',undefined,'primary'),s.title);on('download-backup',()=>download('voltascribe-design-proposal-2.5.json',JSON.stringify({schema:1,theme:data.theme,current:s.id,stories:[s]},null,2)));}
function exportWindow(id=story.id){const s=data.stories.find(s=>s.id===id)!;openModal('Export Manuscript',`<p class="preview-warning">Design preview · Text and Markdown downloads work here. PDF and DOCX layout/export remain in the working app; their proposed controls are shown below.</p><label>Format<select id="export-format"><option value="md">Markdown (.md)</option><option value="txt">Plain Text (.txt)</option><option value="pdf">PDF (.pdf) · Layout Preview Only</option><option value="docx">Word (.docx) · Layout Preview Only</option></select></label><label>Layout Preset<select id="export-preset"><option>Reading Copy</option><option>Submission Manuscript</option><option>Compact</option></select></label><details><summary>Customize Layout · Serif, 12 pt, generous margins</summary><div class="row"><label>Text Size<input type="number" value="12" min="8" max="32"></label><label>Line Spacing<select><option>1.5</option><option>2.0</option><option>1.0</option></select></label></div><p class="small">The full app retains its page size, margins, typeface and paragraph controls here.</p></details>`,button('export-download','Export Markdown',undefined,'primary'),s.title);const update=()=>{const format=$<HTMLSelectElement>('export-format').value;const implemented=['txt','md'].includes(format);$<HTMLButtonElement>('export-download').disabled=!implemented;$('export-download').textContent=implemented?`Export ${format==='md'?'Markdown':'Text'}`:'Layout Preview Only';$('export-preset').closest('label')!.hidden=implemented;};$('export-format').onchange=update;update();on('export-download',()=>{const format=$<HTMLSelectElement>('export-format').value;if(!['txt','md'].includes(format))return;const blocks=s.document.doc.content??[];const text=blocks.map((n:any)=>`${format==='md'&&n.type==='heading'?(n.attrs?.level===1?'## ':'### '):''}${n.type==='horizontal_rule'?'* * *':(n.content??[]).map((t:any)=>t.type==='hard_break'?'\n':t.text??'').join('')}`).join('\n\n');download(`${s.title.replace(/[^\w -]/g,'')}.${format}`,`${format==='md'?'# ':''}${s.title}\n\n${text}`,'text/plain');});}
function showDiscovery(){openModal('Story Discovery',`<p>Build the story’s index without leaving Story Reference.</p><div class="preview-warning">Placement preview. Discovery does not run or send manuscript excerpts in this design preview.</div><div class="source-card"><span class="eyebrow">Analysis Model</span>No model connected in this preview</div><label><input type="checkbox" disabled> Automatically detect in this open story</label><h3>Review Discoveries</h3><p class="small">Source-linked suggestions belong beside Characters, Locations, Lore and Story Memory. Discarded-item diagnostics will stay under Details.</p><div class="row">${button('discovery-references','Reference Sheets')}${button('discovery-memory','Story Memory')}</div>`,'','Story Reference');on('discovery-references',()=>{closeModal();openReference('character');});on('discovery-memory',()=>{closeModal();openReference('memory');});}
const collaborationMarkup = `<span class="eyebrow">This Story</span><h2>Write Together</h2>
  <label>Collaboration Mode<select id="setting-collaboration" aria-describedby="collaboration-explanation"><option value="roleplay">Roleplay</option><option value="co-writing">Co-Writing</option></select></label>
  <p id="collaboration-explanation" class="small"></p>
  <p class="small">Character setup is optional. Start writing and let characters emerge.</p>
  <button id="settings-characters" class="outline">Manage Characters ›</button>
  <p class="preview-warning">Saved for this preview story. Demo responses remain fixed; no AI request is made.</p>`;
function settings(section='writing'){
  const content=section==='writing'?`<span class="eyebrow">This Story</span><h2>Room for Your Voice</h2><p class="small">Continuation behavior is active in the preview. Other AI preferences remain in the working app.</p><label>Handoff<select id="setting-handoff"><option value="auto">Automatic</option><option value="manual">Manual</option></select></label><p class="small">Automatic hands off when you press Enter on an empty final paragraph. Shift+Enter always inserts a line break. Ctrl+Enter continues in either mode.</p><button id="settings-directions" class="outline">Writing Directions ›</button>`:section==='appearance'?`<span class="eyebrow">This Device · Preview Only</span><h2>Make Room to Write</h2><label>Text Size<input id="setting-size" type="range" min="16" max="26" value="18"></label><label>Side Margins<input id="setting-margins" type="range" min="24" max="96" value="48"></label><p class="small">Midnight and Paper stay available in the studio header. These preview sizing adjustments last until reload.</p>`:section==='connection'?`<span class="eyebrow">This Device</span><h2>Your Writing Partner</h2><p class="preview-warning">No accounts or models are connected to this preview. Continue demonstrates streaming with a fixed, hand-written response.</p><p class="small">The production connection flow will live here: service → account or endpoint → model → readiness. ChatGPT, API, LM Studio and Ollama remain supported by the working app.</p>`:collaborationMarkup;
  openModal('Settings',`<div class="settings-layout"><nav class="settings-nav" aria-label="Settings sections"><span class="eyebrow">This Story</span>${['writing','collaboration'].map(k=>`<button data-settings="${k}" aria-pressed="${section===k}">${k==='writing'?'AI Writing':'Collaboration'}</button>`).join('')}<span class="eyebrow">This Device</span>${['connection','appearance'].map(k=>`<button data-settings="${k}" aria-pressed="${section===k}">${k==='connection'?'AI Connection':'Appearance'}</button>`).join('')}</nav><section>${content}</section></div>`,button('settings-done','Done',undefined,'primary'));
  $('modal-content').querySelectorAll<HTMLButtonElement>('[data-settings]').forEach(b=>{b.onclick=()=>settings(b.dataset.settings);});on('settings-done',closeModal);
  if($('setting-handoff')){$<HTMLSelectElement>('setting-handoff').value=automatic?'auto':'manual';$('setting-handoff').onchange=()=>{automatic=$<HTMLSelectElement>('setting-handoff').value==='auto';updateHandoff();};on('settings-directions',()=>{closeModal();openReference('direction');});}
  if($('settings-characters'))on('settings-characters',()=>{closeModal();openReference('character');});
  if($('setting-collaboration')) {
    const select=$<HTMLSelectElement>('setting-collaboration');select.value=story.collaboration;
    const explain=()=>{$('collaboration-explanation').textContent=story.collaboration==='roleplay'
      ? 'You control your characters; the AI writes its own characters and supporting cast. Your characters’ dialogue, choices and private thoughts stay yours.'
      : 'You and the AI share authorship of the whole story, including any character’s dialogue, actions and thoughts. Roleplay assignments are kept for when you switch back.';};
    explain();
    select.onchange=()=>{story.collaboration=select.value as typeof story.collaboration;saveStory();renderNotes();explain();
      if(page==='reference'&&keepDraft())renderRecord();
    };
  }
  if($('setting-size')){$('setting-size').oninput=()=>{editor.dom.style.fontSize=`${$<HTMLInputElement>('setting-size').value}px`;};$('setting-margins').oninput=()=>{$('paper-scroll').style.paddingInline=`${$<HTMLInputElement>('setting-margins').value}px`;};}
}
function updateHandoff(){$('handoff-mode').textContent=automatic?'Automatic':'Manual';$('pause').hidden=!automatic;$('pause').textContent=paused?'Resume Automatic':'Pause Automatic';$('writing-status').textContent=automatic?paused?'Automatic paused. Continue whenever you’re ready.':'Your turn. Enter on an empty final paragraph hands off.':'Your turn. Continue or Ctrl+Enter when you’re ready.';}
function focusMode(){focused=!focused;$('proposal').classList.toggle('focus-mode',focused);$('leave-focus').hidden=!focused;$('focus').setAttribute('aria-pressed',String(focused));editor.focus();}
function findMatches(){const query=$<HTMLInputElement>('find-query').value.toLowerCase();const matches:{from:number;to:number}[]=[];if(query)doc.state.doc.descendants((node,pos)=>{if(!node.isText)return;let start=node.text!.toLowerCase().indexOf(query);while(start>=0){matches.push({from:pos+start,to:pos+start+query.length});start=node.text!.toLowerCase().indexOf(query,start+query.length);}});$('find-count').textContent=`${matches.length} matches`;return matches;}
function findNext(back=false){const matches=findMatches();if(!matches.length)return;const position=doc.state.selection.from;const match=back?[...matches].reverse().find(m=>m.from<position)??matches.at(-1)!:matches.find(m=>m.from>position)??matches[0];doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc,match.from,match.to)).scrollIntoView());}
function toggleFind(){togglePanel('find-bar','find-toggle');if(!$('find-bar').hidden)$('find-query').focus();}
on('find-toggle',toggleFind);on('find-close',toggleFind);$('find-query').oninput=()=>{findMatches();};
$('find-query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();findNext(e.shiftKey);}if(e.key==='Escape'){e.preventDefault();toggleFind();}};
on('find-next',()=>findNext());on('replace-one',()=>{const s=doc.state.selection;const match=findMatches().find(m=>m.from===s.from&&m.to===s.to);if(!match){findNext();return;}doc.dispatch(doc.state.tr.insertText($<HTMLInputElement>('replace-text').value,s.from,s.to));findMatches();});
on('replace-all',()=>{const matches=findMatches();let tr=doc.state.tr;for(const match of matches.reverse())tr=tr.insertText($<HTMLInputElement>('replace-text').value,match.from,match.to);doc.dispatch(tr);findMatches();toast('Replacements applied. Undo restores them.');});
on('navigator-toggle',()=>togglePanel('navigator','navigator-toggle'));on('navigator-close',()=>togglePanel('navigator','navigator-toggle'));on('notes-toggle',()=>togglePanel('notes','notes-toggle'));on('notes-close',()=>togglePanel('notes','notes-toggle'));on('format-toggle',()=>togglePanel('formatting','format-toggle'));
on('reference-open',()=>openReference());on('reference-back',()=>setPage('studio'));on('reference-history-back',()=>{const id=returnRecord;if(!keepDraft())return;returnRecord='';openReference('character',id);});
on('stories-open',()=>setPage('stories'));on('library-back',()=>setPage('studio'));on('header-title',renameStory);on('rename',renameStory);on('new-story',createStory);on('library-new',createStory);on('insert',insertMenu);
on('midnight',()=>applyTheme('midnight'));on('paper',()=>applyTheme('paper'));on('focus',focusMode);on('leave-focus',focusMode);on('settings',()=>settings());
on('xray',()=>{xrayed=!xrayed;$('xray').setAttribute('aria-pressed',String(xrayed));doc.dispatch(doc.state.tr);toast(xrayed?'X-Ray on. Select an underlined name to open its sheet.':'X-Ray hidden.');});
on('continue',startGeneration);on('stop',stopGeneration);on('handoff-mode',()=>{automatic=!automatic;updateHandoff();});on('pause',()=>{paused=!paused;updateHandoff();});
const partner=document.createElement('button');partner.className='partner-link';partner.textContent='Demo Partner · Sample Responses ›';partner.setAttribute('aria-haspopup','dialog');
partner.onclick=()=>{
  openModal('Writing Partner',`<p class="preview-warning">Demo responses are staged. No provider requests are made.</p><div class="stack">${button('partner-writing','AI Writing',undefined,'outline')}${button('partner-activity','AI Activity',undefined,'outline')}${button('partner-connection','Change Connection',undefined,'outline')}</div>`);
  on('partner-writing',()=>settings('writing'));on('partner-connection',()=>settings('connection'));
  on('partner-activity',()=>openModal('AI Activity','<p class="preview-warning">Placement preview. No model requests have been made here.</p><p class="small">The working app’s contribution records, reasoning summaries where provided, and Context Used details will live here. Passage Versions stay beside the text; Story History stays with each story.</p>'));
};
document.querySelector('.handoff-state small')!.replaceWith(partner);
on('revise-selection',selectionActions);on('pin-note',()=>createLinked('note'));on('selection-direction',()=>createLinked('direction'));on('link-reference',()=>{const a=doc.anchor();if(!a)return;openModal('Link Selected Text',`<div class="source-card">${escape(a.quote)}</div><label>Reference Sheet<select id="link-record">${story.records.map(r=>`<option value="${r.id}">${escape(r.name)}</option>`).join('')}</select></label>`,button('link-save','Link Passage',undefined,'primary'));on('link-save',()=>{const r=story.records.find(r=>r.id===$<HTMLSelectElement>('link-record').value);if(!r)return;r.anchorId=a.id;r.source=a.quote;saveStory();closeModal();toast('Passage linked to reference sheet.');});});
on('all-notes',()=>openReference('note'));on('roles',()=>openReference('character'));on('record-new',()=>newRecord());$('record-search').oninput=renderRecordList;$('record-sort').onchange=renderRecordList;$('story-search').oninput=renderStories;$('story-sort').onchange=renderStories;
$('background').oninput=()=>{story.background=$<HTMLTextAreaElement>('background').value;saveStory();};
on('undo',()=>{undo(doc.state,doc.dispatch);editor.focus();});on('redo',()=>{redo(doc.state,doc.dispatch);editor.focus();});
document.querySelectorAll<HTMLButtonElement>('[data-mark]').forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>{toggleMark(schema.marks[b.dataset.mark!])(doc.state,doc.dispatch);editor.focus();};});
$('style').onchange=()=>{const value=$<HTMLSelectElement>('style').value;setBlockType(value==='paragraph'?schema.nodes.paragraph:schema.nodes.heading,value==='paragraph'?undefined:{level:value==='chapter'?1:2})(doc.state,doc.dispatch);editor.focus();};
on('export-open',()=>exportWindow());on('backup-open',()=>backupWindow());on('retry-save',()=>{if(keepDraft())toast('Preview data saved.');});on('rescue',()=>download('voltascribe-proposal-recovery.json',JSON.stringify(data,null,2)));
on('about-proposal',()=>openModal('VoltaScribe',`<div class="about-brand-mark">${nib('about')}</div><p>A collaborative writing studio</p><p class="small">by HyperDoughnut Labs</p><p class="eyebrow">Final Design Proposal 2.5</p><p class="small">Try writing, selecting a sentence, Pin Note, paragraph actions, X-Ray, and the Story Reference workspace. Start a biography, open a related memory, and return. Drafts stay separate from saved records and survive restarting this preview.</p><p class="preview-warning">This is an isolated interaction prototype. It uses fictional sample material and staged AI output. It never calls an AI provider or changes production stories. Connection, Discovery, PDF/DOCX, and story-history screens indicate their preview limitations.</p><p class="small">Prototype Markdown export preserves headings, breaks and text. Full rich-text export and production data migrations belong to the implementation pass after design review.</p><details><summary>About &amp; Support</summary><p>Independently developed by HyperDoughnut Labs, with AI-assisted software implementation. Developer contact: hyperdoughnutlabs@protonmail.com</p><p>VoltaScribe is provided free of charge. You retain ownership of your original writing. Support is strictly best effort; responses, fixes, and resolution timelines are not guaranteed.</p><p>The source code remains private. Free access does not grant permission to redistribute the installer or source code; those permissions remain reserved unless explicitly granted.</p></details>`,button('proposal-done','Back to Writing',undefined,'primary')));
$('modal').addEventListener('click',e=>{if((e.target as HTMLElement).closest('#proposal-done'))closeModal();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focused&&!$<HTMLDialogElement>('modal').open){focusMode();return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&page==='studio'&&!$<HTMLDialogElement>('modal').open){e.preventDefault();$('formatting').hidden=false;if($('find-bar').hidden)toggleFind();else $('find-query').focus();}});
window.addEventListener('beforeunload',e=>{if(!keepDraft()){e.preventDefault();e.returnValue='';}});
window.desktop?.onClose(async()=>({ok:keepDraft(),error:storageFailure?'The design preview could not save. Retry or download the preview data before closing.':undefined}));
window.desktop?.onEdit(action=>{if(!editor.hasFocus())return false;return (action==='undo'?undo:redo)(doc.state,doc.dispatch);});
window.desktop?.onExport(()=>exportWindow());
window.desktop?.onHelp(()=>{$('about-proposal').click();});
configureDocument();applyTheme(data.theme);updateHandoff();
