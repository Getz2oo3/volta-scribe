import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { StoryStore } from '../src/server/story-store.ts';
import { StudioDocument, schema } from '../src/editor/document.ts';
import { validateStory } from '../src/story.ts';
import type { StorySnapshot } from '../src/story.ts';
import { writingDefaults } from '../src/providers/writing.ts';
import { TextSelection } from 'prosemirror-state';
import { undo } from 'prosemirror-history';
import { findMatches, replaceMatches, searchKey, searchPlugin } from '../src/editor/search.ts';
import { referenceIndex, indexLetter } from '../src/reference-index.ts';
import { createPinnedNote, referenceQuote } from '../src/notes.ts';
import { applyDiscoveries, discoveryHash, discoveryStale } from '../src/discovery.ts';

test('discovery states, source evidence and scan receipts survive SQLite and portable backups', async () => {
  const s = sample(), doc = StudioDocument.load(s.editor), anchor = doc.anchor(1, 14)!;
  applyDiscoveries(doc, s.references, anchor.id, [{ kind:'location', name:'café', text:'A quiet café is described.', quote:'A quiet café.', mention:'café' }], 'lm-studio', 'fixture');
  assert.equal(s.references.length, 1); s.references[0].discovery!.status = 'dismissed';
  s.editor = doc.serialize(s.references.flatMap(r => [r.anchorId!, r.discovery!.sourceAnchorId]));
  s.discoveryScans = [{ key:'passage:0', hash:await discoveryHash('A quiet café.'), rejected:2 }];
  const store = new StoryStore(':memory:');
  try {
    const saved = store.create(s), imported = store.import(JSON.parse(JSON.stringify(store.export(saved.id))));
    assert.deepEqual(imported.snapshot, saved.snapshot);
    assert.equal(imported.snapshot.discoveryScans?.[0].rejected,2);
    assert.throws(()=>validateStory({...s,discoveryScans:[{...s.discoveryScans![0],rejected:25}]}),/discarded-item/);
    assert.equal(imported.snapshot.references[0].discovery!.status, 'dismissed');
    const restored = StudioDocument.load(imported.snapshot.editor); assert.equal(discoveryStale(imported.snapshot.references[0], restored), false);
    restored.dispatch(restored.state.tr.insertText('noisy', 3, 8)); assert.equal(discoveryStale(imported.snapshot.references[0], restored), true);
    assert.throws(() => validateStory({ ...s, discoveryScans:[{ key:'x', hash:'bad' }] }));
    assert.throws(() => validateStory({ ...s, references:[{ ...s.references[0], discovery:{ ...s.references[0].discovery, sourceAnchorId:'missing' } }] }));
  } finally { store.close(); }
});

test('pinned note metadata and exact anchors survive SQLite restart, copies and backups', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'srp-note-')); const file = join(dir, 'stories.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const s = sample(), doc = StudioDocument.load(s.editor);
  const anchor = doc.anchor(3, 8)!;
  const note = createPinnedNote(doc, anchor.id, 'A detail to revisit.', 'The quiet café', 1000);
  doc.dispatch(doc.state.tr.insertText('Changed', 3, 8));
  s.references = [note]; s.editor = doc.serialize([anchor.id]);
  let store = new StoryStore(file); const saved = store.create(s); store.close(); store = new StoryStore(file);
  try {
    const read = store.get(saved.id).snapshot;
    assert.deepEqual(read.references[0], validateStory(s).references[0]);
    assert.equal(StudioDocument.load(read.editor).range(anchor.id), undefined);
    assert.equal(referenceQuote(StudioDocument.load(read.editor), read.references[0]), 'quiet');
    const copy = store.create(read); assert.deepEqual(copy.snapshot, read);
    const imported = store.import(JSON.parse(JSON.stringify(store.export(saved.id))));
    assert.deepEqual(imported.snapshot, read);
    assert.throws(() => validateStory({ ...s, editor: doc.serialize() }), /anchor/);
    assert.throws(() => validateStory({ ...s, references: [{ ...note, createdAt: -1 }] }));
    const legacy = { ...note }; delete legacy.anchorId; delete legacy.createdAt; delete legacy.updatedAt;
    assert.equal(validateStory({ ...s, references: [legacy] }).references[0].createdAt, undefined);
  } finally { store.close(); }
});

