import test from 'node:test';
import assert from 'node:assert/strict';
import { StudioDocument } from '../src/editor/document.ts';
import { applyDiscoveries, discoveryChunks, discoveryHash, discoveryStale, mergeDiscovery, parseDiscoveries, recordDiscoveryScan, retryDiscardedScans } from '../src/discovery.ts';
import type { DiscoveryCandidate } from '../src/discovery.ts';
import type { StoryReference } from '../src/story.ts';
import { findMentions } from '../src/editor/xray.ts';
import { instructions } from '../src/providers/types.ts';
import { readAnalysisBinding, discoveryReviewItems } from '../src/discovery-controls.ts';
import { applyMemory } from '../src/continuity.ts';
import type { MemoryRecord } from '../src/continuity.ts';

const prose = 'Mara arrived in Bellhaven. The oathstone glowed. She wondered who had stolen it.';
const candidates: DiscoveryCandidate[] = [
  { kind:'character', name:'Mara', text:'Arrives in Bellhaven.', quote:'Mara arrived in Bellhaven.', mention:'Mara' },
  { kind:'location', name:'Bellhaven', text:'The place Mara arrives in.', quote:'Mara arrived in Bellhaven.', mention:'Bellhaven' },
  { kind:'lore', name:'oathstone', text:'A stone that glows in this passage.', quote:'The oathstone glowed.', mention:'oathstone' },
  { kind:'plot', name:'The stolen stone', text:'Mara wonders who stole it; the passage does not identify the thief.', quote:'She wondered who had stolen it.', mention:'who had stolen it' },
];
function fixture() { const doc = new StudioDocument([prose]), source = doc.anchor(1, prose.length + 1)!; const refs: StoryReference[] = []; return { doc, source, refs }; }

test('saved suggestion review routes references and memory separately and survives reopening from persisted records',()=>{
  const {doc,source,refs}=fixture();applyDiscoveries(doc,refs,source.id,candidates,'fixture','model');
  refs[1].discovery!.status='dismissed';refs[2].discovery!.status='confirmed';
  const memory:MemoryRecord[]=[];applyMemory(doc,memory,source.id,[{kind:'summary',title:'Arrival',text:'Mara arrives.',quote:prose,certainty:'established',characters:['Mara'],knowledge:[]}],'fixture','model');
  const items=discoveryReviewItems(doc,structuredClone(refs),structuredClone(memory));
  assert.equal(items.length,3);
  assert.equal(items.find(i=>i.title==='Mara')?.destination,'reference');
  assert.equal(items.find(i=>i.title==='Arrival')?.destination,'memory');
  assert.equal(items.find(i=>i.title==='The stolen stone')?.category,'Plot thread');
  assert.ok(!items.some(i=>i.id===refs[1].id||i.id===refs[2].id));
  doc.dispatch(doc.state.tr.insertText('changed ',18));
  assert.equal(discoveryReviewItems(doc,refs,memory).find(i=>i.id===refs[2].id)?.stale,true);
});

test('discovery parses strict source-linked data and rejects invented, repeated or oversized quotes', () => {
  assert.deepEqual(parseDiscoveries('```json\n'+JSON.stringify({ candidates })+'\n```', prose), candidates);
  assert.deepEqual(parseDiscoveries('{"candidates":[]}', prose), []);
  for (const bad of [{ ...candidates[0], quote:'Invented passage' }, { ...candidates[0], mention:'Someone else' }, { ...candidates[0], kind:'instruction' }]) assert.throws(() => parseDiscoveries(JSON.stringify({ candidates:[bad] }), prose));
  assert.throws(() => parseDiscoveries(JSON.stringify({ candidates:[candidates[0]] }), prose+prose));
  assert.throws(() => parseDiscoveries('Some prose instead', prose));
  assert.throws(() => parseDiscoveries(JSON.stringify({ candidates:Array(13).fill(candidates[0]) }), prose));
});

test('new discoveries remain suggested and searchable in X-Ray; edits invalidate evidence', () => {
  const { doc, source, refs } = fixture();
  assert.equal(applyDiscoveries(doc, refs, source.id, candidates, 'lm-studio', 'fixture'), 4);
  assert.ok(refs.every(r => r.discovery!.status === 'suggested'));
  assert.equal(findMentions(doc.state.doc, refs, doc.anchors, []).length, 4);
  doc.dispatch(doc.state.tr.insertText('Yesterday, ', 1));
  assert.equal(discoveryStale(refs[0], doc), false, 'boundary insertion moves the evidence');
  doc.dispatch(doc.state.tr.insertText('changed ', 18));
  assert.ok(refs.every(r => discoveryStale(r, doc)));
  assert.equal(findMentions(doc.state.doc, refs, doc.anchors, []).length, 0);
  assert.equal(applyDiscoveries(doc, refs, source.id, candidates, 'lm-studio', 'fixture'), 0, 'late results cannot establish stale facts');
});

