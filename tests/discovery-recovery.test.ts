import test from 'node:test';
import assert from 'node:assert/strict';
import { setupDiscovery } from '../src/discovery-controls.ts';
import { StudioDocument } from '../src/editor/document.ts';
import { inferenceResource } from '../src/providers/resource.ts';

async function scenario(t:any,fetcher:(init:any)=>Promise<Response>,remote=false) {
 class Element {textContent='';hidden=false;disabled=false;checked=false;open=false;dataset:any={};children:any[]=[];onclick=()=>{};onchange=()=>{};append(...x:any[]){this.children.push(...x);}replaceChildren(...x:any[]){this.children=x;}}
 const elements=new Map<string,Element>(),get=(id:string)=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)!;};
 const originals=new Map<string,PropertyDescriptor|undefined>(),override=(key:string,value:any)=>{originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});};
 const timeout=globalThis.setTimeout,pending=new Map<number,()=>void>();let timer=0,busy=false,editing=false,calls=0,applied=0;
 const local={model:'fixture',label:'Local',headers:{'X-SRP-Provider':'lm-studio'}},analysis=remote?{model:'remote',label:'Remote',headers:{'X-SRP-Provider':'api','X-SRP-Api-Id':'separate','X-SRP-Api-Revision':'1'}}:local;
 const doc=new StudioDocument(Array.from({length:14},(_,i)=>`Excerpt ${i}: Nora waited near the archive. `.repeat(30)));
 override('document',{hidden:false,getElementById:get,createElement:()=>new Element()});override('localStorage',{getItem:()=>JSON.stringify(analysis),setItem(){}});
 override('setTimeout',(fn:()=>void)=>{pending.set(++timer,fn);return timer;});override('clearTimeout',(id:number)=>pending.delete(id));override('fetch',async(_url:any,init:any)=>{calls++;return fetcher(init);});
 const controls=setupDiscovery({document:()=>doc,busy:()=>busy,binding:()=>local,records:()=>[],memoryRecords:()=>[],openReference(){},openMemory(){},openReferences(){},apply:()=>{applied++;return 0;},memoryApply:()=>0,memoryUses:()=>false,memoryBusy:()=>editing,memoryCount:()=>0,changed(){},settings(){},refresh(){}});
 t.after(()=>{controls.stop();for(const [key,desc]of originals){if(desc)Object.defineProperty(globalThis,key,desc);else Reflect.deleteProperty(globalThis,key);}});
 const settle=()=>new Promise(resolve=>timeout(resolve,100));
 const tick=async()=>{for(let i=0;!pending.size&&i<30;i++)await settle();const next=pending.entries().next().value;assert.ok(next,'scheduled work');pending.delete(next[0]);const before=calls;next[1]();for(let i=0;calls===before&&get('discovery-scan').disabled&&i<30;i++)await settle();await settle();};
 get('discovery-auto').checked=true;get('discovery-auto').onchange();
 return {doc,controls,get,tick,settle,tickets:()=>[...pending.keys()],calls:()=>calls,applied:()=>applied,setBusy:(value:boolean)=>busy=value,setEditing:(value:boolean)=>editing=value};
}
const success=()=>Response.json({candidates:[],memory:[],rejected:0,issues:[]});

test('timeouts retry twice then skip the failed excerpt and continue; sustained outage pauses finitely',async t=>{
 let fail=true;const h=await scenario(t,async()=>fail?Response.json({code:'timeout',error:'Timed out'},{status:502}):success());
 for(let i=0;i<3;i++)await h.tick();assert.equal(h.calls(),3);assert.equal(h.controls.snapshot()[0].failure?.code,'timeout');assert.equal(h.get('discovery-auto').checked,true);
 fail=false;await h.tick();assert.equal(h.controls.snapshot().length,2);assert.equal(h.applied(),1);
 fail=true;for(let i=0;i<9;i++)await h.tick();assert.equal(h.get('discovery-auto').checked,false);assert.match(h.get('discovery-status').textContent,/three excerpts/);
});

test('typing outside the analyzed excerpt preserves work; completed result waits for reference edits without another request',async t=>{
 let finish!:(r:Response)=>void,signal!:AbortSignal;const h=await scenario(t,init=>{signal=init.signal;return new Promise(resolve=>finish=resolve);});
 await h.tick();h.doc.dispatch(h.doc.state.tr.insertText(' An additional line.',h.doc.state.doc.content.size-1));h.controls.edited();assert.equal(signal.aborted,false);
 h.setEditing(true);finish(success());await h.settle();assert.equal(h.applied(),0);assert.match(h.get('discovery-status').textContent,/waiting for reference/);
 h.setEditing(false);await h.tick();assert.equal(h.calls(),1);assert.equal(h.applied(),1);assert.equal(h.controls.snapshot().length,1);
});

