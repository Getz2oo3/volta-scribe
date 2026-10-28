import test from 'node:test';
import assert from 'node:assert/strict';
import { TextSelection } from 'prosemirror-state';
import { undo, redo, closeHistory } from 'prosemirror-history';
import { splitBlock, joinBackward } from 'prosemirror-commands';
import { StudioDocument, insertLineBreak } from '../src/editor/document.ts';

test('Shift+Enter creates an undoable line break within the current paragraph', () => {
  const doc = new StudioDocument(['First line.']);
  doc.dispatch(doc.state.tr.setSelection(TextSelection.atEnd(doc.state.doc)));
  insertLineBreak(doc.state, doc.dispatch);
  assert.equal(doc.state.doc.childCount, 1);
  assert.equal(doc.state.doc.firstChild!.lastChild!.type.name, 'hard_break');
  undo(doc.state, doc.dispatch);
  assert.equal(doc.text, 'First line.');
});

test('Enter creates successive paragraphs, including after an AI contribution', () => {
  const doc = new StudioDocument(['First paragraph.']);
  doc.dispatch(doc.state.tr.setSelection(TextSelection.atEnd(doc.state.doc)));
  assert.equal(splitBlock(doc.state, doc.dispatch), true);
  doc.dispatch(doc.state.tr.insertText('Second paragraph.'));
  assert.equal(doc.state.doc.childCount, 2);
  doc.begin('one'); doc.append('one', 'AI prose.'); doc.finish('one');
  doc.dispatch(doc.state.tr.setSelection(TextSelection.atEnd(doc.state.doc)).insertText('My next turn.'));
  splitBlock(doc.state, doc.dispatch);
  doc.dispatch(doc.state.tr.insertText('And another paragraph.'));
  assert.match(doc.text, /AI prose\.\n\nMy next turn\.\n\nAnd another paragraph\./);
});

test('human undo/redo preserves incoming AI text and maps its anchor', () => {
  const doc = new StudioDocument(['The inn was quiet.']);
  doc.begin('one'); doc.append('one', 'A knock');
  doc.dispatch(closeHistory(doc.state.tr.insertText('Very ', 1)));
  const caret = doc.state.selection;
  doc.append('one', ' sounded.');
  assert.equal(doc.state.selection.from, caret.from);
  assert.equal(doc.active?.sourceChanged, true);
  assert.equal(undo(doc.state, doc.dispatch), true);
  assert.match(doc.text, /^The inn/);
  assert.match(doc.text, /A knock sounded\./);
  doc.append('one', ' Then silence.');
  assert.equal(redo(doc.state, doc.dispatch), true);
  assert.match(doc.text, /^Very The inn/);
  assert.match(doc.text, /Then silence\./);
});

test('editing active prose aborts before the edit and rejects late chunks', () => {
  const doc = new StudioDocument(['Opening.']);
  doc.begin('one'); doc.append('one', 'Original');
  let beforeEdit = '';
  doc.onInterrupt = () => { beforeEdit = doc.text; };
  const start = doc.active!.from + 1;
  doc.dispatch(doc.state.tr.insertText('Revised', start, start + 8));
  assert.match(beforeEdit, /Original/);
  assert.match(doc.text, /Revised/);
  assert.equal(doc.active, null);
  assert.equal(doc.append('one', ' stale text'), false);
});

test('deleting or merging active prose stops generation; selecting it does not', () => {
  const doc = new StudioDocument(['Opening.']);
  doc.begin('one'); doc.append('one', 'AI');
  doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, doc.active!.from + 1)));
  assert.ok(doc.active);
  joinBackward(doc.state, doc.dispatch);
  assert.equal(doc.active, null);
  const other = new StudioDocument(['Opening.']);
  other.begin('two'); other.append('two', 'AI');
  other.dispatch(other.state.tr.delete(other.active!.from, other.active!.to));
  assert.equal(other.active, null);
});

test('stop/edit/continue uses current prose and rejects the previous operation', () => {
  const doc = new StudioDocument(['Opening.']);
  doc.begin('one'); doc.append('one', 'unfinished'); doc.finish('one');
  doc.dispatch(doc.state.tr.insertText('Changed ', 1));
  assert.match(doc.text, /^Changed/);
  doc.begin('two');
  assert.equal(doc.append('one', 'LATE'), false);
  assert.equal(doc.append('two', 'Next.'), true);
  assert.doesNotMatch(doc.text, /LATE/);
  assert.match(doc.text, /unfinished/);
});

test('editing a trailing human paragraph preserves the active range', () => {
  const doc = new StudioDocument(['Opening.']);
  doc.begin('one'); doc.append('one', 'AI');
  doc.dispatch(doc.state.tr.setSelection(TextSelection.atEnd(doc.state.doc)).insertText('Human'));
  assert.ok(doc.active);
  doc.append('one', ' continued');
  assert.match(doc.text, /AI continued\n\nHuman$/);
});
