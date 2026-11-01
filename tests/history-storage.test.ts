import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { StoryStore } from '../src/server/story-store.ts';
import { compress, decompress, unpackSnapshot, packSnapshot, digest } from '../src/server/snapshot-codec.ts';
import { StudioDocument } from '../src/editor/document.ts';
import { validateStory } from '../src/story.ts';
import { writingDefaults } from '../src/providers/writing.ts';

const sample=()=>validateStory({format:1,title:'Archive',editor:new StudioDocument(['The archive remained open.']).serialize(),notes:'',collaboration:{mode:'roleplay',humanCharacters:'Jo',aiCharacters:'Lee'},writing:writingDefaults,length:'balanced',direction:'',mode:'manual',paused:false,references:[],appearance:{theme:'paper',size:20,leading:1.8,margin:40,paragraph:1,font:'literary',typewriter:false},generations:Array.from({length:12},(_,i)=>({id:String(i),time:i,sourceRevision:i,provider:'fixture',model:'fixture',action:'Continue',status:'completed',output:Array.from({length:200},(_,j)=>`The keeper catalogued item ${i}-${j}.`).join(' '),settings:'{}',sourceChanged:false}))});

test('100 revisions share immutable history, survive restart/export/import and stay much smaller',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'srp-archive-'));t.after(()=>rm(dir,{recursive:true,force:true}));const path=join(dir,'story.sqlite');
 let store=new StoryStore(path),saved=store.create(sample());
 const expected=[];
 for(let i=1;i<=100;i++){saved=store.save(saved.id,saved.revision,{...saved.snapshot,notes:`Revision ${i}`});expected.push(saved.snapshot);}
 const bundle=store.export(saved.id),legacyBytes=Buffer.byteLength(JSON.stringify({snapshot:saved.snapshot,history:expected.map(snapshot=>({snapshot}))}));
 assert.equal(bundle.history.length,100);assert.equal(bundle.historyOmitted,0);assert.ok(Buffer.byteLength(JSON.stringify(bundle))<legacyBytes/10);
 store.close();store=new StoryStore(path);
 try {
  assert.deepEqual(store.get(saved.id).snapshot,saved.snapshot);
  const copy=store.import(JSON.parse(JSON.stringify(bundle)));
  assert.deepEqual(copy.snapshot,saved.snapshot);
  for(const [i,revision]of store.history(saved.id).slice().reverse().entries())assert.deepEqual(store.revision(saved.id,(revision as any).revision),expected[i]);
  // Import records one additional recovery point; the usual 100-entry cap applies.
  const restored=store.history(copy.id).slice().reverse();assert.equal(restored.length,100);
  for(let i=0;i<99;i++)assert.deepEqual(store.revision(copy.id,(restored[i] as any).revision),expected[i+1]);
  const count=store.list().length,corrupt=structuredClone(bundle);delete corrupt.chunks[Object.keys(corrupt.chunks)[0]];
  assert.throws(()=>store.import(corrupt),/Missing/);assert.equal(store.list().length,count);
  const tampered=structuredClone(bundle);tampered.chunks[Object.keys(tampered.chunks)[0]]=compress('{}');assert.throws(()=>store.import(tampered),/integrity/);
 }finally{store.close();}
 assert.ok((await stat(path)).size<legacyBytes/4);
});

test('legacy v3 database migration and v1 backup imports preserve history and deleted stories',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'srp-v3-'));t.after(()=>rm(dir,{recursive:true,force:true}));const path=join(dir,'story.sqlite');
 let store=new StoryStore(path);const saved=store.create(sample()),second=store.save(saved.id,1,{...saved.snapshot,notes:'Later'});store.delete(saved.id,2);store.close();
 const db=new DatabaseSync(path);db.prepare('UPDATE stories SET payload=?').run(JSON.stringify(second.snapshot));db.prepare('UPDATE revisions SET payload=? WHERE revision=1').run(JSON.stringify(saved.snapshot));db.prepare('UPDATE revisions SET payload=? WHERE revision=2').run(JSON.stringify(second.snapshot));db.exec('DROP TABLE story_chunks; PRAGMA user_version=3;');db.close();
 store=new StoryStore(path);try {
  const before=new DatabaseSync(path);assert.ok((before.prepare('SELECT payload FROM stories').get() as any).payload.startsWith('{'),'opening legacy libraries does not bulk-rewrite story payloads');before.close();
  assert.equal(store.deleted().length,1);store.undelete(saved.id,2);assert.deepEqual(store.revision(saved.id,1),saved.snapshot);
  const exported=store.export(saved.id);assert.equal(exported.history.length,3);const after=new DatabaseSync(path);assert.equal((after.prepare("SELECT count(*) AS n FROM revisions WHERE payload NOT LIKE 'srp-packed-1:%'").get() as any).n,0);after.close();
  const imported=store.import({format:'simple-roleplay-story',version:1,snapshot:second.snapshot,history:[{updated:1,label:'Original',snapshot:saved.snapshot}]});
  assert.deepEqual(imported.snapshot,second.snapshot);assert.deepEqual(store.revision(imported.id,1),saved.snapshot);
 }finally{store.close();}
});

test('compressed manifests reject missing chunks, invalid paths and expanded oversized data',()=>{
 const snapshot=sample(),chunks=new Map<string,string>(),payload=packSnapshot(snapshot,(h,j)=>chunks.set(h,j));
 assert.deepEqual(validateStory(unpackSnapshot(payload,h=>chunks.get(h)!)),snapshot);
 assert.throws(()=>decompress(compress('x'.repeat(1025)),1024));
 assert.throws(()=>unpackSnapshot('srp-packed-1:'+compress(JSON.stringify({header:{},lists:{'__proto__.x':[]}})),()=>''),/manifest/);
 const large=JSON.stringify('x'.repeat(1024*1024)),hash=digest(large);
 assert.throws(()=>unpackSnapshot('srp-packed-1:'+compress(JSON.stringify({header:{},lists:{generations:Array(33).fill(hash)}})),()=>large),/size limit/);
});
