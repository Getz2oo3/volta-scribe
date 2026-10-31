import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
const discoveryName = (s:string) => s.normalize('NFKC').trim().toLocaleLowerCase();
const uniqueOffset = (source:string, quote:string) => { const at=source.indexOf(quote); return {at,found:!!quote && at>=0 && source.indexOf(quote,at+1)<0}; };

export const memoryKinds = ['fact', 'event', 'secret', 'thread', 'summary'] as const;
export const knowledgeStates = ['knows', 'believes', 'suspects', 'does not know', 'not told', 'unknown'] as const;
export interface Knowledge { character: string; state: typeof knowledgeStates[number]; quote: string }
export interface MemoryVersion { time: number; title: string; text: string; knowledge: Knowledge[]; access: 'ai' | 'author'; disclosure: string }
export interface MemoryRecord extends MemoryVersion {
  id: string; kind: typeof memoryKinds[number]; status: 'suggested' | 'confirmed' | 'dismissed';
  certainty: 'established' | 'claim' | 'inference' | 'plan'; characters: string[];
  sourceAnchorId: string; quote: string; authorEstablished: boolean;
  provider: string; model: string; supersedes: string; history: MemoryVersion[];
}
export interface MemoryCandidate { kind: MemoryRecord['kind']; title: string; text: string; quote: string; certainty: MemoryRecord['certainty']; characters: string[]; knowledge: Knowledge[] }
export const memoryInstructions = `The "memory" array contains at most 12 items. Each item: {"kind":"fact|event|secret|thread|summary","title":"short title","text":"concise evidence-grounded description","quote":"exact unique supporting excerpt","certainty":"established|claim|inference|plan","characters":["exact character names"],"knowledge":[{"character":"name","state":"knows|believes|suspects|does not know|not told|unknown","quote":"exact supporting text within the item's quote"}]}.
Every memory item includes all fields; use empty arrays for absent characters or knowledge. Memory uses kind "thread", never "plot". Copy quotes as one contiguous span: never join disconnected sentences or omit intervening words. Include knowledge entries when the prose explicitly establishes knowing, not knowing, suspicion or non-disclosure. Keep chronology explicit: if someone learns something later in this excerpt, do not describe their earlier ignorance as their final state. Use separate events with supporting quotes for each stage. Include one summary reflecting the final state and meaningful changes. A secret's hiding place and its purpose are different facts: learning one does not imply learning the other.
Include a concise summary of this excerpt, significant events/changing facts, unresolved or resolved threads, and secrets explicitly distinguished in the prose. Summaries describe this excerpt only, not the whole story. Keep title <=120, text <=1200, quote <=6000, each name <=120; at most 12 characters and 12 knowledge entries per item. Knowledge quotes <=1000. Evidence quotes must be exact and unique. Names must occur in the supporting quote. If identity is ambiguous, leave knowledge empty instead of resolving it. A secret about someone is not necessarily known to them. "Has not told" is NOT "does not know"; use "not told" unless ignorance is explicit. Dialogue claims, suspicions, plans, rumors and predictions are not established reality. Record only knowledge explicitly supported here; missing information is unknown. Never infer a revelation from model access. Do not invent facts or extend the story. All extracted memory is provisional.`;

