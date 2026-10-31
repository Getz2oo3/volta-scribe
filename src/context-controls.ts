import type { ContextOptions, ContextReport } from './retrieval.ts';
import { readContextOptions } from './retrieval.ts';
import type { Model } from './providers/types.ts';

export function modelBudget(model?:Model,saved?:ContextOptions):ContextOptions {
  const minimumReserve=model?.outputReserveTokens??1024;
  const capacity=model?.contextTokens??Math.max(32768,minimumReserve*2);
  const config=readContextOptions(saved??{capacity,reserve:Math.max(minimumReserve,Math.min(8192,Math.floor(capacity/4))),semantic:true});
  if(config.reserve<minimumReserve)throw new Error(`Reserve at least ${minimumReserve.toLocaleString()} tokens for this connection's configured output ceiling in Story Discovery → Writing Context.`);
  return config;
}

function readable(kind:string,content:string) {
  try { const v=JSON.parse(content);
    if(['fact','event','secret','thread','summary'].includes(kind)) return [v.description,`Evidence: ${v.certainty}`,v.characters?.length?`Related characters: ${v.characters.join(', ')}`:'',v.knowledge?.length?`Character knowledge:\n${v.knowledge.map((k:any)=>`${k.character}: ${k.state}${k.quote?` — “${k.quote}”`:''}`).join('\n')}`:'Knowledge not established by this record.',v.disclosure?`Disclosure: ${v.disclosure}`:'',v.source?`Supporting prose:\n${v.source}`:'Author-established; no source passage.'].filter(Boolean).join('\n\n');
    if(kind==='manuscript'&&v.target!==undefined)return `Before:\n${v.before}\n\nSelected passage:\n${v.target}\n\nAfter:\n${v.after}`;
  }catch{/* Ordinary prose and instructions are already readable. */}return content;
}

export const contextMarkup=`<dialog id="context-dialog" class="studio-dialog" aria-labelledby="context-title"><header><h2 id="context-title">Context Used</h2><button id="context-close" aria-label="Close context">×</button></header><div class="dialog-body"><p id="context-meta"></p><p class="small">This is the saved input for this request, not a live view. Corrections affect future writing. Source positions refer to the recorded revision.</p><div id="context-items"></div><details><summary>Omitted material</summary><div id="context-omitted"></div></details></div></dialog>`;
export function setupContextControls(options:{identity:()=>string;model:()=>Model|undefined;openMemory:(id:string)=>void;openReference:(id:string)=>void}) {
  const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
  get('context-settings').innerHTML=`<details class="context-preferences"><summary>Writing Context</summary><p id="context-model" class="small"></p><div class="memory-grid"><label>Model capacity · tokens<input type="number" id="context-capacity" min="4096" max="2000000" step="1"></label><label>Output & reasoning reserve · tokens<input type="number" id="context-reserve" min="1024" max="131072" step="1"></label></div><label class="check-label"><input id="context-semantic" type="checkbox" checked> Local semantic expansion</label><p class="small">Uses vocabulary relationships within this manuscript alongside exact search. No embedding service or remote indexing. Input budgeting uses a conservative UTF-8 byte upper bound, not a guessed characters-per-token ratio. When the catalog gives no capacity, the configurable fallback starts at 32,768 (higher for a larger configured output ceiling); it is not a verified model limit. Set capacity to the model's loaded limit and reserve enough for its configured output and reasoning.</p><button id="context-save">Save for This Model</button><button id="context-reset">Use Catalog / Default</button><p id="context-save-status" class="small" role="status"></p></details>`;
  let prefs:Record<string,ContextOptions>={};try{const raw=JSON.parse(localStorage.getItem('srp.context-budgets.v1')??'{}');for(const [k,v] of Object.entries(raw))prefs[k]=readContextOptions(v);}catch{/* Defaults remain available. */}
  const current=()=>modelBudget(options.model(),prefs[options.identity()]);
  function refresh(){let c:ContextOptions;try{c=current();}catch(error){c=prefs[options.identity()]??{capacity:32768,reserve:8192,semantic:true};get('context-save-status').textContent=(error as Error).message;}const m=options.model();get<HTMLInputElement>('context-capacity').value=String(c.capacity);get<HTMLInputElement>('context-reserve').value=String(c.reserve);get<HTMLInputElement>('context-semantic').checked=c.semantic;get('context-model').textContent=`${m?.name??'Choose a writing model first'} · ${prefs[options.identity()]?'your saved budget':m?.contextTokens?'catalog capacity':'unverified fallback capacity'}`;}
  const save=()=>{try{localStorage.setItem('srp.context-budgets.v1',JSON.stringify(prefs));}catch{get('context-save-status').textContent='Budget applies this session; device preferences could not be saved.';}};
  get('context-save').onclick=()=>{try{if(!options.model())throw new Error('Choose a writing model first.');const c=modelBudget(options.model(),{capacity:Number(get<HTMLInputElement>('context-capacity').value),reserve:Number(get<HTMLInputElement>('context-reserve').value),semantic:get<HTMLInputElement>('context-semantic').checked});prefs[options.identity()]=c;get('context-save-status').textContent='Saved for this connection and model';save();refresh();}catch(error){get('context-save-status').textContent=(error as Error).message;}};
  get('context-reset').onclick=()=>{delete prefs[options.identity()];save();refresh();};
  get('context-close').onclick=()=>get<HTMLDialogElement>('context-dialog').close();
  refresh();
  return {refresh,config:current,show(report:ContextReport){get('context-meta').textContent=`${report.model} · source revision ${report.revision} · input ≤ ${report.inputUpperBound.toLocaleString()} tokens conservatively estimated · reserve ${report.reserve.toLocaleString()} / capacity ${report.capacity.toLocaleString()}. ${report.strategy}.`;
    get('context-items').replaceChildren();for(const item of report.items){const details=document.createElement('details'),summary=document.createElement('summary'),meta=document.createElement('p'),text=document.createElement('pre');summary.textContent=`${item.title} · ${item.kind}`;meta.className='small';meta.textContent=`${item.state} · ${item.reason}`;text.className='context-prose';text.textContent=readable(item.kind,item.content);details.append(summary,meta,text);if(item.kind==='reference'||['fact','event','secret','thread','summary'].includes(item.kind)){const edit=document.createElement('button');edit.textContent='Open Current Record / Correct ↗';edit.onclick=()=>{get<HTMLDialogElement>('context-dialog').close();(document.getElementById('generation-history') as HTMLDialogElement)?.close();if(item.kind==='reference')options.openReference(item.id);else options.openMemory(item.id);};details.append(edit);}get('context-items').append(details);}
    get('context-omitted').replaceChildren();for(const item of report.omitted){const p=document.createElement('p');p.className='small';p.textContent=`${item.title} · ${item.reason}`;get('context-omitted').append(p);}get<HTMLDialogElement>('context-dialog').showModal();}
  };
}
