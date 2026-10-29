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

export function sample(): StorySnapshot {
  return { format: 1, title: 'The café', editor: new StudioDocument(['A quiet café.', 'Rain outside.']).serialize(), notes: 'A quiet evening.',
    collaboration: { mode: 'roleplay', humanCharacters: 'Visitor', aiCharacters: 'Host' }, writing: { ...writingDefaults, style: 'Present tense.' }, length: 'brief', direction: 'Stay in this moment.', mode: 'manual', paused: false, references: [],
    appearance: { theme: 'paper', size: 20, leading: 1.85, margin: 40, paragraph: 1.05, font: 'literary', typewriter: true } };
}
test('SQLite saves and reopens rich manuscripts, alternatives, references and preferences after restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'srp-story-')); const file = join(dir, 'stories.sqlite');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const s = sample(); const doc = StudioDocument.load(s.editor); const id = doc.state.doc.firstChild!.attrs.passageId;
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
    assert.notEqual(copy.id, original.id); assert.deepEqual(copy.snapshot, bundle.snapshot); assert.equal(store.history(copy.id).length, 3);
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
    const copy = store.copy(second.id, second.revision); assert.notEqual(copy.id, second.id); assert.match(copy.snapshot.title, /copy/); assert.deepEqual(copy.snapshot.references, s.references);
    store.delete(second.id, second.revision); assert.equal(store.list().length, 1); assert.equal(store.deleted().length, 1);
    assert.throws(() => store.get(second.id), /deleted/); assert.throws(() => store.history(second.id), /deleted/);
    assert.throws(() => store.save(second.id, second.revision, s), /deleted/);
    const restored = store.undelete(second.id, second.revision); assert.equal(restored.revision, 3); assert.equal(restored.snapshot.notes, 'Changed'); assert.deepEqual(restored.snapshot.references, s.references);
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
  const old = new DatabaseSync(file); old.exec('ALTER TABLE stories DROP COLUMN deleted_at; PRAGMA user_version=1;'); old.close();
  const migrated = new StoryStore(file);
  try { assert.deepEqual(migrated.get(story.id), story); assert.equal(migrated.history(story.id).length, 1); migrated.delete(story.id, story.revision); assert.equal(migrated.deleted().length, 1); }
  finally { migrated.close(); }
  const check = new DatabaseSync(file); assert.equal((check.prepare('PRAGMA user_version').get() as any).user_version, 2); check.close();
});

test('reference index searches notes and source quotes, filters categories and sorts names naturally', () => {
  const records = ['Zoe', 'Élara', 'Anna 10', 'Anna 2'].map((name, i) => ({ id: String(i), name, kind: 'character' as const, text: i === 0 ? 'Captain of the ship' : 'Quiet', quote: i === 1 ? 'The captain arrived.' : '', passageId: '' }));
  assert.deepEqual(referenceIndex(records, 'character', '', 'az').map(r => r.name), ['Anna 2', 'Anna 10', 'Élara', 'Zoe']);
  assert.deepEqual(referenceIndex(records, 'character', 'captain', 'za').map(r => r.name), ['Zoe', 'Élara']);
  assert.equal(referenceIndex(records, 'location', '', 'az').length, 0);
  assert.deepEqual(referenceIndex(records, 'character', '', 'az', 'E').map(r => r.name), ['Élara']);
  assert.equal(indexLetter(' Élara'), 'E');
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
