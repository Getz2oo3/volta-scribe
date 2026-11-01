import test from 'node:test';
import assert from 'node:assert/strict';
import { StudioDocument } from '../src/editor/document.ts';
import { assembleContext, validateContextReport } from '../src/retrieval.ts';
import { fitMeasuredContext } from '../src/context-budget.ts';
import { ReplayGuard } from '../src/replay-guard.ts';
import { recordDiscoveryFailure, recordDiscoveryScan, retryDiscardedScans, retryableDiscovery, readDiscoveryFailure } from '../src/discovery.ts';

const config={capacity:16384,reserve:4096,semantic:true};
const request=()=>({model:'fixture',manuscript:'',length:'balanced' as const,signal:new AbortController().signal});
const filler=Array.from({length:160},(_,i)=>`The market meeting ${i} concerned roof repairs and the regular ferry schedule. Everyone waited for the clerk to finish the report. `.repeat(3));
test('completed transfers and packed items survive unrelated recent conversation and self-matching questions',()=>{
 const doc=new StudioDocument(['The gallery planned a public display of the harbor photographs.','Rosa made a copy of Ilan’s photograph and returned the original that afternoon. Ilan signed the receipt and carried it home.',...filler.slice(0,75),'The display closed. They packed all twelve photographs into crates R and S and locked them upstairs.',...filler.slice(75),'Rosa finished checking the roof repair schedule. Ilan asked about the old gallery photograph. “Did we finish that loan? And where are the packed display photographs now?”']);
 const ctx=assembleContext(doc,[],[],request(),config),text=ctx.report.items.map(i=>i.content).join('\n');
 assert.match(text,/returned the original that afternoon/);assert.match(text,/crates R and S/);assert.ok(ctx.report.inputUpperBound+config.reserve<=config.capacity);
});
test('a repeatedly mentioned object retrieves its resolved event despite a new question',()=>{
 const doc=new StudioDocument(['Nora helped hang the harbor painting above the desk. She had bought it as a gift for Felix.',...filler,'Felix wondered if Nora knew about the harbor painting.','He thought about the harbor painting as he closed the door.','Nora asked about tomorrow’s meeting.']);
 const ctx=assembleContext(doc,[],[],request(),config);assert.match(ctx.report.items.map(i=>i.content).join('\n'),/bought it as a gift/);
});
test('indirect obligation question retrieves old ownership, handoff and deadline without discovery',()=>{
 const doc=new StudioDocument(['Nora lent Tamsin a bronze compass. She promised its personal return before Monday noon.', 'Tamsin handed the borrowed compass to Felix to carry safely.',...filler,'Before going home, we still have something that belongs to someone else. Who has it, and when did we promise to return it?']);
 const ctx=assembleContext(doc,[],[],request(),config),evidence=ctx.report.items.map(x=>x.content).join('\n');
 assert.match(evidence,/Nora lent Tamsin/);assert.match(evidence,/before Monday noon/);assert.match(evidence,/handed the borrowed compass to Felix/);
});
test('named object retrieval includes identifying neighbor and completed loan, not only introduction',()=>{
 const doc=new StudioDocument(['The Alder Register contained the old harbor accounts.','Its cover bore a triangular scorch. Page twenty-three was missing.','The Alder Register was borrowed until Tuesday.',...filler.slice(0,70),'They signed the register back into storage. Its loan was complete; they kept only photographs.',...filler.slice(70),'What was distinctive about the Alder Register, what page was missing, and is the original still on loan?']);
 const ctx=assembleContext(doc,[],[],request(),config),evidence=ctx.report.items.map(x=>x.content).join('\n');
 assert.match(evidence,/triangular scorch/);assert.match(evidence,/Page twenty-three/);assert.match(evidence,/loan was complete/);
});
test('tokenizer verified candidates can use more text without exceeding the real budget',async()=>{
 const doc=new StudioDocument(filler),build=(scale:number)=>assembleContext(doc,[],[],request(),config,undefined,scale);
 const baseline=build(1);
 const result=await fitMeasuredContext(build,async c=>Math.ceil((c.manuscript.length+c.memoryContext.length)/4)+900,new AbortController().signal);
 assert.ok(result.manuscript.length>baseline.manuscript.length);
 assert.equal(result.report.budgetMethod,'provider-tokenizer');assert.ok(result.report.inputTokens);
 assert.ok(result.report.inputUpperBound+config.reserve<=config.capacity);assert.ok(validateContextReport(result.report));
});
test('unsupported or invalid token counts fall back, overflow shrinks, cancellation does not submit a candidate',async()=>{
 const doc=new StudioDocument(filler),build=(scale:number)=>assembleContext(doc,[],[],request(),config,undefined,scale);
 for(const invalid of [undefined,NaN,-1]){const c=await fitMeasuredContext(build,async()=>invalid,new AbortController().signal);assert.equal(c.manuscript,build(1).manuscript);assert.equal(c.report.budgetMethod,'utf8-fallback');}
 let calls=0;const shrunk=await fitMeasuredContext(build,async()=>++calls===1?30000:5000,new AbortController().signal);assert.equal(calls,2);assert.equal(shrunk.report.inputTokens,5000);
 await assert.rejects(fitMeasuredContext(build,async()=>100000,new AbortController().signal),/context|selection/i);
 const controller=new AbortController();await assert.rejects(fitMeasuredContext(build,async()=>{controller.abort();return 5000;},controller.signal));
});
test('long replay is caught across token-sized chunks while short quotations and new prose are allowed',()=>{
 const original=Array.from({length:200},(_,i)=>`record${i}`).join(' '),guard=new ReplayGuard('Earlier. '+original+' Later.');
 let detected=false;for(const character of original){if(guard.push(character)){detected=true;break;}}assert.equal(detected,true);
 const short=new ReplayGuard(original);assert.equal(short.push(original.split(' ').slice(0,40).join(' '),true),false);
 const novel=new ReplayGuard(original);assert.equal(novel.push(Array.from({length:300},(_,i)=>`new${i}`).join(' '),true),false);
});
test('failed excerpts have persistent bounded diagnostics and explicit retry without dropping successes',()=>{
 const failure={code:'invalid_discovery',message:'Invalid JSON',preview:'{"candidates":['};
 let scans=recordDiscoveryScan([],'good','a'.repeat(64));scans=recordDiscoveryFailure(scans,'bad','b'.repeat(64),failure);
 assert.deepEqual(readDiscoveryFailure(JSON.parse(JSON.stringify(scans[1].failure))),failure);
 assert.equal(retryDiscardedScans(scans).length,1);assert.equal(retryDiscardedScans(scans)[0].key,'good');
 assert.equal(retryableDiscovery('invalid_discovery'),true);assert.equal(retryableDiscovery('invalid_configuration'),false);
 assert.throws(()=>readDiscoveryFailure({...failure,preview:'x'.repeat(1201)}));
});
