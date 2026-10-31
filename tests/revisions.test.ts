import test from 'node:test';
import assert from 'node:assert/strict';
import { TextSelection } from 'prosemirror-state';
import { splitBlock, joinBackward } from 'prosemirror-commands';
import { undo, redo } from 'prosemirror-history';
import { StudioDocument, schema } from '../src/editor/document.ts';
import { readEdit } from '../src/providers/editing.ts';
import { instructions } from '../src/providers/types.ts';

test('paragraph identity survives surrounding edits; split, paste and undo keep IDs unique', () => {
  const doc = new StudioDocument(['Before.', 'A sentence.']);
  const id = doc.state.doc.child(1).attrs.passageId;
  const captured = doc.snapshot(id)!;
  doc.dispatch(doc.state.tr.insertText('Longer ', 1));
  assert.ok(doc.unchanged(captured));
  const pos = doc.passage(id)!.pos;
  doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, pos + 3)));
  splitBlock(doc.state, doc.dispatch);
  const ids: string[] = []; doc.state.doc.forEach(n => ids.push(n.attrs.passageId));
  assert.equal(new Set(ids).size, ids.length);
  undo(doc.state, doc.dispatch);
  assert.ok(doc.passage(id));
  doc.dispatch(doc.state.tr.insert(doc.state.doc.content.size, schema.nodes.paragraph.create(null, schema.text('Pasted.'))));
  assert.ok(doc.state.doc.lastChild!.attrs.passageId);
});

test('AI generation becomes separate blue-origin paragraphs with independent identities', () => {
  const doc = new StudioDocument(['Opening.']);
  doc.begin('one'); doc.append('one', 'First response.\n\nSecond response.'); doc.finish('one');
  assert.equal(doc.state.doc.child(1).attrs.author, 'ai');
  assert.equal(doc.state.doc.child(2).attrs.author, 'ai');
  assert.notEqual(doc.state.doc.child(1).attrs.passageId, doc.state.doc.child(2).attrs.passageId);
  assert.equal(doc.state.doc.lastChild!.attrs.author, 'human');
});

test('revision replaces only its target, retains human origin and can restore formatted originals', () => {
  const doc = new StudioDocument(['She walk home.', 'Unrelated.']);
  doc.dispatch(doc.state.tr.addMark(1, 4, schema.marks.em.create()));
  const id = doc.state.doc.firstChild!.attrs.passageId;
  const before = doc.snapshot(id)!;
  assert.ok(doc.revise(before, 'She walked home.', 'Correct grammar'));
  assert.equal(doc.passage(id)!.node.attrs.author, 'human');
  assert.equal(doc.passage(id)!.node.attrs.revised, 'Correct grammar');
  assert.equal(doc.state.doc.lastChild!.textContent, 'Unrelated.');
  assert.equal(doc.versions.get(id)!.length, 2);
  assert.ok(doc.restore(doc.snapshot(id)!, 0));
  assert.ok(doc.passage(id)!.node.content.eq(before.node.content));
  assert.equal(doc.passage(id)!.node.firstChild!.marks[0].type.name, 'em');
  assert.ok(doc.versions.get(id)!.some(v => v.node.textContent === 'She walked home.'));
});

test('manual changes or target deletion prevent stale AI replacement; other paragraphs do not', () => {
  const doc = new StudioDocument(['First.', 'Target.']);
  const id = doc.state.doc.child(1).attrs.passageId;
  const before = doc.snapshot(id)!;
  doc.dispatch(doc.state.tr.insertText('Changed ', 1));
  assert.ok(doc.revise(before, 'Revised target.', 'Polish wording'));
  const stale = doc.snapshot(id)!;
  doc.dispatch(doc.state.tr.insertText('My ', doc.passage(id)!.pos + 1));
  assert.equal(doc.revise(stale, 'Overwrite.', 'Redo'), false);
  assert.equal(doc.restore(stale, 0), false);
  const current = doc.snapshot(id)!;
  const position = doc.passage(id)!.pos;
  doc.dispatch(doc.state.tr.delete(position, position + current.node.nodeSize));
  assert.equal(doc.revise(current, 'Resurrect.', 'Redo'), false);
});

test('revision undo and redo leave neighbors untouched and retain alternatives', () => {
  const doc = new StudioDocument(['Original.', 'Neighbor.']);
  const id = doc.state.doc.firstChild!.attrs.passageId;
  doc.revise(doc.snapshot(id)!, 'Alternative.', 'Redo');
  assert.ok(undo(doc.state, doc.dispatch));
  assert.equal(doc.state.doc.firstChild!.textContent, 'Original.');
  assert.ok(redo(doc.state, doc.dispatch));
  assert.equal(doc.state.doc.firstChild!.textContent, 'Alternative.');
  assert.equal(doc.state.doc.lastChild!.textContent, 'Neighbor.');
  assert.equal(doc.versions.get(id)!.length, 2);
});

test('empty responses cannot replace prose; joined-away targets cannot receive late edits', () => {
  const doc = new StudioDocument(['First.', 'Second.']);
  const id = doc.state.doc.child(1).attrs.passageId; const captured = doc.snapshot(id)!;
  assert.equal(doc.revise(captured, '  ', 'Redo'), false);
  doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, doc.passage(id)!.pos + 1)));
  joinBackward(doc.state, doc.dispatch);
  assert.equal(doc.revise(captured, 'Late.', 'Redo'), false);
});

test('paragraph requests are bounded and edit instructions do not inherit next-turn direction', () => {
  for (const value of [null, [], { action: 'delete' }, { action: 'grammar', text: '' }, { action: 'custom', text: 'Hello.' }, { action: 'grammar', text: 'x'.repeat(120001) }]) assert.throws(() => readEdit(value));
  const edit = readEdit({ action: 'grammar', text: 'She walk home.', before: 'Earlier.', after: 'Later.' })!;
  const prompt = instructions({ model: 'fixture', manuscript: 'Scene.', edit, direction: 'UNRELATED-NEXT-TURN', length: 'detailed', signal: new AbortController().signal });
  assert.match(prompt, /PARAGRAPH REVISION/);
  assert.match(prompt, /smallest necessary changes/);
  assert.match(prompt, /explicitly requested edit/);
  assert.doesNotMatch(prompt, /UNRELATED-NEXT-TURN|Aim for four to six/);
});