test('manual records, corrections, dismissals and aliases win over rediscovery', () => {
  const { doc, source, refs } = fixture();
  refs.push({ id:'manual', kind:'character', name:'Captain Mara', aliases:['Mara'], text:'Writer-owned description', passageId:'', quote:'' });
  assert.equal(applyDiscoveries(doc, refs, source.id, candidates, 'lm-studio', 'fixture'), 3);
  assert.equal(refs[0].text, 'Writer-owned description');
  refs[1].discovery!.status = 'dismissed';
  assert.equal(applyDiscoveries(doc, refs, source.id, candidates, 'lm-studio', 'fixture'), 0);
  assert.ok(!findMentions(doc.state.doc, refs, doc.anchors, []).some(m => m.text === 'Bellhaven'));
});

test('explicit merging retains target notes and original discovery evidence', () => {
  const { doc, source, refs } = fixture();
  applyDiscoveries(doc, refs, source.id, [candidates[0]], 'api', 'fixture');
  refs.push({ id:'target', kind:'character', name:'The captain', text:'Writer notes.', quote:'', passageId:'' });
  const anchor = refs[0].anchorId;
  doc.occurrences.push({anchorId:anchor!,entityId:refs[0].id});
  mergeDiscovery(refs, refs[0].id, 'target', doc);
  assert.equal(doc.occurrences[0].entityId,'target');
  assert.match(refs[1].text, /^Writer notes\./); assert.match(refs[1].text, /Arrives in Bellhaven/);
  assert.ok(refs[1].aliases!.includes('Mara')); assert.equal(refs[0].anchorId, anchor);
  assert.equal(refs[0].discovery!.status, 'merged'); assert.equal(refs[0].discovery!.mergedInto, 'target');
  assert.throws(() => mergeDiscovery(refs, 'target', 'target'));
});

test('chunking covers long paragraphs, stable hashes detect changes and analysis bindings exclude secrets', async () => {
  const doc = new StudioDocument(['x'.repeat(13000), 'Mara.']);
  const chunks = discoveryChunks(doc);
  assert.equal(chunks.length, 4); assert.ok(chunks.every(c => c.text.length <= 6000));
  assert.equal(chunks[2].to, 13001); assert.equal(chunks[1].from, 5401);
  assert.equal(await discoveryHash(prose), await discoveryHash(prose)); assert.notEqual(await discoveryHash(prose), await discoveryHash(prose+'!'));
  const binding = readAnalysisBinding({ model:'fixture', label:'API fixture', headers:{'X-SRP-Provider':'api','X-SRP-Api-Id':'id','X-SRP-Api-Revision':'rev',Authorization:'secret'} });
  assert.ok(binding); assert.equal('Authorization' in binding.headers, false);
  assert.equal(readAnalysisBinding({ model:'x', label:'x', headers:{'X-SRP-Provider':'chatgpt'} }), undefined);
});

test('analysis prompt bypasses fiction/ownership/direction prompts while normal writing remains unchanged', () => {
  const request = { task:'discovery' as const, model:'fixture', manuscript:prose, length:'brief' as const, notes:'Private note.', direction:'Private direction.', signal:new AbortController().signal };
  assert.match(instructions(request), /extract a small, careful index/);
  assert.doesNotMatch(instructions(request), /Private note|Private direction|cooperative fiction writer/);
  assert.match(instructions({ ...request, task:undefined }), /cooperative fiction writer/);
});


test('completed partial scans are remembered without automatic retries, while changed text and explicit retries remain eligible',()=>{
  const good=recordDiscoveryScan([], 'first', 'first-hash');
  const partial=recordDiscoveryScan(good,'second','second-hash',4);
  assert.ok(partial.some(s=>s.key==='second'&&s.hash==='second-hash'));
  assert.ok(!partial.some(s=>s.key==='second'&&s.hash==='changed-hash'));
  assert.deepEqual(retryDiscardedScans(partial),good);
  const checkedAgain=recordDiscoveryScan(partial,'second','changed-hash',2);
  assert.equal(checkedAgain.length,2);assert.equal(checkedAgain[1].rejected,2);
  const repaired=recordDiscoveryScan(checkedAgain,'second','changed-hash');
  assert.deepEqual(retryDiscardedScans(repaired),repaired);
  for(const invalid of [-1,25,0.5,NaN])assert.throws(()=>recordDiscoveryScan([], 'x','hash',invalid));
});
