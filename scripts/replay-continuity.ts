// Read-only replay of locally retained Test #2. No provider requests or app writes.
import { readFile, writeFile } from 'node:fs/promises';
import { StudioDocument } from '../src/editor/document.ts';
import { assembleContext } from '../src/retrieval.ts';
const path=process.argv[2]??'.local/test-002/checkpoint-090357.srp.json';
const {snapshot}=JSON.parse(await readFile(path,'utf8'));
const humans=(await readFile('.local/test-002/human-turns.jsonl','utf8')).trim().split('\n').map(line=>JSON.parse(line));
const probes:Record<number,RegExp>={109:/retired.*August/i,164:/boxes A and B/i,189:/bought.*(?:picture|drawing)|study.*bookshelf/i,199:/returned the original.*same afternoon/i,220:/study.*bookshelf/i,226:/May 1938/i};
const results=[];
for(const [turnString,expected] of Object.entries(probes)){
 const turn=Number(turnString),human=humans.find(h=>h.turn===turn),nodes=snapshot.editor.doc.content;
 const index=nodes.findIndex((n:any)=>(n.content??[]).map((c:any)=>c.text??'').join('')===human.text);
 if(index<0)throw Error(`Missing human ${turn}`);
 const gen=snapshot.generations[turn-1],settings=JSON.parse(gen.settings);
 const doc=StudioDocument.load({doc:{type:'doc',content:nodes.slice(0,index+1)},versions:[]});
 doc.anchors=snapshot.editor.anchors.filter((a:any)=>a.to<=doc.state.doc.content.size);
 const refs=snapshot.references.filter((r:any)=>(r.updatedAt??r.createdAt??0)<=gen.time);
 const memory=snapshot.memory.filter((m:any)=>m.time<=gen.time);
 const result=assembleContext(doc,refs,memory,{...settings,model:gen.model,manuscript:'',signal:new AbortController().signal},{capacity:32768,reserve:8192,semantic:true});
 const found=result.report.items.filter(i=>i.kind!=='instructions'&&expected.test(i.content));
 results.push({turn,found:found.length>0,bytes:result.report.inputUpperBound,evidence:found.map(i=>i.content),items:result.report.items.map(i=>({kind:i.kind,content:i.content}))});
}
await writeFile('.local/test-002/retrieval-fix-replay.json',JSON.stringify(results,null,2));
console.log(results.map(({turn,found,bytes})=>({turn,found,bytes})));
if(results.some(r=>!r.found))process.exitCode=1;
