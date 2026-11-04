import { saveDownload } from './desktop.ts';
import { paneResize } from './pane-resize.ts';
import { RecordDrafts, draftPosition, restoreDraftPosition } from './record-drafts.ts';
import { TextSelection } from 'prosemirror-state';
import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { applyMemory, characterMemory, knowledgeStates, memoryKinds, memoryPosition, memoryStale, rememberVersion, validateMemoryUpdates } from './continuity.ts';
import type { MemoryCandidate, MemoryRecord } from './continuity.ts';
import { confirmAction } from './confirm.ts';

export const memoryMarkup = `<dialog id="memory-dialog" class="studio-dialog memory-dialog" aria-labelledby="memory-title">
<header><div><span class="eyebrow">Continuity</span><h2 id="memory-title">Story Memory</h2></div><button id="memory-close" aria-label="Close story memory">×</button></header>
<div class="dialog-body"><p id="memory-character" class="small"></p>
<div class="reference-toolbar"><label>Search<input id="memory-search" type="search"></label><label>Show<select id="memory-filter"><option value="">All memory</option>${memoryKinds.map(k=>`<option value="${k}">${k[0].toUpperCase()+k.slice(1)}</option>`).join('')}</select></label><label>Sort<select id="memory-sort"><option value="story">Story order</option><option value="name">Title</option><option value="recent">Recently saved</option></select></label><button id="memory-new" class="primary">Add Memory</button></div>
<label class="check-label small"><input id="memory-dismissed" type="checkbox"> Include dismissed</label>
<div class="reference-workspace"><nav id="memory-list" class="reference-list" aria-label="Story memory entries"></nav><div class="reference-detail"><p id="memory-empty">Select an entry to inspect its evidence, knowledge and AI access.</p>
<form id="memory-form" hidden><section class="discovery-evidence"><strong id="memory-state"></strong><p id="memory-provenance" class="small"></p><blockquote id="memory-source"></blockquote><div class="dialog-actions"><button type="button" id="memory-jump">Go to Source</button><button type="button" id="memory-link">Link Selected Passage</button></div><label class="check-label small"><input id="memory-author" type="checkbox"> Author-established · remove source dependency</label></section>
<label>Title<input id="memory-name" maxlength="120" required></label><div class="memory-grid"><label>Kind<select id="memory-kind">${memoryKinds.map(k=>`<option value="${k}">${k[0].toUpperCase()+k.slice(1)}</option>`).join('')}</select></label><label>Evidence<select id="memory-certainty"><option value="established">Established in story</option><option value="claim">Claim / belief</option><option value="inference">Inference / uncertain</option><option value="plan">Future plan</option></select></label></div>
<label>Description<textarea id="memory-text" rows="4" maxlength="10000" required></textarea></label><label>Related characters <span class="small">one name per line</span><textarea id="memory-characters" rows="2" maxlength="1450"></textarea></label>
<fieldset><legend>Knowledge & Secrets</legend><label>AI access<select id="memory-access"><option value="ai">Available to AI</option><option value="author">Author only</option></select></label><p class="small">AI access does not give every character this knowledge or permission to reveal it. Author only excludes this record; it cannot conceal information written independently in prose or directions, or retract earlier requests.</p><label id="memory-disclosure-label">Disclosure guidance<textarea id="memory-disclosure" rows="2" maxlength="1000" placeholder="Keep concealed unless I direct a reveal."></textarea></label><div id="memory-knowledge"></div><button id="memory-add-knowledge" type="button">Add Character Knowledge</button><p class="small">States apply from the linked story position. “Not told” does not imply “does not know.” Missing knowledge remains unknown.</p></fieldset>
<details><summary>History & updates</summary><label>Supersedes<select id="memory-supersedes"></select></label><p class="small">A confirmed update replaces an earlier record in future context, while retaining it in history. Do not supersede a secret merely to add another character's knowledge.</p><div id="memory-history"></div></details>
</form><div id="memory-actions" hidden class="dialog-actions"><button class="primary" type="submit" form="memory-form">Save & Confirm</button><button id="memory-discard" type="button">Discard Changes</button><button id="memory-save-copy" type="button" hidden>Save Draft as Copy</button><button id="memory-dismiss" class="danger-text">Dismiss</button></div><p id="memory-status" class="small" role="status"></p></div></div>
</div></dialog>`;