test('changed source is discarded without turning automatic off',async t=>{
 let finish!:(r:Response)=>void;const h=await scenario(t,()=>new Promise(resolve=>finish=resolve));await h.tick();h.doc.dispatch(h.doc.state.tr.insertText('Changed',3,8));h.controls.edited();finish(success());await h.settle();assert.equal(h.applied(),0);assert.equal(h.controls.snapshot().length,0);assert.equal(h.get('discovery-auto').checked,true);assert.match(h.get('discovery-status').textContent,/Source passage changed/);
});

test('writing interrupts shared local inference but not an independent remote analysis connection',async t=>{
 for(const remote of [false,true])await t.test(remote?'independent':'shared',async sub=>{
  let finish!:(r:Response)=>void,signal!:AbortSignal;const h=await scenario(sub,init=>{signal=init.signal;return new Promise(resolve=>finish=resolve);},remote);
  if(remote){const scheduled=h.tickets();h.setBusy(true);for(let i=0;i<8;i++)h.controls.edited();assert.deepEqual(h.tickets(),scheduled,'incoming remote-independent prose must not debounce analysis forever');}
  await h.tick();h.setBusy(true);h.controls.writing();assert.equal(signal.aborted,!remote);finish(success());await h.settle();assert.equal(h.applied(),remote?1:0);
 });
 assert.equal(inferenceResource({'X-SRP-Provider':'lm-studio'}),inferenceResource({'x-srp-provider':'ollama'}));
 assert.notEqual(inferenceResource({'X-SRP-Provider':'api','X-SRP-Api-Id':'one'}),inferenceResource({'x-srp-provider':'api','x-srp-api-id':'two'}));
});

test('automatic discovery retries malformed output once, quarantines it, then processes the queue',async()=>{
  class Element {
    textContent='';hidden=false;disabled=false;checked=false;open=false;dataset:Record<string,string>={};children:any[]=[];className='';
    onclick=()=>{};onchange=()=>{};
    append(...nodes:any[]){this.children.push(...nodes);}replaceChildren(...nodes:any[]){this.children=nodes;}
  }
  const elements=new Map<string,Element>(),get=(id:string)=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)!;};
  const originals=new Map<string,PropertyDescriptor|undefined>();
  const override=(key:string,value:any)=>{originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});};
  const realTimeout=globalThis.setTimeout;
  const pending=new Map<number,()=>void>();let timerId=0,calls=0,changed=0;
  const doc=new StudioDocument(Array.from({length:16},(_,i)=>`Passage ${i}: Mara walked beside the harbor. `.repeat(30)));
  const binding={model:'fixture',label:'Fixture',headers:{'X-SRP-Provider':'lm-studio'}};
  let controls:ReturnType<typeof setupDiscovery>|undefined;
  try {
    override('document',{hidden:false,getElementById:get,createElement:()=>new Element()});
    override('localStorage',{getItem:()=>JSON.stringify(binding),setItem(){}});
    override('setTimeout',(fn:()=>void)=>{const id=++timerId;pending.set(id,fn);return id;});
    override('clearTimeout',(id:number)=>pending.delete(id));
    override('fetch',async()=>{calls++;return calls<=2?Response.json({code:'invalid_discovery',error:'Bad JSON',preview:'{'},{status:502}):Response.json({candidates:[],memory:[],rejected:0,issues:[]});});
    controls=setupDiscovery({document:()=>doc,busy:()=>false,binding:()=>binding,records:()=>[],memoryRecords:()=>[],openReference(){},openMemory(){},openReferences(){},apply:()=>0,memoryApply:()=>0,memoryUses:()=>false,memoryBusy:()=>false,memoryCount:()=>0,changed(){changed++;},settings(){},refresh(){}});
    get('discovery-auto').checked=true;get('discovery-auto').onchange();
    const fire=async()=>{const entry=pending.entries().next().value;assert.ok(entry);pending.delete(entry[0]);entry[1]();await new Promise(resolve=>realTimeout(resolve,40));};
    await fire();assert.equal(calls,1);assert.equal(controls.snapshot().length,0);assert.equal(get('discovery-auto').checked,true);
    await fire();assert.equal(calls,2);assert.equal(controls.snapshot()[0].failure?.code,'invalid_discovery');
    await fire();assert.equal(calls,3);assert.equal(controls.snapshot().length,2);assert.equal(get('discovery-auto').checked,true);
    assert.match(get('discovery-coverage').textContent,/1 failed/);assert.ok(changed>=2);
    const saved=controls.snapshot();controls.load(saved);assert.equal(get('discovery-auto').checked,false);assert.equal(controls.snapshot()[0].failure?.preview,'{');
    get('discovery-retry').onclick();assert.equal(controls.snapshot().length,1);assert.equal(controls.snapshot()[0].failure,undefined);
  } finally {controls?.stop();for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}
});
