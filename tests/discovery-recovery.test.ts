import test from 'node:test';
import assert from 'node:assert/strict';
import { setupDiscovery } from '../src/discovery-controls.ts';
import { StudioDocument } from '../src/editor/document.ts';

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
