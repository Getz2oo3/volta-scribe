import test from 'node:test';
import assert from 'node:assert/strict';
import { StudioDocument } from '../src/editor/document.ts';
import { applyMemory, memoryStale, parseMemory, validateMemory } from '../src/continuity.ts';
import type { MemoryRecord, MemoryCandidate } from '../src/continuity.ts';
import { assembleContext, byteCount, rankPassages, validateContextReport } from '../src/retrieval.ts';
import { instructions } from '../src/providers/types.ts';
import type { ContinuationRequest } from '../src/providers/types.ts';
import { discoveryChunks, parseAnalysis } from '../src/discovery.ts';
import { modelBudget } from '../src/context-controls.ts';
import { StoryStore } from '../src/server/story-store.ts';
import { writingDefaults } from '../src/providers/writing.ts';
import { validateStory } from '../src/story.ts';

const request=(extra:Partial<ContinuationRequest>={}):ContinuationRequest=>({model:'fixture',manuscript:'',length:'brief',signal:new AbortController().signal,collaboration:{mode:'roleplay',humanCharacters:'Fran',aiCharacters:'Megan'},...extra});
const config={capacity:32768,reserve:8192,semantic:true};
const record=(extra:Partial<MemoryRecord>={}):MemoryRecord=>({id:crypto.randomUUID(),kind:'secret',title:'Megan’s hidden past',text:'Megan hid the key.',quote:'',characters:['Megan'],knowledge:[{character:'Megan',state:'knows',quote:''},{character:'Fran',state:'unknown',quote:''}],status:'confirmed',certainty:'established',access:'ai',disclosure:'Keep concealed.',sourceAnchorId:'',authorEstablished:true,provider:'',model:'',time:1,supersedes:'',history:[],...extra});

test('secrets and knowledge require exact evidence and retain not-told versus ignorance',()=>{
  const source='Megan hid the key. Megan had never told Fran.';
  const c:MemoryCandidate={kind:'secret',title:'Hidden key',text:'Megan hid the key and has not told Fran.',certainty:'established',characters:['Megan','Fran'],quote:source,knowledge:[{character:'Fran',state:'not told',quote:'Megan had never told Fran.'}]};
  assert.equal(parseMemory(JSON.stringify({memory:[c]}),source)[0].knowledge[0].state,'not told');
  assert.throws(()=>parseMemory(JSON.stringify({memory:[{...c,knowledge:[{character:'Dino',state:'knows',quote:'Megan hid the key.'}]}]}),source));
  assert.throws(()=>parseMemory(JSON.stringify({memory:[{...c,quote:'Invented evidence.'}]}),source));
  const doc=new StudioDocument([source]),anchor=doc.anchor(1,source.length+1)!,memory:MemoryRecord[]=[];
  assert.equal(applyMemory(doc,memory,anchor.id,[c],'local','fixture'),1);
  memory[0].status='dismissed';assert.equal(applyMemory(doc,memory,anchor.id,[c],'local','fixture'),0);
  doc.dispatch(doc.state.tr.insertText('found',7,10));assert.equal(memoryStale(memory[0],doc),true);
});

test('direct full-manuscript retrieval works without discovery and budgets actual assembled input',()=>{
  const doc=new StudioDocument(['Fran cannot swim. She nearly drowned at Bellhaven.', ...Array.from({length:100},(_,i)=>`Ordinary travel day ${i}. `+'The weather was calm. '.repeat(30)), 'At Bellhaven, Megan asked Fran to swim across the inlet.']);
  const original=doc.text,ctx=assembleContext(doc,[],[],request(),config);
  assert.match(ctx.memoryContext,/Fran cannot swim/);assert.ok(ctx.manuscript.endsWith('swim across the inlet.'));
  assert.equal(doc.text,original);assert.ok(ctx.report.inputUpperBound+config.reserve<=config.capacity);
  const actual=byteCount(instructions({...request(),memoryContext:ctx.memoryContext,contextTruncated:true}))+byteCount(ctx.manuscript);
  assert.ok(actual<=ctx.report.inputUpperBound);assert.ok(validateContextReport(ctx.report));
  const small=assembleContext(doc,[],[],request(),{capacity:16384,reserve:4096,semantic:false});
  assert.ok(small.report.inputUpperBound+4096<=16384);assert.match(small.report.strategy,/Exact/);
});

