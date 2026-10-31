import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { discoveryChunks, discoveryHash, discoveryStale, parseDiscoveries, visibleReference, discoveryInstructions } from './discovery.ts';
import type { DiscoveryCandidate, DiscoveryScan } from './discovery.ts';
import { parseMemory } from './continuity.ts';
import type { MemoryCandidate } from './continuity.ts';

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
 <p class="small">Discovery also proposes events, knowledge, secrets and excerpt summaries. Review them in Story Memory or character sheets. Suggestions remain provisional when used as context.</p>
 <button id="memory-open">Review Story Memory ↗</button><div id="context-settings"></div>
</section>`;

export function readAnalysisBinding(value: unknown): AnalysisBinding | undefined {
  const v = value as AnalysisBinding;
  if (!v || typeof v.model !== 'string' || !v.model.trim() || v.model.length > 200 || typeof v.label !== 'string' || v.label.length > 400 || !v.headers || !['lm-studio','chatgpt','api'].includes(v.headers['X-SRP-Provider'])) return;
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

export function setupDiscovery(options: { document: () => StudioDocument; busy: () => boolean; binding: () => AnalysisBinding; records: () => StoryReference[];
  apply: (anchor: string, candidates: DiscoveryCandidate[], provider: string, model: string) => number; memoryApply: (anchor:string, candidates:MemoryCandidate[], provider:string, model:string)=>number; memoryUses:(anchor:string)=>boolean; memoryBusy:()=>boolean; memoryCount:()=>number; changed: () => void; settings: () => void; refresh: () => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let binding: AnalysisBinding | undefined;
  try { binding = readAnalysisBinding(JSON.parse(localStorage.getItem('srp.discovery.model.v1') ?? 'null')); } catch { /* Optional device preference. */ }
  let scans: DiscoveryScan[] = [], automatic = false, requested = false, running = false, epoch = 0, controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let message = 'Discovery is off.', failed = false;
  function render() {
    get('discovery-binding').textContent = binding?.label ?? 'Choose a connection for discovery.';
    get<HTMLInputElement>('discovery-auto').checked = automatic;
    get<HTMLButtonElement>('discovery-scan').disabled = !binding || running;
    get<HTMLButtonElement>('discovery-stop').disabled = !running && !automatic && !requested;
    get('discovery-status').textContent = message;
    const suggested = options.records().filter(r => visibleReference(r) && r.discovery && (r.discovery.status === 'suggested' || discoveryStale(r, options.document()))).length + options.memoryCount();
    get('discovery-summary').dataset.destination = failed || !suggested ? 'settings' : 'review';
    get('discovery-summary').textContent = failed ? 'Discovery paused · check settings ↗' : suggested ? `${suggested} discoveries to review ↗` : running ? 'Discovering story details…' : automatic ? 'Story Discovery · automatic ↗' : 'Story Discovery ↗';
  }
  function cancel() { epoch++; controller?.abort(); controller = undefined; clearTimeout(timer); running = false; }
  function schedule(delay = 12000) { clearTimeout(timer); if (automatic || requested) timer = setTimeout(() => { void run(); }, delay); }
  async function run() {
    if (!binding || running || !(automatic || requested)) return;
    if (options.busy() || options.memoryBusy() || document.hidden) { schedule(); return; }
    const doc = options.document(), generation = epoch, selected = structuredClone(binding);
    running = true; message = 'Checking changed passages…'; render();
    let sourceId = '';
    try {
      const remaining=(selected.capacity??32768)-(selected.reserve??8192)-new TextEncoder().encode(discoveryInstructions).length-512;
      if(remaining<768)throw new Error('The analysis model budget cannot fit the extraction instructions. Choose a larger capacity in Writing Context, then bind the analysis model again.');
      const chunks = discoveryChunks(doc,Math.floor(remaining/3)), keys = new Set(chunks.map(c => c.key));
      scans = scans.filter(s => keys.has(s.key));
      let next: typeof chunks[number] | undefined, hash = '';
      for (const chunk of chunks) {
        const currentHash = await discoveryHash(JSON.stringify(doc.state.doc.slice(chunk.from, chunk.to).toJSON()));
        if (generation !== epoch || options.document() !== doc) return;
        if (!scans.some(s => s.key === chunk.key && s.hash === currentHash)) { next = chunk; hash = currentHash; break; }
      }
      if (!next) { requested = false; message = automatic ? 'Up to date · watching for changes.' : 'Scan complete. Enable Automatic to watch future writing.'; return; }
      const anchor = doc.anchor(next.from, next.to)!; sourceId = anchor.id;
      controller = new AbortController(); message = `Analyzing with ${selected.label}…`; render();
      const response = await fetch('/api/discover', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SRP-Request':'studio', ...selected.headers }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(180000)]), body: JSON.stringify({ model: selected.model, text: next.text }) });
      if (response.status === 409) { message = 'Waiting for writing to finish…'; schedule(); return; }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Discovery could not finish.');
      if (generation !== epoch || options.document() !== doc || !doc.range(sourceId)) return;
      if (options.busy() || options.memoryBusy()) { message = 'Waiting for writing or reference edits to finish…'; schedule(); return; }
      const candidates = parseDiscoveries(JSON.stringify(result), next.text);
      const memories = parseMemory(JSON.stringify(result), next.text);
      const added = options.apply(sourceId, candidates, selected.headers['X-SRP-Provider'], selected.model) + options.memoryApply(sourceId,memories,selected.headers['X-SRP-Provider'],selected.model);
      if(Number.isInteger(result.rejected)&&result.rejected>0) {
        automatic=requested=false;failed=true;options.changed();options.refresh();
        message=`${added} evidence-linked suggestions saved; ${result.rejected} invalid or untraceable items discarded. Detection paused. Review the saved suggestions, or retry with another analysis model.`;return;
      }
      scans = [...scans.filter(s => s.key !== next!.key), { key: next.key, hash }].slice(-20000);
      options.changed(); options.refresh();
      message = added ? `${added} new suggestions · review in X-Ray or reference sheets.` : 'Excerpt checked · no new references.';
      schedule(1500);
    } catch (error) {
      if (generation !== epoch) return;
      automatic = requested = false;
      failed = true;
      message = `${error instanceof Error ? error.message : 'Discovery could not finish.'} Detection paused; your writing is unchanged.`;
    } finally {
      if (sourceId && !options.memoryUses(sourceId) && !options.records().some(r => r.discovery?.sourceAnchorId === sourceId)) doc.anchors = doc.anchors.filter(a => a.id !== sourceId);
      if (generation === epoch) { running = false; controller = undefined; render(); }
    }
  }
  get('discovery-bind').onclick = () => {
    try {
      const next = readAnalysisBinding(options.binding()); if (!next) throw new Error('Select a connected writing model first.');
      cancel(); automatic = requested = false; failed = false; binding = next;
      try { localStorage.setItem('srp.discovery.model.v1', JSON.stringify(binding)); } catch { /* Usable for this session. */ }
      message = 'Analysis model selected. Enable Automatic or scan this story when ready.';
    } catch (error) { message = (error as Error).message; }
    render();
  };
  get('discovery-connection').onclick = options.settings;
  get('discovery-auto').onchange = () => {
    cancel(); automatic = get<HTMLInputElement>('discovery-auto').checked && !!binding; requested = false; failed = false;
    message = automatic ? 'Automatic detection enabled for this story.' : binding ? 'Automatic detection paused.' : 'Choose an analysis model first.'; render(); schedule();
  };
  get('discovery-scan').onclick = () => { if (!binding) return; failed = false; requested = true; message = 'Scanning new and changed passages…'; render(); schedule(0); };
  get('discovery-stop').onclick = () => { cancel(); automatic = requested = false; message = 'Discovery stopped. Saved suggestions remain available.'; render(); };
  render();
  return { refresh: render, snapshot: () => structuredClone(scans), load(value: DiscoveryScan[] = []) { cancel(); scans = structuredClone(value); automatic = requested = failed = false; message = 'Discovery is off. Enable it for this story when ready.'; render(); },
    edited() { cancel(); if (automatic || requested) { message = 'Waiting for writing to settle…'; schedule(); } render(); },
    writing() { cancel(); if (automatic || requested) message = 'Discovery is waiting for writing to finish…'; render(); schedule(); }, stop() { cancel(); automatic = requested = false; render(); } };
}
