import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordDrafts, type RecordDraft } from '../src/record-drafts.ts';
type Value = {id:string; text:string};
function fixture() {
  const data=new Map<string,string>();let fail=false,story='one';
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{if(fail)throw new Error('quota');data.set(key,value);},removeItem:(key:string)=>{data.delete(key);}};
  return {data,storage,scope:()=>story,setStory:(value:string)=>{story=value;},fail:(value:boolean)=>{fail=value;}};
}
const draft=(id='a',text='unfinished'):RecordDraft<Value>=>({value:{id,text},base:{id,text:'saved'},scroll:250,field:'biography',start:5,end:8});
test('drafts survive restart, remain scoped, and do not mutate committed values',()=>{
 const f=fixture(),bank=new RecordDrafts<Value>('reference',f.scope,f.storage),value=draft();bank.put(value);value.value.text='mutated';
 const restart=new RecordDrafts<Value>('reference',f.scope,f.storage);assert.equal(restart.get('a')?.value.text,'unfinished');assert.equal(restart.get('a')?.base?.text,'saved');
 f.setStory('two');assert.deepEqual(restart.all(),[]);f.setStory('one');assert.equal(restart.get('a')?.scroll,250);
 assert.equal(restart.conflicts('a',{id:'a',text:'saved'}),false);assert.equal(restart.conflicts('a',{id:'a',text:'changed elsewhere'}),true);
});
test('startup adoption cannot overwrite existing story drafts or attach abandoned new-story drafts',()=>{
 const f=fixture(),bank=new RecordDrafts<Value>('reference',f.scope,f.storage);bank.put(draft());f.setStory('');const abandoned=new RecordDrafts<Value>('reference',f.scope,f.storage);abandoned.put(draft('orphan'));
 const startup=new RecordDrafts<Value>('reference',f.scope,f.storage);startup.all();f.setStory('one');assert.equal(startup.all().length,1);assert.equal(startup.get('a')?.value.text,'unfinished');
 assert.ok(f.data.has('vs.form-drafts.v1.reference.new'));
});
test('first save migrates active drafts and preserves destination drafts',()=>{
 const f=fixture(),bank=new RecordDrafts<Value>('reference',f.scope,f.storage);bank.put(draft('old'));f.setStory('');bank.reset();bank.put(draft('new'));f.setStory('one');assert.deepEqual(bank.all().map(d=>d.value.id).sort(),['new','old']);assert.equal(f.data.has('vs.form-drafts.v1.reference.new'),false);
});
test('failed writes retain open edits and failed deletes retain recoverable versions',()=>{
 const f=fixture(),bank=new RecordDrafts<Value>('memory',f.scope,f.storage);bank.put(draft());f.fail(true);assert.throws(()=>bank.put(draft('a','newest')));assert.equal(bank.get('a')?.value.text,'newest');assert.throws(()=>bank.remove('a'));assert.ok(bank.get('a'));f.fail(false);bank.put(draft('a','newest'));assert.equal(new RecordDrafts<Value>('memory',f.scope,f.storage).get('a')?.value.text,'newest');
});
test('leaving via a button preserves the last text cursor',()=>{
 const f=fixture(),bank=new RecordDrafts<Value>('reference',f.scope,f.storage);bank.put(draft());bank.put({...draft(),field:'',start:null,end:null,scroll:300});assert.equal(bank.get('a')?.field,'biography');assert.equal(bank.get('a')?.start,5);assert.equal(bank.get('a')?.scroll,300);
});
test('unreadable draft storage does not crash reads or permit overwriting retained data',()=>{
 const f=fixture();f.data.set('vs.form-drafts.v1.reference.one','broken');let message='';const bank=new RecordDrafts<Value>('reference',f.scope,f.storage,m=>{message=m;});assert.deepEqual(bank.all(),[]);assert.match(message,/retained|remain/);assert.throws(()=>bank.put(draft()));assert.throws(()=>bank.remove('a'));assert.equal(f.data.get('vs.form-drafts.v1.reference.one'),'broken');
});
