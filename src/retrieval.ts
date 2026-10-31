import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import type { MemoryRecord } from './continuity.ts';
import { memoryPosition, memoryStale } from './continuity.ts';
import { discoveryStale, visibleReference } from './discovery.ts';
import { instructions } from './providers/types.ts';
import type { ContinuationRequest } from './providers/types.ts';
import type { PassageEdit } from './providers/editing.ts';

export const byteCount = (s:string) => new TextEncoder().encode(s).length;
export function boundedBytes(s:string, max:number, end=false) {
  if (byteCount(s)<=max) return s;
  const chars=Array.from(s); let out='', used=0;
  for (let i=end?chars.length-1:0; end?i>=0:i<chars.length; end?i--:i++) { const n=byteCount(chars[i]); if(used+n>max) break; used+=n; out=end?chars[i]+out:out+chars[i]; }
  return out;
}
export interface ContextItem { kind:string; id:string; title:string; content:string; state:string; reason:string; from?:number; to?:number }
export interface ContextReport { revision:number; model:string; capacity:number; reserve:number; inputUpperBound:number; strategy:string; items:ContextItem[]; omitted:{id:string;title:string;reason:string}[] }
const stop = new Set('the a an to of in on and or but as was were is are it he she they her his their that this with for had have not from at by be been i you we my me so'.split(' '));
export function terms(s:string) { return s.toLocaleLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)?.filter(t=>t.length>1&&!stop.has(t)) ?? []; }
interface Passage {id:string;text:string;from:number;to:number; title:string}
function passages(doc:StudioDocument, cutoff:number) {
  const result:Passage[]=[]; let section='Opening scene';
  doc.state.doc.forEach((node,pos)=> {
    if(pos>=cutoff) return;
    if(node.type.name==='heading') section=node.textContent;
    if(node.type.name==='horizontal_rule') section=node.attrs.name || 'Scene break';
    if(!node.isTextblock || !node.textContent.trim()) return;
    const to=Math.min(pos+1+node.content.size,cutoff),text=doc.state.doc.textBetween(pos+1,to,'\n\n','\n');
    for(let offset=0;offset<text.length;offset+=1800) {const part=text.slice(offset,offset+2200); result.push({id:`${node.attrs.passageId}:${offset}`,text:part,from:pos+1+offset,to:pos+1+offset+part.length,title:section}); if(offset+2200>=text.length) break;}
  }); return result;
}
/** Local corpus semantics: two-hop TF-IDF relevance diffusion through shared terms.
 * No network or downloaded embedding model. Exact/text scoring remains the fallback.
 * Related vocabulary is learned only from this manuscript; it is not a pretrained language model.
 */
