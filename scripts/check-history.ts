// Read-only Test #2 evidence replay into an isolated in-memory database.
import { readFile,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { StoryStore } from '../src/server/story-store.ts';
import { validateStory } from '../src/story.ts';
const source=await readFile(process.argv[2]??'.local/test-002/checkpoint-090357.srp.json','utf8');
const old=JSON.parse(source),store=new StoryStore(':memory:');
try {
 const imported=store.import(old),bundle=store.export(imported.id),encoded=JSON.stringify(bundle),copy=store.import(JSON.parse(encoded));
 assert.deepEqual(copy.snapshot,validateStory(old.snapshot));
 for(let i=0;i<old.history.length;i++)assert.deepEqual(store.revision(imported.id,i+1),validateStory(old.history[i].snapshot));
 const report={legacyBytes:Buffer.byteLength(source),compactBytes:Buffer.byteLength(encoded),originalHistory:old.history.length,retainedHistory:bundle.history.length,historyOmitted:bundle.historyOmitted,generations:copy.snapshot.generations?.length,roundTrip:true};
 await writeFile('.local/test-002/history-fix-replay.json',JSON.stringify(report,null,2));console.log(report);
}finally{store.close();}
