import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { discoveryChunks, discoveryHash, discoveryStale, parseDiscoveries, visibleReference, discoveryInstructions, recordDiscoveryScan, retryDiscardedScans } from './discovery.ts';
import type { DiscoveryCandidate, DiscoveryScan } from './discovery.ts';
import { parseMemory } from './continuity.ts';
import type { MemoryCandidate, MemoryRecord } from './continuity.ts';
import { memoryStale } from './continuity.ts';
import { recordDiscoveryFailure, retryableDiscovery } from './discovery.ts';
import { inferenceResource } from './providers/resource.ts';

export function discoveryReviewItems(doc:StudioDocument,refs:StoryReference[],memory:MemoryRecord[]) {
  return [
    ...refs.filter(r=>visibleReference(r)&&r.discovery&&(r.discovery.status==='suggested'||discoveryStale(r,doc))).map(r=>({id:r.id,title:r.name,category:({character:'Character',location:'Location',lore:'Lore',plot:'Plot thread'} as Record<string,string>)[r.kind]??r.kind,destination:'reference' as const,time:r.updatedAt??r.discovery!.time,stale:discoveryStale(r,doc)})),
    ...memory.filter(m=>m.status!=='dismissed'&&(m.status==='suggested'||memoryStale(m,doc))).map(m=>({id:m.id,title:m.title,category:`Story Memory · ${m.kind}`,destination:'memory' as const,time:m.time,stale:memoryStale(m,doc)}))
  ].sort((a,b)=>b.time-a.time||a.title.localeCompare(b.title));
}

export interface AnalysisBinding { model: string; label: string; headers: Record<string, string>; capacity?:number; reserve?:number }
export const discoveryMarkup = `<section id="settings-discovery" role="tabpanel" aria-labelledby="tab-discovery" hidden>
 <span class="eyebrow">Story discovery</span><h3>Let the story build its own index</h3>
 <p>Find characters, locations, lore and possible plot threads as you write. Discoveries appear as suggestions in X-Ray and your reference sheets, with their source passages attached.</p>
 <div class="discovery-connection"><span class="eyebrow">Analysis model</span><p id="discovery-binding">Choose a connection for discovery.</p><button id="discovery-bind">Use Selected Writing Model</button><button id="discovery-connection">Choose Connection…</button>
 <p class="small">This fixes discovery to the model and connection currently selected in AI Connection. Later writing-model changes do not switch it. Only manuscript excerpts go to this connection; personal notes and account secrets are excluded. Remote analysis uses that provider’s plan or API allowance.</p></div>
 <label class="check-label"><input type="checkbox" id="discovery-auto"> Automatically detect in this open story</label>
 <p class="small">Runs after 12 seconds of quiet writing, one excerpt at a time. Writing takes priority. Reopening or switching stories pauses detection until you enable it again.</p>
 <div class="dialog-actions"><button id="discovery-scan">Scan New / Changed Text</button><button id="discovery-stop">Stop Scan</button></div>
 <p id="discovery-status" class="small" role="status">Discovery is off.</p>
 <p id="discovery-coverage" class="small">Coverage updates after writing settles.</p>
 <details class="discovery-review"><summary>Discovery Activity</summary><p id="discovery-timing" class="small"></p></details>
 <details id="discovery-review" class="discovery-review" hidden><summary id="discovery-review-title">Saved Suggestions</summary><p class="small">These entries were saved in your story. Review is optional and does not unlock or restart detection.</p><div id="discovery-review-list"></div><p id="discovery-review-more" class="small" hidden></p></details>
 <details id="discovery-skipped" class="discovery-review" hidden><summary>Skipped Excerpts & Suggestions</summary><p class="small">Invalid suggestions never become story facts. An unreadable response is retried once, then that excerpt is skipped while other excerpts continue. Review is optional.</p><p id="discovery-skipped-status" class="small"></p><div id="discovery-skipped-list"></div><button id="discovery-retry">Retry Skipped Excerpts</button></details>
 <p class="small">Discovery also proposes events, knowledge, secrets and excerpt summaries. Review them in Story Memory or character sheets. Suggestions remain provisional when used as context.</p>
 <div class="dialog-actions"><button id="discovery-references-open">Reference Sheets ↗</button><button id="memory-open">Story Memory ↗</button></div><div id="context-settings"></div>
</section>`;