export function rankPassages(texts:string[],query:string,semantic=true) {
  const bags=texts.map(s=>new Set(terms(s))),df=new Map<string,number>();
  for(const bag of bags) for(const t of bag) df.set(t,(df.get(t)??0)+1);
  const weights=new Map([...new Set(terms(query))].map(t=>[t,1]));
  const score=(bag:Set<string>,w:Map<string,number>)=> { let n=0; for(const t of bag) n+=(w.get(t)??0)*Math.log(1+texts.length/(df.get(t)??1)); return n/Math.sqrt(Math.max(1,bag.size)); };
  const exact=bags.map(b=>score(b,weights));
  if(!semantic || !exact.some(n=>n>0)) return exact;
  const seeds=exact.map((s,i)=>({s,i})).sort((a,b)=>b.s-a.s).slice(0,5).filter(x=>x.s>0);
  const expanded=new Map<string,number>();
  for(const seed of seeds) for(const term of bags[seed.i]) if(!weights.has(term)) expanded.set(term,Math.max(expanded.get(term)??0,seed.s/(1+(df.get(term)??1))));
  return exact.map((s,i)=>s+0.15*score(bags[i],expanded));
}
export interface ContextOptions { capacity:number; reserve:number; semantic:boolean }
export function readContextOptions(v:any):ContextOptions {
  if(!v || !Number.isInteger(v.capacity) || v.capacity<4096 || v.capacity>2000000 || !Number.isInteger(v.reserve) || v.reserve<1024 || v.reserve>131072 || v.reserve>=v.capacity) throw new Error('Choose a context capacity of 4,096–2,000,000 tokens and a smaller output/reasoning reserve of at least 1,024.');
  return {capacity:v.capacity,reserve:v.reserve,semantic:v.semantic!==false};
}
export function assembleContext(doc:StudioDocument, refs:StoryReference[], memory:MemoryRecord[], request:ContinuationRequest, options:ContextOptions, target?:{from:number;to:number}) {
  const config=readContextOptions(options), cutoff=target?.to ?? doc.state.doc.content.size;
  const report:ContextReport={revision:doc.revision,model:request.model,capacity:config.capacity,reserve:config.reserve,inputUpperBound:0,strategy:config.semantic?'Exact matching + local corpus semantic expansion':'Exact / text matching',items:[],omitted:[]};
  const base={...request,memoryContext:undefined,contextTruncated:true};
  const fixed=byteCount(instructions({...base,edit:undefined})) + 1024;
  // UTF-8 bytes conservatively bound input token use; never assume 4 characters == 1 token.
  // The payload safety cap is independent of the selected model's context capacity.
  const available=Math.min(240000,config.capacity-config.reserve-fixed);
  if(available<1024) throw new Error('The context budget is too small for your notes and directions. Increase capacity, reduce the reserve, or shorten directions in Story Discovery → Writing Context.');
  const source=target ? doc.state.doc.textBetween(target.from,target.to,'\n\n','\n') : doc.text.trim();
  if(target && byteCount(source)*2>available*0.7) throw new Error('This selection is too large for the configured context budget. Select a smaller passage or increase the model capacity.');
  const recentBudget=Math.floor(available*0.55);
  let manuscript=target?source:boundedBytes(source,recentBudget,true),edit:PassageEdit|undefined;
  if(target && request.edit) {
    const remaining=Math.max(0,recentBudget-byteCount(source)*2);
    const before=doc.state.doc.textBetween(0,target.from,'\n\n','\n'), after=doc.state.doc.textBetween(target.to,doc.state.doc.content.size,'\n\n','\n');
    let beforeBudget=Math.min(byteCount(before),Math.ceil(remaining/2));
    const afterBudget=Math.min(byteCount(after),remaining-beforeBudget); beforeBudget=Math.min(byteCount(before),remaining-afterBudget);
    edit={...request.edit,text:source,before:boundedBytes(before,beforeBudget,true),after:boundedBytes(after,afterBudget)};
  }
  const query=[target?`${edit?.before.slice(-1600)} ${source} ${edit?.after.slice(0,800)}`:manuscript.slice(-3200),request.collaboration?.aiCharacters ?? '',request.direction??''].join(' ');
  report.items.push({kind:'manuscript',id:'current',title:target?'Revision target and nearby prose':'Recent manuscript',content:edit?JSON.stringify({before:edit.before,target:source,after:edit.after}):manuscript,state:'source prose',reason:'Immediate writing context',...(target??{})});
  let omittedCount=0;
  const omitted=(id:string,title:string,reason:string)=>{omittedCount++;if(report.omitted.length<500)report.omitted.push({id,title,reason});};
  const privateAnchors=new Set(memory.filter(m=>m.access==='author').map(m=>m.sourceAnchorId).filter(Boolean));
  const superseded=new Set(memory.filter(m=>m.status==='confirmed' && !memoryStale(m,doc) && memoryPosition(m,doc)<=cutoff && (!target || !m.sourceAnchorId || (doc.range(m.sourceAnchorId)?.to??Infinity)<=cutoff)).map(m=>m.supersedes).filter(Boolean));
  const candidates:{item:ContextItem;score:number}[]=[];
  for(const r of refs) {
    if(!['character','location','lore','plot'].includes(r.kind)) continue;
    if(!visibleReference(r)||discoveryStale(r,doc)) {omitted(r.id,r.name,'Dismissed, merged or stale reference');continue;}
    if(r.anchorId && !doc.range(r.anchorId)) {omitted(r.id,r.name,'Source changed');continue;}
    const at=r.anchorId?doc.range(r.anchorId)?.from:r.passageId?doc.passage(r.passageId)?.pos:0;
    if(target && ((at && at>cutoff) || r.discovery && (doc.range(r.discovery.sourceAnchorId)?.to??Infinity)>cutoff)) {omitted(r.id,r.name,'Later than revision target');continue;}
    if(r.discovery && privateAnchors.has(r.discovery.sourceAnchorId)) {omitted(r.id,r.name,'Shares author-only evidence');continue;}
    const names=[r.name,...r.aliases??[]],match=names.some(n=>query.toLocaleLowerCase().includes(n.toLocaleLowerCase()));
    const score=rankPassages([r.text],query,false)[0]+(match?12:0);
    const state=r.discovery?.status==='suggested'?'PROVISIONAL discovery':'Writer reference (may include plans)';
    candidates.push({item:{kind:'reference',id:r.id,title:r.name,content:r.text,state,reason:match?'Name / alias in current context':'Text relevance'},score});
  }
  for(const m of memory) {
    let reason='';
    if(m.access==='author') reason='Author only'; else if(m.status==='dismissed') reason='Dismissed'; else if(memoryStale(m,doc)) reason='Source changed'; else if(memoryPosition(m,doc)>cutoff || target && m.sourceAnchorId && (doc.range(m.sourceAnchorId)?.to??Infinity)>cutoff) reason='Later than revision target'; else if(superseded.has(m.id)) reason='Superseded by confirmed update'; else if(m.kind==='summary' && privateAnchors.has(m.sourceAnchorId)) reason='Shares author-only evidence';
    if(reason) {omitted(m.id,m.title,reason);continue;}
    const aiNames=request.collaboration?.aiCharacters.toLocaleLowerCase()??'';
    const own=m.knowledge.some(k=>k.state==='knows' && !!k.character && new RegExp(`(?:^|[^\\p{L}\\p{N}])${k.character.toLocaleLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?=$|[^\\p{L}\\p{N}])`,'u').test(aiNames));
    const score=rankPassages([`${m.title} ${m.text} ${m.characters.join(' ')}`],query,false)[0]+(own?25:0)+(m.kind==='summary'?1:0);
    const content=JSON.stringify({description:m.text,certainty:m.certainty,characters:m.characters,knowledge:m.knowledge,disclosure:m.disclosure,source:m.quote,storyPosition:memoryPosition(m,doc)});
    candidates.push({item:{kind:m.kind,id:m.id,title:m.title,content,state:m.status==='suggested'?'PROVISIONAL — not established':`Writer confirmed · ${m.certainty}`,reason:own?'Active AI character knowledge':'Relevant story memory',from:memoryPosition(m,doc)},score});
  }
  const all=passages(doc,cutoff), ranks=rankPassages(all.map(p=>p.text),query,config.semantic);
  for(let i=0;i<all.length;i++) {
    const p=all[i]; if(manuscript.includes(p.text) || target && p.from<target.to && p.to>target.from) continue;
    candidates.push({item:{kind:'passage',id:p.id,title:p.title,content:p.text,state:'Original prose; dialogue may contain claims',reason:'Manuscript retrieval',from:p.from,to:p.to},score:ranks[i]});
  }
  candidates.sort((a,b)=>b.score-a.score || (b.item.from??0)-(a.item.from??0));
  let memoryContext='';
  const cost=()=>byteCount(instructions({...base,edit,memoryContext}))+byteCount(manuscript)+256;
  const inputLimit=config.capacity-config.reserve;
  for(const candidate of candidates) {
    const item=candidate.item;
    if(candidate.score<=0) {if(item.kind!=='passage') omitted(item.id,item.title,'Not relevant to this request');continue;}
    const next=memoryContext+`\n${JSON.stringify(item)}\n`;
    if(byteCount(next)>120000 || byteCount(instructions({...base,edit,memoryContext:next}))+byteCount(manuscript)+256>inputLimit || report.items.length>=47) {if(item.kind!=='passage') omitted(item.id,item.title,'Context budget');continue;}
    memoryContext=next; report.items.push(item);
  }
  report.inputUpperBound=cost();
  if(report.inputUpperBound>inputLimit) throw new Error('The request exceeds the configured input budget. Shorten directions or select a smaller passage.');
  const includedPassages=report.items.filter(i=>i.kind==='passage').length;
  if(all.length>includedPassages) omitted('other-prose','Other manuscript passages','Not selected or already represented by recent prose; the manuscript remains intact');
  if(omittedCount>500)report.omitted.push({id:'more',title:`${omittedCount-500} additional omissions`,reason:'Inspection list capped at 500 entries'});
  report.items.push({kind:'instructions',id:'instructions',title:'Writing settings, ownership & directions',state:'Request instructions',reason:'Exact instructions supplied with the prose (retrieved context listed separately)',content:instructions({...base,edit,memoryContext:undefined})});
  return {manuscript,edit,memoryContext,report};
}

export function validateContextReport(value:any):ContextReport|undefined {
  if(value===undefined) return;
  if(!value || JSON.stringify(value).length>600000 || !Array.isArray(value.items) || value.items.length>48 || !Array.isArray(value.omitted) || value.omitted.length>30001) throw new Error('Invalid context history.');
  for(const key of ['revision','capacity','reserve','inputUpperBound']) if(!Number.isSafeInteger(value[key])||value[key]<0) throw new Error('Invalid context budget.');
  if(typeof value.model!=='string'||typeof value.strategy!=='string') throw new Error('Invalid context record.');
  for(const i of value.items) if(!i || ['kind','id','title','content','state','reason'].some(k=>typeof i[k]!=='string') || [i.from,i.to].some(p=>p!==undefined&&(!Number.isInteger(p)||p<0))) throw new Error('Invalid context item.');
  for(const i of value.omitted) if(!i||['id','title','reason'].some(k=>typeof i[k]!=='string')) throw new Error('Invalid omitted context.');
  return structuredClone(value);
}