export function sample(): StorySnapshot {
  return { format: 1, title: 'The café', editor: new StudioDocument(['A quiet café.', 'Rain outside.']).serialize(), notes: 'A quiet evening.',
    collaboration: { mode: 'roleplay', humanCharacters: 'Visitor', aiCharacters: 'Host' }, writing: { ...writingDefaults, style: 'Present tense.' }, length: 'brief', direction: 'Stay in this moment.', mode: 'manual', paused: false, references: [],
    appearance: { theme: 'paper', size: 20, leading: 1.85, margin: 40, paragraph: 1.05, font: 'literary', typewriter: true } };
}
test('SQLite saves and reopens rich manuscripts, alternatives, references and preferences after restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'srp-story-')); const file = join(dir, 'stories.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const s = sample(); const doc = StudioDocument.load(s.editor); const id = doc.state.doc.firstChild!.attrs.passageId;
  s.appearance.width = 'wide'; s.appearance.authorship = false;
  doc.dispatch(doc.state.tr.addMark(1, 6, schema.marks.em.create()));
  const original = doc.snapshot(id)!; doc.revise(original, 'A welcoming café.', 'Polish');
  s.editor = doc.serialize(); s.references.push({ id: 'note', name: 'Café', kind: 'location', text: 'The meeting place.', passageId: id, quote: 'A welcoming café.' });
  let store = new StoryStore(file); const saved = store.create(s); store.close(); store = new StoryStore(file);
  try {
    const read = store.get(saved.id); assert.deepEqual(read.snapshot, validateStory(s)); assert.equal(store.list()[0].words, 5);
    const restored = StudioDocument.load(read.snapshot.editor);
    assert.equal(restored.active, null); assert.equal(restored.versions.get(id)?.length, 2);
    assert.equal(restored.restore(restored.snapshot(id)!, 0), true); assert.equal(restored.state.doc.firstChild!.firstChild!.marks[0].type.name, 'em');
    const db = new DatabaseSync(file); assert.equal((db.prepare('SELECT COUNT(*) AS n FROM source_references').get() as any).n, 1); db.close();
  } finally { store.close(); }
});
test('SQLite rejects stale writes atomically and recovery creates a new revision', () => {
  const store = new StoryStore(':memory:');
  try {
    const first = store.create(sample()); const changed = { ...first.snapshot, title: 'Second title' }; const second = store.save(first.id, first.revision, changed);
    assert.throws(() => store.save(first.id, first.revision, { ...changed, title: 'Stale tab' }), /another tab/);
    assert.equal(store.get(first.id).snapshot.title, 'Second title');
    const restored = store.restore(first.id, second.revision, first.revision); assert.equal(restored.snapshot.title, first.snapshot.title); assert.equal(restored.revision, 3);
    assert.equal(store.history(first.id).length, 3);
  } finally { store.close(); }
});
test('story backup import is atomic, preserves histories and never overwrites the original', () => {
  const store = new StoryStore(':memory:');
  try {
    const original = store.create(sample()); store.save(original.id, 1, { ...original.snapshot, notes: 'A revised note.' });
    const bundle = store.export(original.id); const copy = store.import(bundle);
    assert.notEqual(copy.id, original.id); assert.deepEqual(copy.snapshot, store.get(original.id).snapshot); assert.equal(store.history(copy.id).length, 3);
    const count = store.list().length;
    assert.throws(() => store.import({ ...bundle, history: [{ snapshot: null, label: 'bad', updated: 1 }] }));
    assert.equal(store.list().length, count);
    for (let i = 0; i < 105; i++) { const current = store.get(copy.id); store.save(copy.id, current.revision, { ...current.snapshot, title: String(i) }); }
    assert.equal(store.history(copy.id).length, 100);
  } finally { store.close(); }
});
test('invalid imports do not become editor content or unsafe attributes', () => {
  const s = sample();
  assert.throws(() => validateStory({ ...s, format: 2 }));
  assert.throws(() => validateStory({ ...s, editor: { doc: { type: 'script' }, versions: [] } }));
  assert.throws(() => validateStory({ ...s, appearance: { ...s.appearance, size: 999999 } }));
  const duplicate = structuredClone(s); duplicate.editor.doc.content[1].attrs.passageId = duplicate.editor.doc.content[0].attrs.passageId;
  assert.throws(() => validateStory(duplicate), /Duplicate/);
});