export function setupMemory(options:{document:()=>StudioDocument;references:()=>StoryReference[];changed:()=>void;focus:()=>void;canOpen:()=>boolean;storyId:()=>string}) {
  const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
  const dialog=get<HTMLDialogElement>('memory-dialog'); let records:MemoryRecord[]=[], draft:MemoryRecord|undefined, dirty=false, character:StoryReference|undefined;
  paneResize({container:dialog.querySelector<HTMLElement>('.reference-workspace')!,before:get('memory-list'),after:dialog.querySelector<HTMLElement>('.reference-detail')!,property:'--record-list-width',key:'memory-records',label:'Resize memory list',initial:330,min:180,max:650,remaining:320});
  const drafts=new RecordDrafts<MemoryRecord>('memory',options.storyId,localStorage,message=>{let alert=get('memory-draft-error');if(!alert){alert=document.createElement('p');alert.id='memory-draft-error';alert.className='draft-error';alert.setAttribute('role','alert');get('memory-title').parentElement!.after(alert);}alert.textContent=message;});let base:MemoryRecord|null=null,draftFailed=false;
  const names=(s:string)=>[...new Set(s.split('\n').map(n=>n.trim()).filter(Boolean))];
  const label=(m:MemoryRecord)=>memoryStale(m,options.document())?'Source changed · review':`${m.status} · ${m.certainty} · ${m.access==='ai'?'Available to AI':'Author only'}`;
  function list() {
    const query=get<HTMLInputElement>('memory-search').value.toLowerCase(),kind=get<HTMLSelectElement>('memory-filter').value,sort=get<HTMLSelectElement>('memory-sort').value;
    const displayed=[...records];for(const entry of drafts.all())if(!displayed.some(r=>r.id===entry.value.id))displayed.push(entry.value);
    const shown=displayed.filter(m=>(!character||characterMemory(m,character))&&(!kind||m.kind===kind)&&(get<HTMLInputElement>('memory-dismissed').checked||m.status!=='dismissed')&&`${m.title} ${m.text} ${m.characters.join(' ')}`.toLowerCase().includes(query));
    shown.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title):sort==='recent'?b.time-a.time:memoryPosition(a,options.document())-memoryPosition(b,options.document())||a.time-b.time);
    get('memory-list').replaceChildren();
    for(const m of shown) {const button=document.createElement('button');button.className='reference-entry';button.setAttribute('aria-pressed',String(m.id===draft?.id));const title=document.createElement('strong'),meta=document.createElement('small');title.textContent=(drafts.get(m.id)?.value.title||m.title||'Untitled Memory')+(drafts.get(m.id)?' · Draft':'');meta.textContent=`${m.kind} · ${label(m)}`;button.append(title,meta);button.onclick=()=>{void(async()=>{if(await leave()) edit(m);})();};get('memory-list').append(button);}
    if(!shown.length) get('memory-list').textContent='No matching memory yet. Add an entry, or run Story Discovery.';
  }
  function knowledgeRows() {
    get('memory-knowledge').replaceChildren();
    for(const [index,k] of (draft?.knowledge??[]).entries()) {
      const row=document.createElement('div');row.className='knowledge-row';const name=document.createElement('input'),state=document.createElement('select'),remove=document.createElement('button');
      name.value=k.character;name.maxLength=120;name.placeholder='Character name';name.setAttribute('aria-label','Character name');
      for(const s of knowledgeStates) state.add(new Option(s,s));state.value=k.state;state.setAttribute('aria-label','Knowledge state');
      name.oninput=()=>{k.character=name.value;dirty=true;};state.onchange=()=>{k.state=state.value as typeof k.state;dirty=true;};
      remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove knowledge assignment');remove.onclick=()=>{draft!.knowledge.splice(index,1);dirty=true;knowledgeRows();preserve();};
      row.append(name,state,remove);if(k.quote){const p=document.createElement('p');p.className='small';p.textContent=k.quote;row.append(p);}get('memory-knowledge').append(row);
    }
  }
  function edit(m:MemoryRecord) {
    const retained=drafts.get(m.id);base=retained?retained.base:structuredClone(records.find(r=>r.id===m.id)??null);m=retained?.value??m;draft=structuredClone(m);dirty=!!retained;draftFailed=false;get('memory-save-copy').hidden=true;get('memory-empty').hidden=true;get('memory-form').hidden=false;get('memory-actions').hidden=false;
    for(const [id,value] of Object.entries({'memory-name':m.title,'memory-text':m.text,'memory-kind':m.kind,'memory-certainty':m.certainty,'memory-characters':m.characters.join('\n'),'memory-access':m.access,'memory-disclosure':m.disclosure}))get<HTMLInputElement>(id).value=value;
    get<HTMLInputElement>('memory-author').checked=retained?.extra?retained.extra.author==='true':m.authorEstablished&&!m.sourceAnchorId;
    get('memory-state').textContent=label(m);get('memory-source').textContent=m.quote||'Author-established; no source passage.';
    get('memory-provenance').textContent=m.provider?`${m.provider} / ${m.model} · ${new Date(m.time).toLocaleString()}`:'Established by the writer';
    get<HTMLButtonElement>('memory-jump').disabled=!options.document().range(m.sourceAnchorId);
    const select=get<HTMLSelectElement>('memory-supersedes');select.replaceChildren(new Option('None · independent record',''));
    for(const other of records.filter(r=>r.id!==m.id&&r.status!=='dismissed'&&memoryPosition(r,options.document())<=memoryPosition(m,options.document())))select.add(new Option(other.title,other.id));select.value=m.supersedes;
    get('memory-history').replaceChildren();for(const version of [...m.history].reverse()){const p=document.createElement('p');p.className='small';p.textContent=`${new Date(version.time).toLocaleString()} · ${version.title}: ${version.text}`;get('memory-history').append(p);}
    get('memory-disclosure-label').hidden=m.kind!=='secret';get('memory-status').textContent='';knowledgeRows();list();get('memory-form').scrollTop=0;if(retained){get('memory-status').textContent='Restored draft · not yet applied';restoreDraftPosition(get('memory-form'),retained);}
  }
  function add() {edit({id:crypto.randomUUID(),kind:character?'secret':'fact',title:'',text:'',time:Date.now(),status:'suggested',certainty:'established',characters:character?[character.name]:[],knowledge:[],access:'ai',disclosure:character?'Keep concealed unless I direct a reveal.':'',sourceAnchorId:'',quote:'',authorEstablished:true,provider:'',model:'',supersedes:'',history:[]});get('memory-name').focus();}
  function capture(){
    if(!draft)return;
    draft.title=get<HTMLInputElement>('memory-name').value;draft.text=get<HTMLTextAreaElement>('memory-text').value;
    draft.kind=get<HTMLSelectElement>('memory-kind').value as MemoryRecord['kind'];draft.certainty=get<HTMLSelectElement>('memory-certainty').value as MemoryRecord['certainty'];
    draft.characters=names(get<HTMLTextAreaElement>('memory-characters').value);draft.access=get<HTMLSelectElement>('memory-access').value as 'ai'|'author';draft.disclosure=get<HTMLTextAreaElement>('memory-disclosure').value;draft.supersedes=get<HTMLSelectElement>('memory-supersedes').value;
  }
  const recovery=document.createElement('button');recovery.type='button';recovery.textContent='Download Draft';recovery.hidden=true;get('memory-actions').append(recovery);
  recovery.onclick=()=>{if(!draft)return;capture();void saveDownload(JSON.stringify({format:'voltascribe-form-draft',category:'memory',record:draft},null,2),'VoltaScribe-memory-draft.json');};
  function preserve(){if(!dirty||!draft)return !draftFailed;if(!options.storyId())options.changed();capture();try{drafts.put({value:draft,base,extra:{author:String(get<HTMLInputElement>('memory-author').checked)},...draftPosition(get('memory-form'))});draftFailed=false;recovery.hidden=true;get('memory-status').textContent='Draft saved on this device · not yet applied';return true;}catch{draftFailed=true;recovery.hidden=false;get('memory-status').textContent='Draft could not be saved. Your edits remain here. Retry before leaving.';return false;}}
  async function leave(){return preserve();}
  get('memory-discard').onclick=()=>{void(async()=>{if(!draft||!await confirmAction('Discard draft?','Return to the saved memory. Only this unfinished draft will be removed.','Discard Draft',false))return;try{drafts.remove(draft.id);draftFailed=false;const saved=records.find(r=>r.id===draft!.id);if(saved)edit(saved);else{draft=undefined;dirty=false;get('memory-form').hidden=true;get('memory-actions').hidden=true;}list();}catch{get('memory-status').textContent='Could not discard this draft. Try again.';}})();};
  get('memory-save-copy').onclick=()=>{if(!draft)return;draft={...draft,id:crypto.randomUUID()};base=null;get<HTMLFormElement>('memory-form').requestSubmit();};
  function notify(){list();options.changed();}
  get('memory-new').onclick=()=>{void(async()=>{if(await leave())add();})();};
  for(const id of ['memory-search','memory-filter','memory-sort','memory-dismissed'])get(id).addEventListener(id==='memory-search'?'input':'change',list);
  get('memory-form').addEventListener('input',()=>{dirty=true;preserve();});
  get('memory-kind').onchange=()=>{get('memory-disclosure-label').hidden=get<HTMLSelectElement>('memory-kind').value!=='secret';};
  get('memory-add-knowledge').onclick=()=>{if(draft&&draft.knowledge.length<12){draft.knowledge.push({character:character?.name??'',state:'unknown',quote:''});dirty=true;knowledgeRows();preserve();}};
  get('memory-link').onclick=()=>{if(!draft)return;const doc=options.document(),s=doc.state.selection,from=s.empty?s.$from.start():s.from,to=s.empty?s.$from.end():s.to;if(to-from>6000){get('memory-status').textContent='Select a source passage of up to 6,000 characters.';return;}const a=doc.anchor(from,to);if(!a)return;draft.sourceAnchorId=a.id;draft.quote=a.quote;draft.authorEstablished=false;get<HTMLInputElement>('memory-author').checked=false;get('memory-source').textContent=a.quote;dirty=true;};
  get('memory-jump').onclick=()=>{void(async()=>{if(!draft||!await leave())return;const doc=options.document(),range=doc.range(draft.sourceAnchorId);if(!range)return;dirty=false;dialog.close();const references=document.getElementById('references') as HTMLDialogElement;references?.close();doc.dispatch(doc.state.tr.setSelection(TextSelection.between(doc.state.doc.resolve(range.from),doc.state.doc.resolve(range.to))).scrollIntoView());options.focus();})();};
  get<HTMLFormElement>('memory-form').onsubmit=e=>{
    e.preventDefault();if(!draft)return;const old=records.find(r=>r.id===draft!.id),next=structuredClone(draft);
    next.title=get<HTMLInputElement>('memory-name').value.trim();next.text=get<HTMLTextAreaElement>('memory-text').value;next.kind=get<HTMLSelectElement>('memory-kind').value as MemoryRecord['kind'];next.certainty=get<HTMLSelectElement>('memory-certainty').value as MemoryRecord['certainty'];
    next.characters=names(get<HTMLTextAreaElement>('memory-characters').value);next.access=get<HTMLSelectElement>('memory-access').value as 'ai'|'author';next.disclosure=get<HTMLTextAreaElement>('memory-disclosure').value;next.supersedes=get<HTMLSelectElement>('memory-supersedes').value;
    if(!next.title||next.characters.length>12||next.characters.some(n=>n.length>120)||next.knowledge.some(k=>!k.character.trim())){get('memory-status').textContent='Use a title and at most 12 named characters. Complete or remove empty knowledge assignments.';return;}
    if(get<HTMLInputElement>('memory-author').checked){next.authorEstablished=true;next.sourceAnchorId='';next.quote='';}
    if(memoryStale(next,options.document())){get('memory-status').textContent='The source changed. Relink it, or explicitly establish this information as the author.';return;}
    try{if(!old&&records.length>=20000)throw new Error('This story has reached its 20,000 memory-entry limit.');validateMemoryUpdates([...records.filter(r=>r.id!==next.id),next]);}catch(error){get('memory-status').textContent=(error as Error).message;return;}
    if(drafts.conflicts(next.id,old)){get('memory-status').textContent='The saved memory changed. Save this draft as a copy to retain both versions, or discard the draft.';get('memory-save-copy').hidden=false;return;}
    try{drafts.remove(next.id);}catch{get('memory-status').textContent='Draft storage is unavailable. Retry before leaving.';return;}
    if(old){next.history=structuredClone(old.history);const previous=structuredClone(old);rememberVersion(previous);next.history=previous.history;}
    next.time=Date.now();next.status='confirmed';if(old)records[records.indexOf(old)]=next;else records.push(next);dirty=false;edit(next);notify();get('memory-status').textContent='Saved with your story';
  };
  get('memory-dismiss').onclick=()=>{void(async()=>{if(!draft||!await leave())return;const m=records.find(r=>r.id===draft!.id);if(m){rememberVersion(m);m.status='dismissed';m.time=Date.now();edit(m);notify();}else{dirty=false;get('memory-form').hidden=true;get('memory-actions').hidden=true;}})();};
  async function close(){if(await leave()){dirty=false;dialog.close();}}get('memory-close').onclick=()=>{void close();};dialog.oncancel=e=>{e.preventDefault();void close();};
  window.addEventListener('beforeunload',e=>{if(!preserve()){e.preventDefault();e.returnValue='';}});
  return {preserve,rekey:()=>drafts.all(),snapshot:()=>structuredClone(records),hasUnsaved:()=>dirty,uses:(id:string)=>records.some(m=>m.sourceAnchorId===id),
    load(value:MemoryRecord[]=[]){drafts.reset();draftFailed=false;records=structuredClone(value);dirty=false;draft=undefined;dialog.close();},
    apply(anchor:string,candidates:MemoryCandidate[],provider:string,model:string){const n=applyMemory(options.document(),records,anchor,candidates,provider,model);if(n)notify();return n;},
    async open(ref?:StoryReference,id?:string){if(!options.canOpen()||!await leave())return;character=ref;dirty=false;draft=undefined;get('memory-status').textContent='';get('memory-character').textContent=ref?`${ref.name} · shared records also appear on other characters' sheets.`:'Source-linked facts, events, knowledge, secrets and summaries. Editing a record affects future requests.';get<HTMLInputElement>('memory-search').value='';get<HTMLSelectElement>('memory-filter').value='';get('memory-form').hidden=true;get('memory-actions').hidden=true;get('memory-empty').hidden=false;list();if(id){const m=records.find(r=>r.id===id)??drafts.get(id)?.value;if(m)edit(m);}get('memory-close').textContent=(document.getElementById('references') as HTMLDialogElement).open?'Back to Story Reference':'Back to Manuscript';if(!dialog.open)dialog.showModal();},
    renderCharacter(ref:StoryReference,host:HTMLElement){host.replaceChildren();if(ref.kind!=='character')return;const title=document.createElement('summary');title.textContent='Knowledge & Secrets';host.append(title);const related=records.filter(m=>m.status!=='dismissed'&&characterMemory(m,ref));const p=document.createElement('p');p.className='small';p.textContent=related.length?`${related.length} linked memory entries`:'What this character knows, believes or keeps hidden.';const button=document.createElement('button');button.type='button';button.textContent='Manage Knowledge & Secrets ↗';button.onclick=()=>{void this.open(ref);};host.append(p,button);for(const m of related.slice(-5)){const b=document.createElement('button');b.type='button';b.className='memory-inline';b.textContent=`${m.title} · ${label(m)}`;b.onclick=()=>{void this.open(ref,m.id);};host.append(b);}}
  };
}
