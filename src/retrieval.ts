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
export interface ContextReport { revision:number; model:string; capacity:number; reserve:number; inputUpperBound:number; inputTokens?:number; budgetMethod?:'provider-tokenizer'|'utf8-fallback'; strategy:string; items:ContextItem[]; omitted:{id:string;title:string;reason:string}[] }
const stop = new Set('the a an to of in on and or but as was were is are it he she they her his their that this with for had have not from at by be been i you we my me so'.split(' '));
export function terms(s:string) {
  return s.toLocaleLowerCase().replace(/[’']/g,"'").match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)?.map(t=>t.replace(/'s$/,'')).filter(t=>t.length>1&&!stop.has(t)).map(t=>t.length<5?t:t.replace(/ies$/,'y').replace(/(ch|sh|x)es$/,'$1').replace(/(?<!s)s$/,'').replace(/(pack|copy|return|cancel|close|hang|borrow)(?:ed|ing)$/,'$1')) ?? [];
}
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
// Query expansion retrieves evidence, never creates facts. These relation vocabularies
// help indirect questions find transfers, obligations, permissions and disclosures.
const relations = [
  /\b(borrow\w*|lent|loan\w*|lend\w*|owe\w*|belongs?\s+to|return\w*|custody|possession|owner\w*|holds?|holding|carr(?:y|ies|ied)|handed|gave|kept|keeps?|retains?|pocket\w*)\b/gi,
  /\b(promis\w*|due|deadline\w*|obligation\w*|favor\w*|favour\w*|agreement\w*)\b/gi,
  /\b(secret\w*|told|tell|learn\w*|disclos\w*|reveal\w*|conceal\w*|hidden|knew|knows?|knowledge)\b/gi,
  /\b(permi\w*|consent\w*|approv\w*|restrict\w*|publish\w*|public|private|share\w*|sharing|withheld)\b/gi,
];
export function continuityRanks(texts:string[],query:string,semantic=true,adjacencyLimit=texts.length) {
  const focus=(query.split(/\n\s*\n/u).at(-1)??query).slice(-1400),scores=rankPassages(texts,query,semantic),focused=rankPassages(texts,focus,false);
  const named=[...focus.matchAll(/\b(?:[A-Z][\p{L}'’-]+\s+){1,3}[A-Z][\p{L}'’-]+/gu)].map(m=>m[0].replace(/^(The|A|An) /,'').toLocaleLowerCase());
  const active=relations.filter(r=>{r.lastIndex=0;return r.test(focus);});
  const relationScores=texts.map(text=>active.reduce((sum,r)=>sum+Math.min(3,[...text.matchAll(new RegExp(r.source,'gi'))].length),0));
  const expanded=focus+' '+active.map(r=>texts.flatMap(t=>t.match(new RegExp(r.source,'gi'))??[]).slice(0,200).join(' ')).join(' ');
  const related=rankPassages(texts,expanded,false);
  for(let i=0;i<scores.length;i++)scores[i]+=focused[i]*3+related[i]+relationScores[i]*0.6;
  for(let i=0;i<scores.length;i++)for(const name of named)if(texts[i].toLocaleLowerCase().includes(name))scores[i]+=12;
  for(const name of named) {
    const head=name.split(/\s+/u).at(-1)!;
    if(head.length<4)continue;
    const states:number[]=[];
    for(let i=0;i<texts.length;i++)if(terms(texts[i]).includes(head)) {
      scores[i]+=6;
      if(active.some(r=>new RegExp(r.source,'i').test(texts[i])))states.push(i);
    }
    for(const i of states.slice(-3))scores[i]+=14;
  }
  // Follow distinctive subjects from strong evidence, not ubiquitous protagonist names.
  const bags=texts.map(t=>new Set(terms(t))),df=new Map<string,number>();
  for(const bag of bags)for(const t of bag)df.set(t,(df.get(t)??0)+1);
  const seedIds=scores.map((score,i)=>({score,i})).sort((a,b)=>b.score-a.score).slice(0,4).filter(x=>x.score>0);
  const subjects=new Set<string>();
  for(const seed of seedIds)for(const t of bags[seed.i])if((df.get(t)??0)>=2&&(df.get(t)??0)<=Math.max(3,texts.length*.12)&&t.length>3)subjects.add(t);
  const groups=new Map<string,number[]>();
  for(const subject of subjects){const ids=bags.flatMap((b,i)=>b.has(subject)?[i]:[]);if(ids.length>1)groups.set(subject,ids);}
  // Include both introduction and latest related evidence, without treating either as
  // automatically true (dialogue, plans and uncertainty retain their source labels).
  const evidence=new Set<number>();
  const queryTerms=new Set(terms(focus));
  for(const [subject,ids] of [...groups].sort((a,b)=>Number(queryTerms.has(b[0]))-Number(queryTerms.has(a[0]))||a[1].length-b[1].length).slice(0,12)) {
    const first=ids[0],last=ids.at(-1)!;
    if(queryTerms.has(subject)||active.length){evidence.add(first);evidence.add(last);}
  }
  for(const i of evidence)scores[i]+=3;
  // Adjacent paragraphs often carry a pronoun-based description or the outcome of a
  // transfer. Reserve evidence on either side of the strongest named-topic matches.
  const topicSeeds=scores.map((score,i)=>({score,i})).filter(x=>named.some(n=>texts[x.i].toLocaleLowerCase().includes(n))).sort((a,b)=>b.score-a.score).slice(0,3);
  for(const seed of topicSeeds)if(seed.i<adjacencyLimit)for(const i of [seed.i-1,seed.i+1])if(i>=0&&i<adjacencyLimit){scores[i]=Math.max(scores[i],seed.score*.85);evidence.add(i);}
  // A shared character or generic relation is not enough to identify an event.
  // Rank the current topic against the whole corpus, then favor its explicit
  // outcomes/corrections. Keep the original prose (including uncertainty), never
  // manufacture a "fact" from these lexical hints.
  const noise=new Set('said asked remember know think tell did does what which where when how why could would should still something anything someone before after first last next just back put get went came took looked good time day question answer'.split(' '));
  const topical=[...new Set(terms(focus))].filter(t=>!noise.has(t)&&df.has(t)&&(df.get(t)!/Math.max(1,texts.length))<.3);
  const weight=(t:string)=>Math.log(1+texts.length/(df.get(t)??1));
  const outcome=/\b(returned|collected|retired|completed|closed|cancelled|canceled|corrected|correction|finally|established|dated|replaced|hung|packed|stored|revealed|disclosed|told|gave|paid|settled)\b/i;
  const topicScores=bags.map(b=>topical.reduce((s,t)=>s+(b.has(t)?weight(t):0),0));
  // The current paragraph is an exact self-match, not a retrieval candidate.
  // Including it in the threshold suppresses every older resolution.
  const eligible=texts.map(t=>!query.includes(t));
  const best=Math.max(0,...topicScores.filter((_,i)=>eligible[i]));
  const quotes=[...focus.matchAll(/[“"]([^”"]+)[”"]/gu)].map(m=>m[1]);
  const intent=quotes.at(-1)??focus;
  const intentRanks=rankPassages(texts,intent,false);
  for(let i=0;i<texts.length;i++) {
    const matched=topical.filter(t=>bags[i].has(t));
    scores[i]+=topicScores[i]*3+intentRanks[i]*8;
    if(best>0&&topicScores[i]>=best*.45&&matched.length>=2&&outcome.test(texts[i])) {
      scores[i]+=40+12*i/Math.max(1,texts.length-1);evidence.add(i);
    }
  }
  // An earlier question often retrieves itself. Its adjacent answer or correction
  // is useful evidence too, but only expand the strongest *topic* matches.
  const seeds=topicScores.map((s,i)=>({s,i})).filter(x=>x.s>0&&eligible[x.i]).sort((a,b)=>b.s-a.s).slice(0,3);
  for(const seed of seeds)if(seed.i<adjacencyLimit&&/\?/.test(texts[seed.i]))for(const i of [seed.i+1,seed.i+2])if(i<adjacencyLimit){scores[i]=Math.max(scores[i],scores[seed.i]*.9);evidence.add(i);}
  // A recurring object in recent AI prose can carry a stale implication even when
  // the writer's next line asks about something else. Retrieve its last explicit
  // outcome rather than letting the implication become the only available account.
  const pairs=new Map<string,number>();
  for(const match of query.toLocaleLowerCase().matchAll(/\b([\p{L}]{4,})\s+([\p{L}]{4,})\b/gu)) {
    const pair=terms(match[0]);if(pair.length!==2||pair.some(t=>noise.has(t)||(df.get(t)??texts.length)>texts.length*.08))continue;
    const key=pair.join(' ');pairs.set(key,(pairs.get(key)??0)+1);
  }
  for(const [pair,count]of pairs)if(count>=2){const words=pair.split(' ');const resolved=texts.flatMap((text,i)=>eligible[i]&&words.every(t=>bags[i].has(t))&&outcome.test(text)?[i]:[]).slice(-2);for(const i of resolved){scores[i]+=180;evidence.add(i);}}
  return {scores,evidence};
}
export interface ContextOptions { capacity:number; reserve:number; semantic:boolean }
export function readContextOptions(v:any):ContextOptions {
  if(!v || !Number.isInteger(v.capacity) || v.capacity<4096 || v.capacity>2000000 || !Number.isInteger(v.reserve) || v.reserve<1024 || v.reserve>131072 || v.reserve>=v.capacity) throw new Error('Choose a context capacity of 4,096–2,000,000 tokens and a smaller output/reasoning reserve of at least 1,024.');
  return {capacity:v.capacity,reserve:v.reserve,semantic:v.semantic!==false};
}
export function assembleContext(doc:StudioDocument, refs:StoryReference[], memory:MemoryRecord[], request:ContinuationRequest, options:ContextOptions, target?:{from:number;to:number}, budgetScale=1) {
  const config=readContextOptions(options), cutoff=target?.to ?? doc.state.doc.content.size;
  const report:ContextReport={revision:doc.revision,model:request.model,capacity:config.capacity,reserve:config.reserve,inputUpperBound:0,strategy:config.semantic?'Exact matching + local corpus semantic expansion':'Exact / text matching',items:[],omitted:[]};
  const base={...request,memoryContext:undefined,contextTruncated:true};
  const estimate=(text:string)=>Math.ceil(byteCount(text)/budgetScale);
  const fixed=estimate(instructions({...base,edit:undefined})) + 1024;
  // UTF-8 bytes conservatively bound input token use; never assume 4 characters == 1 token.
  // The payload safety cap is independent of the selected model's context capacity.
  const available=Math.min(240000,config.capacity-config.reserve-fixed);
  if(available<1024) throw new Error('The context budget is too small for your notes and directions. Increase capacity, reduce the reserve, or shorten directions in Story Discovery → Writing Context.');
  const source=target ? doc.state.doc.textBetween(target.from,target.to,'\n\n','\n') : doc.text.trim();
  if(target && estimate(source)*2>available*0.7) throw new Error('This selection is too large for the configured context budget. Select a smaller passage or increase the model capacity.');
  const recentBudget=Math.floor(available*0.55);
  let manuscript=target?source:boundedBytes(source,Math.min(240000,recentBudget*budgetScale),true),edit:PassageEdit|undefined;
  if(target && request.edit) {
    const remaining=Math.max(0,recentBudget-estimate(source)*2);
    const before=doc.state.doc.textBetween(0,target.from,'\n\n','\n'), after=doc.state.doc.textBetween(target.to,doc.state.doc.content.size,'\n\n','\n');
    let beforeBudget=Math.min(byteCount(before),Math.ceil(remaining*budgetScale/2));
    const afterBudget=Math.min(byteCount(after),remaining*budgetScale-beforeBudget); beforeBudget=Math.min(byteCount(before),remaining*budgetScale-afterBudget);
    edit={...request.edit,text:source,before:boundedBytes(before,beforeBudget,true),after:boundedBytes(after,afterBudget)};
  }
  // Ownership helps broad matching but must not masquerade as the final question's
  // named topic (otherwise every callback can retrieve the protagonist's introduction).
  const query=[request.collaboration?.aiCharacters ?? '',target?`${edit?.before.slice(-1600)} ${source} ${edit?.after.slice(0,800)}`:manuscript.slice(-3200),request.direction??''].filter(Boolean).join('\n\n');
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
    const focus=query.split(/\n\s*\n/).at(-1)??query;
    // A partial proper name can identify Dev Kellan; a generic "box" must not
    // promote the Junction Box sheet over a question about exhibition boxes.
    const specific=terms(names.flatMap(n=>n.match(/\b[A-Z][\p{L}'’-]+/gu)??[]).join(' ')).filter(t=>terms(focus).includes(t)&&!terms(request.collaboration?.aiCharacters??'').includes(t)&&!terms(request.collaboration?.humanCharacters??'').includes(t));
    const score=rankPassages([r.text],query,false)[0]+(match?12:0)+(specific.length?200:0);
    const state=r.discovery?.status==='suggested'?'PROVISIONAL discovery':'Writer reference (may include plans)';
    candidates.push({item:{kind:'reference',id:r.id,title:r.name,content:r.text+(r.quote?`\nSource passage: ${r.quote}`:''),state,reason:match?'Name / alias in current context':'Text relevance'},score});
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
  const all=passages(doc,cutoff);
  // Reference/memory evidence needs the same relevance scale as prose. Otherwise
  // stronger paragraph ranking can silently crowd saved continuity out entirely.
  const ranked=continuityRanks([...all.map(p=>p.text),...candidates.map(c=>`${c.item.title}\n${c.item.content}`)],query,config.semantic,all.length),ranks=ranked.scores;
  candidates.forEach((candidate,i)=>{candidate.score+=ranks[all.length+i];});
  for(let i=0;i<all.length;i++) {
    const p=all[i]; if(manuscript.includes(p.text) || target && p.from<target.to && p.to>target.from) continue;
    candidates.push({item:{kind:'passage',id:p.id,title:p.title,content:p.text,state:'Original prose; dialogue may contain claims',reason:ranked.evidence.has(i)?'Related subject · introduction or latest evidence':'Focused manuscript retrieval',from:p.from,to:p.to},score:ranks[i]});
  }
  candidates.sort((a,b)=>b.score-a.score || (b.item.from??0)-(a.item.from??0));
  let memoryContext='';
  const cost=()=>estimate(instructions({...base,edit,memoryContext}))+estimate(manuscript)+256;
  const inputLimit=config.capacity-config.reserve;
  for(const candidate of candidates) {
    const item=candidate.item;
    if(candidate.score<=0) {if(item.kind!=='passage') omitted(item.id,item.title,'Not relevant to this request');continue;}
    const next=memoryContext+`\n${JSON.stringify(item)}\n`;
    if(byteCount(next)>120000 || estimate(instructions({...base,edit,memoryContext:next}))+estimate(manuscript)+256>inputLimit || report.items.length>=47) {if(item.kind!=='passage') omitted(item.id,item.title,'Context budget');continue;}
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
  if(value.inputTokens!==undefined&&(!Number.isSafeInteger(value.inputTokens)||value.inputTokens<1)||value.budgetMethod!==undefined&&!['provider-tokenizer','utf8-fallback'].includes(value.budgetMethod))throw new Error('Invalid token accounting.');
  if(typeof value.model!=='string'||typeof value.strategy!=='string') throw new Error('Invalid context record.');
  for(const i of value.items) if(!i || ['kind','id','title','content','state','reason'].some(k=>typeof i[k]!=='string') || [i.from,i.to].some(p=>p!==undefined&&(!Number.isInteger(p)||p<0))) throw new Error('Invalid context item.');
  for(const i of value.omitted) if(!i||['id','title','reason'].some(k=>typeof i[k]!=='string')) throw new Error('Invalid omitted context.');
  return structuredClone(value);
}