const str = (v: unknown, max: number) => { if (typeof v !== 'string' || v.length > max) throw new Error('Invalid continuity text.'); return v; };
function knowledge(value: any): Knowledge[] {
  if (!Array.isArray(value) || value.length > 12) throw new Error('Invalid character knowledge.');
  return value.map(k => { if (!k || !knowledgeStates.includes(k.state)) throw new Error('Invalid knowledge state.'); return { character: str(k.character,120), state:k.state, quote:str(k.quote,1000) }; });
}
export function parseMemory(output: string, source: string): MemoryCandidate[] {
  const value = JSON.parse(output.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
  if (value.memory === undefined) return []; // Older analysis models/fixtures remain usable.
  if (!Array.isArray(value.memory) || value.memory.length > 12) throw new Error('Invalid continuity extraction.');
  return value.memory.map((m: any) => {
    if (!m || !memoryKinds.includes(m.kind) || !['established','claim','inference','plan'].includes(m.certainty) || !Array.isArray(m.characters) || m.characters.length > 12) throw new Error('Invalid continuity item.');
    const item: MemoryCandidate = {kind:m.kind,title:str(m.title,120),text:str(m.text,1200),quote:str(m.quote,6000),certainty:m.certainty,characters:m.characters.map((c:any)=>str(c,120)),knowledge:knowledge(m.knowledge)};
    if (!item.title.trim() || !item.text.trim() || !uniqueOffset(source,item.quote).found || item.characters.some(c=>!c.trim() || !item.quote.includes(c)) || item.knowledge.some(k=>!k.character.trim() || !item.quote.includes(k.character) || !uniqueOffset(item.quote,k.quote).found)) throw new Error('Continuity evidence could not be traced to the prose.');
    if(new Set(item.knowledge.map(k=>discoveryName(k.character))).size!==item.knowledge.length)throw new Error('Use one knowledge state per character for each fact and story position.');
    return item;
  });
}
export function validateMemory(value: unknown, anchors: Set<string>): MemoryRecord[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20000) throw new Error('Invalid continuity collection.');
  const ids = new Set<string>();
  const version = (m:any): MemoryVersion => { if (!m || !['ai','author'].includes(m.access) || !Number.isSafeInteger(m.time) || m.time < 0) throw new Error('Invalid continuity version.'); return {time:m.time,title:str(m.title,120),text:str(m.text,10000),knowledge:knowledge(m.knowledge),access:m.access,disclosure:str(m.disclosure,1000)}; };
  const records:MemoryRecord[] = value.map((m:any) => {
    const id = str(m.id,100); if (!id || ids.has(id)) throw new Error('Duplicate continuity identity.'); ids.add(id);
    if (!memoryKinds.includes(m.kind) || !['suggested','confirmed','dismissed'].includes(m.status) || !['established','claim','inference','plan'].includes(m.certainty) || !Array.isArray(m.characters) || m.characters.length > 12 || !Array.isArray(m.history) || m.history.length > 100) throw new Error('Invalid continuity record.');
    const sourceAnchorId = str(m.sourceAnchorId,100); if (sourceAnchorId && !anchors.has(sourceAnchorId)) throw new Error('Missing continuity source.');
    if (!sourceAnchorId && m.authorEstablished !== true) throw new Error('Continuity requires evidence or author establishment.');
    return {...version(m),id,kind:m.kind,status:m.status,certainty:m.certainty,characters:m.characters.map((c:any)=>str(c,120)),sourceAnchorId,quote:str(m.quote,6000),authorEstablished:m.authorEstablished===true,provider:str(m.provider,200),model:str(m.model,200),supersedes:str(m.supersedes,100),history:m.history.map(version)};
  });
  validateMemoryUpdates(records);
  return records;
}
export function validateMemoryUpdates(records:MemoryRecord[]) {
  const byId=new Map(records.map(m=>[m.id,m]));
  for(const record of records) {
    const seen=new Set([record.id]);let id=record.supersedes;
    while(id) {if(seen.has(id))throw new Error('Memory updates cannot replace themselves or form a cycle.');seen.add(id);const previous=byId.get(id);if(!previous)throw new Error('The earlier memory record no longer exists.');id=previous.supersedes;}
  }
}
export function memoryStale(m: MemoryRecord, doc: StudioDocument) { return !!m.sourceAnchorId && !doc.range(m.sourceAnchorId); }
export function memoryPosition(m: MemoryRecord, doc: StudioDocument) { return m.sourceAnchorId ? doc.range(m.sourceAnchorId)?.from ?? Infinity : 0; }
export function characterMemory(m: MemoryRecord, r: StoryReference) {
  const names = [r.name,...r.aliases ?? []].map(discoveryName);
  return [...m.characters,...m.knowledge.map(k=>k.character)].some(n=>names.includes(discoveryName(n)));
}
export function applyMemory(doc: StudioDocument, records: MemoryRecord[], sourceId: string, candidates: MemoryCandidate[], provider: string, model: string) {
  const source = doc.range(sourceId); if (!source) return 0;
  let count = 0;
  for (const c of candidates) {
    // Keep writer decisions and previous events. Source-specific fingerprints allow later revelations.
    const previous=records.find(m=>m.kind===c.kind && discoveryName(m.title)===discoveryName(c.title) && m.quote===c.quote);
    if(previous) {
      if(previous.status==='suggested' && !previous.history.length && memoryStale(previous,doc)) {Object.assign(previous,c,{sourceAnchorId:sourceId,time:Date.now(),provider,model});count++;}
      continue;
    }
    if (records.length >= 20000) break;
    const at = uniqueOffset(source.quote,c.quote); if (!at.found) continue;
    // Anchor the entire analyzed excerpt: a changed premise invalidates its derived memory.
    records.push({...c,id:crypto.randomUUID(),time:Date.now(),status:'suggested',sourceAnchorId:sourceId,
      authorEstablished:false,access:'ai',disclosure:c.kind==='secret' ? 'Keep concealed. Do not disclose through dialogue, narration or internal thoughts without the writer directing a reveal.' : '',provider,model,supersedes:'',history:[]}); count++;
  }
  return count;
}
export function rememberVersion(m: MemoryRecord) { m.history = [...m.history,{time:m.time,title:m.title,text:m.text,knowledge:structuredClone(m.knowledge),access:m.access,disclosure:m.disclosure}].slice(-100); }