test('local corpus semantic expansion reaches related vocabulary and text fallback stays independent',()=>{
  const texts=['Mara studies starships and spacecraft.','A spacecraft requires a navigation crystal.','The orchard needs rain.'];
  const exact=rankPassages(texts,'starships',false),semantic=rankPassages(texts,'starships',true);
  assert.equal(exact[1],0);assert.ok(semantic[1]>0);assert.equal(semantic[2],0);
});

test('context excludes author-only, stale, dismissed, future and superseded memory; active character secrets remain usable',()=>{
  const doc=new StudioDocument(['Megan entered the room.', 'Fran learned the password.', 'Megan waited.']);
  const first=doc.anchor(1,23)!,second=doc.anchor(25,51)!;
  const own=record(),privateRecord=record({title:'Author private',text:'PRIVATE_RECORD_927',access:'author'}),stale=record({title:'Stale',sourceAnchorId:'missing',authorEstablished:false}),dismissed=record({status:'dismissed'}),future=record({title:'Future knowledge',sourceAnchorId:second.id,authorEstablished:false});
  const older=record({kind:'fact',title:'Megan location old',text:'Megan is in Bellhaven.'}),newer=record({kind:'fact',title:'Megan location now',text:'Megan is in the room.',supersedes:older.id});
  const mem=[own,privateRecord,stale,dismissed,future,older,newer];
  const ctx=assembleContext(doc,[],mem,request(),config);
  assert.doesNotMatch(ctx.memoryContext,/PRIVATE_RECORD_927/);assert.ok(ctx.report.items.some(i=>i.id===own.id));
  for(const m of [privateRecord,stale,dismissed,older])assert.ok(!ctx.report.items.some(i=>i.id===m.id));
  const target={from:first.from,to:first.to},edit={action:'grammar' as const,text:first.quote,before:'',after:'',instruction:'',scope:'selection' as const};
  const early=assembleContext(doc,[],mem,request({edit}),config,target);
  assert.ok(!early.report.items.some(i=>i.id===future.id));assert.equal(early.edit?.text,first.quote);
  assert.ok(early.report.omitted.some(i=>i.id===future.id&&i.reason.includes('Later')));
});

test('changed evidence removes summaries and facts from context until reviewed or rebuilt',()=>{
  const text='Megan holds the brass key.',doc=new StudioDocument([text,'Megan examines the key.']),anchor=doc.anchor(1,text.length+1)!;
  const memory=[record({kind:'summary',sourceAnchorId:anchor.id,quote:text,authorEstablished:false,status:'suggested'})];
  doc.dispatch(doc.state.tr.insertText('silver',16,21));assert.equal(memoryStale(memory[0],doc),true);
  const ctx=assembleContext(doc,[],memory,request(),config);assert.ok(!ctx.report.items.some(i=>i.id===memory[0].id));
  assert.ok(discoveryChunks(doc).every(c=>c.text===doc.state.doc.textBetween(c.from,c.to,'\n\n','\n')));
});

test('knowledge, access and context evidence persist through SQLite export/import; malformed records are rejected',()=>{
  const doc=new StudioDocument(['Megan keeps a secret.']),anchor=doc.anchor(1,21)!;
  const memory=[record({sourceAnchorId:anchor.id,authorEstablished:false,quote:anchor.quote})],ctx=assembleContext(doc,[],memory,request(),config);
  const snapshot={format:1 as const,title:'Memory test',editor:doc.serialize([anchor.id]),notes:'',collaboration:{mode:'roleplay' as const,humanCharacters:'Fran',aiCharacters:'Megan'},writing:writingDefaults,length:'brief' as const,direction:'',mode:'manual' as const,paused:true,references:[],memory,generations:[{id:'request',time:1,sourceRevision:0,provider:'fixture',model:'fixture',action:'Continue',status:'completed' as const,output:'Megan waited.',settings:'{}',sourceChanged:false,context:ctx.report}],appearance:{theme:'midnight' as const,size:20,leading:1.85,margin:40,paragraph:1,font:'literary' as const,typewriter:false}};
  const store=new StoryStore(':memory:');try{const saved=store.create(snapshot),copy=store.import(JSON.parse(JSON.stringify(store.export(saved.id))));assert.deepEqual(copy.snapshot.memory,validateMemory(memory,new Set([anchor.id])));assert.deepEqual(copy.snapshot.generations![0].context,ctx.report);}finally{store.close();}
  assert.throws(()=>validateMemory([{...memory[0],access:'invalid'}],new Set([anchor.id])));
  assert.throws(()=>validateStory({...snapshot,memory:[{...memory[0],sourceAnchorId:'missing'}]}));
});