test('deletion is recoverable, rejects stale tabs, preserves history and isolates copies', () => {
  const store = new StoryStore(':memory:');
  try {
    const s = sample(); s.references.push({ id: 'place', kind: 'location', name: 'Café', text: 'Quiet', passageId: s.editor.doc.content[0].attrs.passageId, quote: 'A quiet café.' });
    const first = store.create(s); const second = store.save(first.id, first.revision, { ...s, notes: 'Changed' });
    assert.throws(() => store.delete(first.id, first.revision), /changed/);
    const copy = store.copy(second.id, second.revision); assert.notEqual(copy.id, second.id); assert.match(copy.snapshot.title, /copy/); assert.deepEqual(copy.snapshot.references, validateStory(s).references);
    store.delete(second.id, second.revision); assert.equal(store.list().length, 1); assert.equal(store.deleted().length, 1);
    assert.throws(() => store.get(second.id), /deleted/); assert.throws(() => store.history(second.id), /deleted/);
    assert.throws(() => store.save(second.id, second.revision, s), /deleted/);
    const restored = store.undelete(second.id, second.revision); assert.equal(restored.revision, 3); assert.equal(restored.snapshot.notes, 'Changed'); assert.deepEqual(restored.snapshot.references, validateStory(s).references);
    assert.equal(store.history(restored.id).length, 3); assert.equal(store.deleted().length, 0);
    assert.throws(() => store.save(second.id, second.revision, s), /another tab/);
    assert.equal(store.get(copy.id).snapshot.notes, 'Changed');
  } finally { store.close(); }
});

test('version 1 story database migrates without losing manuscripts or revision history', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'srp-migrate-')); const file = join(dir, 'stories.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const initial = new StoryStore(file); const story = initial.create(sample()); initial.close();
  // Recreate the exact prior stories table shape while retaining all original rows and child tables.
  const old = new DatabaseSync(file);old.prepare('UPDATE stories SET payload=?').run(JSON.stringify(story.snapshot));old.prepare('UPDATE revisions SET payload=?').run(JSON.stringify(story.snapshot)); old.exec('DROP TABLE story_chunks; DROP TABLE entity_aliases; DROP TABLE text_ranges; DROP TABLE occurrence_links; DROP TABLE generation_records; ALTER TABLE stories DROP COLUMN deleted_at; PRAGMA user_version=1;'); old.close();
  const migrated = new StoryStore(file);
  try { assert.deepEqual(migrated.get(story.id), story); assert.equal(migrated.history(story.id).length, 1); migrated.delete(story.id, story.revision); assert.equal(migrated.deleted().length, 1); }
  finally { migrated.close(); }
  const check = new DatabaseSync(file); assert.equal((check.prepare('PRAGMA user_version').get() as any).user_version, 4); check.close();
});