export function readAnalysisBinding(value: unknown): AnalysisBinding | undefined {
  const v = value as AnalysisBinding;
  if (!v || typeof v.model !== 'string' || !v.model.trim() || v.model.length > 200 || typeof v.label !== 'string' || v.label.length > 400 || !v.headers || !['ollama','lm-studio','chatgpt','api'].includes(v.headers['X-SRP-Provider'])) return;
  const headers: Record<string,string> = {};
  for (const key of ['X-SRP-Provider','X-SRP-Profile','X-SRP-Api-Id','X-SRP-Api-Revision']) if (v.headers[key] !== undefined) {
    if (typeof v.headers[key] !== 'string' || v.headers[key].length > 200) return;
    headers[key] = v.headers[key];
  }
  if (headers['X-SRP-Provider'] === 'chatgpt' && !headers['X-SRP-Profile'] || headers['X-SRP-Provider'] === 'api' && (!headers['X-SRP-Api-Id'] || !headers['X-SRP-Api-Revision'])) return;
  if(v.capacity!==undefined&&(!Number.isInteger(v.capacity)||v.capacity<4096||v.capacity>2000000))return;
  if(v.reserve!==undefined&&(!Number.isInteger(v.reserve)||v.reserve<1024||v.reserve>131072||v.reserve>=(v.capacity??32768)))return;
  return { model: v.model, label: v.label, headers, ...(v.capacity?{capacity:v.capacity}:{}),...(v.reserve?{reserve:v.reserve}:{}) };
}