test('context budgets preserve Unicode and reject oversized targets rather than silently shortening them',()=>{
  const doc=new StudioDocument(['星空🌙 '.repeat(5000),'Megan waits.']);const ctx=assembleContext(doc,[],[],request(),config);
  assert.equal(Buffer.from(ctx.manuscript).toString(),ctx.manuscript);
  assert.throws(()=>assembleContext(doc,[],[],request({edit:{action:'polish',text:doc.text,before:'',after:'',instruction:''}}),config,{from:1,to:doc.state.doc.firstChild!.nodeSize-1}),/selection is too large/);
});

test('partial extraction preserves only independently validated suggestions and reports every rejected entry',()=>{
  const source='Megan hid the key. Fran did not know about the key.';
  const c={kind:'character',name:'Megan',text:'Megan hid a key.',quote:'Megan hid the key.',mention:'Megan'};
  const m={kind:'secret',title:'Hidden key',text:'Megan hid the key.',quote:source,certainty:'established',characters:['Megan','Fran'],knowledge:[{character:'Fran',state:'does not know',quote:'Fran did not know about the key.'}]};
  const result=parseAnalysis(JSON.stringify({candidates:[c,{...c,quote:'Megan found the key.'}],memory:[m,{...m,knowledge:[...m.knowledge,{...m.knowledge[0],state:'knows'}]}]}),source);
  assert.equal(result.candidates.length,1);assert.equal(result.memory.length,1);assert.equal(result.rejected,2);
  assert.equal(result.issues.length,2);assert.equal(result.issues[0].title,'Megan');assert.match(result.issues[0].reason,/exact, unambiguous/);assert.doesNotMatch(result.issues[0].reason,/No records were added/);assert.match(result.issues[1].reason,/one knowledge state/);
  assert.throws(()=>parseAnalysis('{"candidates": []',source),/valid discovery JSON/);
  const rejected=parseAnalysis(JSON.stringify({candidates:[{...c,mention:'unknown'}]}),source);
  assert.deepEqual(rejected.candidates,[]);assert.deepEqual(rejected.memory,[]);assert.equal(rejected.rejected,1);assert.equal(rejected.issues.length,1);
});

test('future evidence does not supersede earlier knowledge; invalid update chains are rejected',()=>{
  const doc=new StudioDocument(['Megan hid the key.','Fran learned about the key.']);
  const old=record({title:'Megan hides a key'}),span=doc.anchor(1,doc.state.doc.content.size-1)!;
  const update=record({sourceAnchorId:span.id,authorEstablished:false,supersedes:old.id,title:'Fran learns about the key'});
  const edit={action:'grammar' as const,text:'Megan hid the key.',before:'',after:'',instruction:''};
  const ctx=assembleContext(doc,[],[old,update],request({edit}),config,{from:1,to:18});
  assert.ok(ctx.report.items.some(i=>i.id===old.id));assert.ok(!ctx.report.items.some(i=>i.id===update.id));
  assert.throws(()=>validateMemory([{...old,supersedes:old.id}],new Set()),/cycle/);
  assert.throws(()=>validateMemory([{...old,supersedes:update.id},{...update,sourceAnchorId:'',authorEstablished:true}],new Set()),/cycle/);
});

test('model budgets honor published capacity and the configured native output ceiling',()=>{
  assert.equal(modelBudget({id:'fixture',name:'Fixture',contextTokens:200000,outputReserveTokens:32768}).reserve,32768);
  assert.equal(modelBudget({id:'local',name:'Local',contextTokens:8192}).capacity,8192);
  assert.throws(()=>modelBudget({id:'fixture',name:'Fixture',outputReserveTokens:32768},config),/Reserve at least/);
  const unknown=modelBudget({id:'manual',name:'Manual',outputReserveTokens:32768});assert.ok(unknown.capacity>unknown.reserve);
});