test('reference index searches notes and source quotes, filters categories and sorts names naturally', () => {
  const records = ['Zoe', 'Élara', 'Anna 10', 'Anna 2'].map((name, i) => ({ id: String(i), name, kind: 'character' as const, text: i === 0 ? 'Captain of the ship' : 'Quiet', quote: i === 1 ? 'The captain arrived.' : '', passageId: '' }));
  assert.deepEqual(referenceIndex(records, 'character', '', 'az').map(r => r.name), ['Anna 2', 'Anna 10', 'Élara', 'Zoe']);
  assert.deepEqual(referenceIndex(records, 'character', 'captain', 'za').map(r => r.name), ['Zoe', 'Élara']);
  assert.equal(referenceIndex(records, 'location', '', 'az').length, 0);
  assert.deepEqual(referenceIndex(records, 'character', '', 'az', 'E').map(r => r.name), ['Élara']);
  assert.equal(indexLetter(' Élara'), 'E');
});

test('M3 range revisions, aliases, occurrence evidence and generation provenance survive restart and backup import', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'srp-m3-')); const file = join(dir, 'stories.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const s = sample(), doc = StudioDocument.load(s.editor);
  const selection = doc.anchor(3, 8)!; doc.reviseRange(selection.id, 'peaceful', 'Polish', 'generation-1');
  const occurrence = doc.anchor(3, 11)!; doc.occurrences.push({ anchorId: occurrence.id, entityId: 'lore-1' });
  s.editor = doc.serialize(); s.references = [{ id: 'lore-1', kind: 'lore', name: 'Peace', aliases: ['peaceful'], text: 'A world rule.', passageId: '', quote: '' }];
  s.generations = [{ id: 'generation-1', time: 1, sourceRevision: selection.revision, provider: 'fixture', model: 'fixture-model', action: 'Polish', status: 'interrupted', output: 'peaceful', settings: '{"length":"brief"}', sourceChanged: true }];
  let store = new StoryStore(file); const saved = store.create(s); store.close(); store = new StoryStore(file);
  try {
    const read = store.get(saved.id); assert.deepEqual(read.snapshot, validateStory(s));
    const copy = store.import(store.export(saved.id)); assert.deepEqual(copy.snapshot, read.snapshot);
    const restored = StudioDocument.load(copy.snapshot.editor); assert.equal(restored.rangeRevisions[0].generationId, 'generation-1');
    assert.ok(restored.restoreRange(restored.rangeRevisions[0].id)); assert.equal(restored.text, 'A quiet café.\n\nRain outside.');
    const db = new DatabaseSync(file);
    for (const table of ['entity_aliases', 'occurrence_links', 'generation_records']) assert.equal((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as any).n, 2);
    db.close();
    const corrupt = structuredClone(copy.snapshot); corrupt.editor.occurrences!.push(corrupt.editor.occurrences![0]);
    assert.throws(() => validateStory(corrupt), /duplicate occurrence/);
    corrupt.editor.occurrences!.pop(); corrupt.generations!.push(corrupt.generations![0]); assert.throws(() => validateStory(corrupt), /Duplicate generation/);
  } finally { store.close(); }
});
test('find/replace spans formatting, covers all paragraphs, preserves other prose and remains undoable', () => {
  const doc = new StudioDocument(['A café. A CAFÉ.', 'A café again.'], [searchPlugin]);
  doc.dispatch(doc.state.tr.addMark(3, 5, schema.marks.strong.create()));
  assert.equal(findMatches(doc.state.doc, 'café').length, 3);
  assert.equal(findMatches(doc.state.doc, 'café', true).length, 2);
  assert.equal(findMatches(doc.state.doc, '.').length, 3);
  doc.dispatch(doc.state.tr.setMeta(searchKey, { query: 'café', sensitive: false }));
  assert.equal(replaceMatches(doc, 'inn', true), 3); assert.equal(doc.text, 'A inn. A inn.\n\nA inn again.');
  undo(doc.state, doc.dispatch); assert.equal(findMatches(doc.state.doc, 'café').length, 3);
  const match = findMatches(doc.state.doc, 'café')[0]; doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, match.from, match.to)));
  assert.equal(replaceMatches(doc, '', false), 1); assert.equal(findMatches(doc.state.doc, 'café').length, 2);
});
