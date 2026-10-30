import test from 'node:test';
import assert from 'node:assert/strict';
import { StudioDocument } from '../src/editor/document.ts';
import { createPinnedNote, suggestNoteTitle, recentPinnedNotes, referenceQuote } from '../src/notes.ts';
import { applicableInstructions } from '../src/passage-instructions.ts';

test('a pinned selection follows its occurrence through unrelated edits and serialization', () => {
  const doc = new StudioDocument(['A nick in her nail.', 'A nick in her nail.']);
  const second = doc.state.doc.firstChild!.nodeSize + 1;
  const anchor = doc.anchor(second + 2, second + 6)!;
  const note = createPinnedNote(doc, anchor.id, 'Is this detail significant?', '', 100);
  doc.dispatch(doc.state.tr.insertText('Yesterday, ', 1));
  const restored = StudioDocument.load(doc.serialize([note.anchorId!]));
  assert.equal(restored.range(note.anchorId!)!.from, second + 13);
  assert.equal(referenceQuote(restored, note), 'nick');
  assert.equal(applicableInstructions([note], restored), '');
  restored.dispatch(restored.state.tr.insertText('scar', second + 13, second + 17));
  assert.equal(restored.range(note.anchorId!), undefined);
  assert.equal(referenceQuote(StudioDocument.load(restored.serialize([note.anchorId!])), note), 'nick');
});

test('cross-paragraph notes retain full original evidence and independently owned anchors', () => {
  const doc = new StudioDocument(['a'.repeat(2200), 'The end.']);
  const target = doc.anchor(1, doc.state.doc.content.size - 1)!;
  const own = doc.anchor(target.from, target.to)!;
  const note = createPinnedNote(doc, own.id, 'Keep this passage.', 'My title');
  assert.equal(note.quote.length, 2000);
  assert.ok(referenceQuote(doc, note).endsWith('The end.'));
  assert.ok(doc.reviseRange(target.id, 'An alternative.', 'Redo'));
  assert.ok(doc.range(target.id));
  assert.equal(doc.range(own.id), undefined);
  assert.ok(referenceQuote(doc, note).startsWith('aaaa'));
});

test('note titles are local, bounded and editable; the sidebar chooses five recent notes', () => {
  const doc = new StudioDocument(['A passage.']); const a = doc.anchor(1, 10)!;
  assert.equal(suggestNoteTitle('  Is this\n important? '), 'Is this important?');
  assert.ok(suggestNoteTitle('🌧'.repeat(100)).length <= 120);
  const notes = Array.from({ length: 7 }, (_, i) => createPinnedNote(doc, a.id, `Note number ${i}`, i === 0 ? 'Edited title' : '', i + 1));
  assert.equal(notes[0].name, 'Edited title');
  notes[0].updatedAt = 20;
  assert.deepEqual(recentPinnedNotes([...notes, { ...notes[0], kind: 'instruction' }]).map(n => n.name), ['Edited title', 'Note number 6', 'Note number 5', 'Note number 4', 'Note number 3']);
  assert.throws(() => createPinnedNote(doc, a.id, ' '));
});