export function setupDiscovery(options: { document: () => StudioDocument; busy: () => boolean; binding: () => AnalysisBinding; records: () => StoryReference[]; memoryRecords:()=>MemoryRecord[]; openReference:(id:string)=>void; openMemory:(id:string)=>void; openReferences:()=>void;
  apply: (anchor: string, candidates: DiscoveryCandidate[], provider: string, model: string) => number; memoryApply: (anchor:string, candidates:MemoryCandidate[], provider:string, model:string)=>number; memoryUses:(anchor:string)=>boolean; memoryBusy:()=>boolean; memoryCount:()=>number; changed: () => void; settings: () => void; refresh: () => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let binding: AnalysisBinding | undefined;
  try { binding = readAnalysisBinding(JSON.parse(localStorage.getItem('srp.discovery.model.v1') ?? 'null')); } catch { /* Optional device preference. */ }
  let scans: DiscoveryScan[] = [], automatic = false, requested = false, running = false, epoch = 0, controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let message = 'Discovery is off.', failed = false;
  let lastIssues:{title:string;reason:string}[]=[];
  let coverage:{checked:number;failed:number;pending:number}|undefined;
  const attempts=new Map<string,number>();
  let startedAt=0, activeMs=0, interrupted=0, retries=0, consecutiveFailures=0;
  // Completed extraction survives a reference-editor pause. Never apply it to a
  // changed excerpt: its content hash and mapped anchor are rechecked below.
  const ready=new Map<string,any>();
  function sharesWritingResource() { try { return !binding || inferenceResource(binding.headers)===inferenceResource(options.binding().headers); } catch { return true; } }
  const writingBlocks = () => options.busy() && sharesWritingResource();
  function render() {
    get('discovery-binding').textContent = binding?.label ?? 'Choose a connection for discovery.';
    get<HTMLInputElement>('discovery-auto').checked = automatic;
    get<HTMLButtonElement>('discovery-scan').disabled = !binding || running;
    get<HTMLButtonElement>('discovery-stop').disabled = !running && !automatic && !requested;
    get('discovery-status').textContent = message;
    get('discovery-timing').textContent=`${Math.round((activeMs+(startedAt?Date.now()-startedAt:0))/1000)} seconds processing · ${interrupted} writing interruptions · ${retries} retries this session. Completed excerpts are retained; interrupted local requests restart. Separate remote connections can analyze while you write.`;
    const discarded=scans.filter(s=>s.rejected||s.failure).length;
    get('discovery-coverage').textContent=coverage?`${coverage.checked} excerpts checked · ${coverage.failed} failed · ${coverage.pending} awaiting analysis. Checked excerpts may contain discarded suggestions.`:'Coverage updates after writing settles.';
    get('discovery-skipped').hidden=!discarded&&!lastIssues.length;
    get('discovery-skipped-status').textContent=`${discarded} excerpts have skipped suggestions or failed responses. Retry is optional and uses the selected analysis connection. Showing up to 20 failed excerpts and the latest item diagnostics.`;
    get<HTMLButtonElement>('discovery-retry').disabled=!binding||running||!discarded;
    get('discovery-skipped-list').replaceChildren();for(const issue of lastIssues){const p=document.createElement('p');p.className='small';p.textContent=`${issue.title} — ${issue.reason}`;get('discovery-skipped-list').append(p);}
    for(const scan of scans.filter(s=>s.failure).slice(-20)){const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');summary.textContent=`Skipped excerpt · ${scan.failure!.message}`;pre.className='context-prose';pre.textContent=`${scan.failure!.code}\n${scan.failure!.preview??'No text returned.'}`;details.append(summary,pre);get('discovery-skipped-list').append(details);}
    const review=discoveryReviewItems(options.document(),options.records(),options.memoryRecords());
    get('discovery-review').hidden=!review.length;get('discovery-review-title').textContent=`Saved Suggestions · ${review.length}`;
    get('discovery-review-list').replaceChildren();
    for(const item of review.slice(0,20)){const button=document.createElement('button'),title=document.createElement('strong'),label=document.createElement('span');button.className='discovery-review-entry';title.textContent=item.title;label.textContent=`${item.category}${item.stale?' · Source changed':''} ↗`;button.append(title,label);button.onclick=()=>item.destination==='reference'?options.openReference(item.id):options.openMemory(item.id);get('discovery-review-list').append(button);}
    get('discovery-review-more').hidden=review.length<=20;get('discovery-review-more').textContent=`Showing the latest 20 of ${review.length}. Browse all entries in Reference Sheets or Story Memory below.`;
    const suggested = options.records().filter(r => visibleReference(r) && r.discovery && (r.discovery.status === 'suggested' || discoveryStale(r, options.document()))).length + options.memoryCount();
    const failures=scans.filter(s=>s.failure).length;
    get('discovery-summary').dataset.destination = failed || failures || !suggested ? 'settings' : 'review';
    get('discovery-summary').textContent = failed ? 'Discovery paused · check settings ↗' : failures ? `${failures} excerpts skipped · ${automatic?'automatic on':'review'} ↗` : suggested ? `${suggested} discoveries to review ↗` : running ? 'Discovering story details…' : automatic ? 'Story Discovery · automatic ↗' : 'Story Discovery ↗';
  }
  function cancel() { epoch++; controller?.abort(); controller = undefined; clearTimeout(timer);timer=undefined; running = false; if(startedAt){activeMs+=Date.now()-startedAt;startedAt=0;} }
  function schedule(delay = 12000) { clearTimeout(timer);timer=undefined; if (automatic || requested) timer = setTimeout(() => { timer=undefined;void run(); }, delay); }
  async function run() {
    if (!binding || running || !(automatic || requested)) return;
    if (writingBlocks() || options.memoryBusy() || document.hidden) { schedule(); return; }
    const doc = options.document(), generation = epoch, selected = structuredClone(binding);
    running = true; message = 'Checking changed passages…'; render();
    let sourceId = '', pendingKey='', pendingHash='';
    let responseFailure:{code:string;message:string;preview?:string}|undefined;
    try {
      const remaining=(selected.capacity??32768)-(selected.reserve??8192)-new TextEncoder().encode(discoveryInstructions).length-512;
      if(remaining<768)throw new Error('The analysis model budget cannot fit the extraction instructions. Choose a larger capacity in Writing Context, then bind the analysis model again.');
      // Smaller local jobs reduce work lost when the same machine must yield to
      // writing. Changing chunk boundaries safely rechecks affected evidence.
      const local=inferenceResource(selected.headers)==='local-inference';
      const chunks = discoveryChunks(doc,Math.min(local?3000:6000,Math.floor(remaining/3))), keys = new Set(chunks.map(c => c.key));
      scans = scans.filter(s => keys.has(s.key));
      let next: typeof chunks[number] | undefined, hash = '';
      coverage={checked:0,failed:0,pending:0};
      for (const chunk of chunks) {
        const currentHash = await discoveryHash(JSON.stringify(doc.state.doc.slice(chunk.from, chunk.to).toJSON()));
        if (generation !== epoch || options.document() !== doc) return;
        const receipt=scans.find(s=>s.key===chunk.key&&s.hash===currentHash);
        if(receipt) { if(receipt.failure)coverage.failed++;else coverage.checked++; }
        else {coverage.pending++;if(!next){next=chunk;hash=currentHash;}}
      }
      if (!next) { requested = false;const discarded=scans.filter(s=>s.rejected||s.failure).length;message = `${automatic?'Scan complete · automatic detection is watching for changes.':'Scan complete. Enable Automatic to watch future writing.'}${discarded?` ${discarded} ${discarded===1?'excerpt had':'excerpts had'} skipped suggestions or failed responses; details below. Review and retry are optional.`:''}`; return; }
      pendingKey=next.key;pendingHash=hash;
      const anchor = doc.anchor(next.from, next.to)!; sourceId = anchor.id;
      controller = new AbortController(); message = `Analyzing with ${selected.label}…`; render();
      const cacheKey=`${next.key}:${hash}`;
      let result=ready.get(cacheKey);
      if(!result) {
      startedAt=Date.now();
      // Server observes stream activity and enforces idle/absolute deadlines.
      // A thinking model must not be killed merely for exceeding three minutes.
      const response = await fetch('/api/discover', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SRP-Request':'studio', ...selected.headers }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(605000)]), body: JSON.stringify({ model: selected.model, text: next.text, outputTokens:selected.reserve??8192, contextTokens:selected.capacity??32768 }) });
      if (response.status === 409) { message = 'Waiting for writing to finish…'; schedule(); return; }
      try { result = await response.json(); } catch { responseFailure={code:'invalid_discovery',message:'The analysis service returned an unreadable response.'};throw new Error(responseFailure.message); }
      if (!response.ok) { responseFailure={code:typeof result.code==='string'?result.code.slice(0,80):'connection_error',message:String(result.error||'Discovery could not finish.').slice(0,400),...(typeof result.preview==='string'?{preview:result.preview.slice(0,1200)}:{})};throw new Error(responseFailure.message); }
      }
      if (generation !== epoch || options.document() !== doc) return;
      if (!doc.range(sourceId) || doc.range(sourceId)!.quote!==next.text) { ready.delete(cacheKey);message='Source passage changed; checking the updated text next.';schedule(1500);return; }
      ready.clear();ready.set(cacheKey,result);
      if (options.memoryBusy()) { message = 'Analysis ready · waiting for reference edits to finish…'; schedule(); return; }
      const candidates = parseDiscoveries(JSON.stringify(result), next.text);
      const memories = parseMemory(JSON.stringify(result), next.text);
      const added = options.apply(sourceId, candidates, selected.headers['X-SRP-Provider'], selected.model) + options.memoryApply(sourceId,memories,selected.headers['X-SRP-Provider'],selected.model);
      const rejected=Number.isInteger(result.rejected)&&result.rejected>0?result.rejected:0;
      scans = recordDiscoveryScan(scans,next.key,hash,rejected);
      ready.delete(cacheKey);consecutiveFailures=0;
      attempts.delete(`${next.key}:${hash}`);coverage.checked++;coverage.pending--;
      if(rejected){lastIssues=(Array.isArray(result.issues)?result.issues:[]).slice(0,24).filter((i:any)=>typeof i?.title==='string'&&typeof i.reason==='string').map((i:any)=>({title:i.title.slice(0,120),reason:i.reason.slice(0,300)}));}
      else if(!scans.some(s=>s.rejected))lastIssues=[];
      options.changed(); options.refresh();
      message = rejected?`Saved ${added} new ${added===1?'suggestion':'suggestions'}; discarded ${rejected} invalid or untraceable ${rejected===1?'item':'items'}. ${automatic?'Automatic detection remains on.':'The scan will continue.'} This unchanged excerpt will not be retried automatically.`:added ? `${added} new ${added===1?'suggestion':'suggestions'} saved. Open Saved Suggestions below to review.` : 'Excerpt checked · no new suggestions.';
      schedule(1500);
    } catch (error) {
      if (generation !== epoch) return;
      if(sourceId&&!doc.range(sourceId)){message='Source passage changed; checking the updated text next.';schedule(1500);return;}
      if(!responseFailure && error instanceof Error && (error.name==='TimeoutError'||error.name==='TypeError')) responseFailure={code:error.name==='TimeoutError'?'timeout':'connection_error',message:error.name==='TimeoutError'?'Analysis reached its time limit.':'Analysis connection was interrupted.'};
      if(responseFailure && retryableDiscovery(responseFailure.code) && pendingKey && doc.range(sourceId)) {
        const id=`${pendingKey}:${pendingHash}`, tries=(attempts.get(id)??0)+1;attempts.set(id,tries);
        const transient=['timeout','connection_error','connection_lost','rate_limited','service_unavailable'].includes(responseFailure.code),limit=transient?3:2;
        if(tries<limit){retries++;message=transient?'Analysis interrupted · retrying after a short pause. Automatic remains on.':'Unreadable analysis response · retrying this excerpt once.';schedule(transient?tries*10000:3000);}
        else {scans=recordDiscoveryFailure(scans,pendingKey,pendingHash,responseFailure);attempts.delete(id);if(coverage){coverage.failed++;coverage.pending--;}options.changed();consecutiveFailures++;
          if(transient&&consecutiveFailures>=3){automatic=requested=false;failed=true;message='Discovery paused after repeated connection failures across three excerpts. Saved work is retained. Check the analysis connection, then retry skipped excerpts.';}
          else {message=`This excerpt could not be analyzed after ${limit} attempts. Other excerpts will continue; details are saved below.`;schedule(1500);}}
        return;
      }
      automatic = requested = false;
      failed = true;
      message = `${error instanceof Error ? error.message : 'Discovery could not finish.'} Detection paused; your writing is unchanged.`;
    } finally {
      if (sourceId && !options.memoryUses(sourceId) && !options.records().some(r => r.discovery?.sourceAnchorId === sourceId)) doc.anchors = doc.anchors.filter(a => a.id !== sourceId);
      if (generation === epoch) { if(startedAt){activeMs+=Date.now()-startedAt;startedAt=0;} running = false; controller = undefined; render(); }
    }
  }
  get('discovery-bind').onclick = () => {
    try {
      const next = readAnalysisBinding(options.binding()); if (!next) throw new Error('Select a connected writing model first.');
      cancel(); ready.clear();attempts.clear();consecutiveFailures=0;coverage=undefined;automatic = requested = false; failed = false; binding = next;
      try { localStorage.setItem('srp.discovery.model.v1', JSON.stringify(binding)); } catch { /* Usable for this session. */ }
      message = 'Analysis model selected. Enable Automatic or scan this story when ready.';
    } catch (error) { message = (error as Error).message; }
    render();
  };
  get('discovery-connection').onclick = options.settings;
  get('discovery-references-open').onclick=options.openReferences;
  get('discovery-auto').onchange = () => {
    cancel(); consecutiveFailures=0;automatic = get<HTMLInputElement>('discovery-auto').checked && !!binding; requested = false; failed = false;
    message = automatic ? 'Automatic detection enabled for this story.' : binding ? 'Automatic detection paused.' : 'Choose an analysis model first.'; render(); schedule();
  };
  get('discovery-scan').onclick = () => { if (!binding) return; consecutiveFailures=0;failed = false; requested = true; message = 'Scanning new and changed passages…'; render(); schedule(0); };
  get('discovery-retry').onclick=()=>{if(!binding||running)return;scans=retryDiscardedScans(scans);attempts.clear();consecutiveFailures=0;coverage=undefined;lastIssues=[];options.changed();failed=false;requested=true;message='Retrying skipped excerpts…';render();schedule(0);};
  get('discovery-stop').onclick = () => { cancel(); automatic = requested = false; message = 'Discovery stopped. Saved suggestions remain available.'; render(); };
  render();
  return { refresh: render, snapshot: () => structuredClone(scans), load(value: DiscoveryScan[] = []) { cancel(); ready.clear();consecutiveFailures=activeMs=interrupted=retries=0;scans = structuredClone(value);attempts.clear();coverage=undefined;lastIssues=[];automatic = requested = failed = false;get<HTMLDetailsElement>('discovery-review').open=false;message = 'Discovery is off. Enable it for this story when ready.'; render(); },
    edited() { if(running)return;coverage=undefined;
      // Streaming on a different connection must not reset the quiet-time timer
      // on every token. The already scheduled analysis may start alongside it.
      if(options.busy()&&!sharesWritingResource()){if(!timer)schedule();return;}
      if (automatic || requested) { message = 'Waiting for writing to settle…'; schedule(); } render(); },
    writing() { if(!sharesWritingResource())return; if(running)interrupted++;cancel(); if (automatic || requested) message = 'Discovery is waiting for writing to finish…'; render(); schedule(); }, stop() { cancel();ready.clear(); automatic = requested = false; render(); } };
}
