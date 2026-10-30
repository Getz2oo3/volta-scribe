import test from 'node:test';
import assert from 'node:assert/strict';
import { StudioDocument, schema } from '../src/editor/document.ts';
import { validateEditor } from '../src/story.ts';
import type { StoryReference } from '../src/story.ts';
import { findMentions } from '../src/editor/xray.ts';
import { applicableInstructions } from '../src/passage-instructions.ts';
import { TextSelection } from 'prosemirror-state';
import { joinBackward } from 'prosemirror-commands';

test('selected revision follows unrelated edits, changes only the range and restores formatting after reload', () => {
  const doc = new StudioDocument(['Before.', 'She walk home. Unchanged.']);
  const pos = doc.state.doc.child(0).nodeSize + 1;
  doc.dispatch(doc.state.tr.addMark(pos + 4, pos + 8, schema.marks.em.create()));
  const a = doc.anchor(pos + 4, pos + 8)!;
  doc.dispatch(doc.state.tr.insertText('Longer ', 1));
  assert.ok(doc.reviseRange(a.id, 'walked', 'Correct grammar'));
  assert.equal(doc.text, 'Longer Before.\n\nShe walked home. Unchanged.');
  const loaded = StudioDocument.load(validateEditor(doc.serialize()));
  assert.ok(loaded.restoreRange(loaded.rangeRevisions[0].id));
  assert.equal(loaded.text, 'Longer Before.\n\nShe walk home. Unchanged.');
  const anchor = loaded.range(a.id)!;
  assert.equal(loaded.state.doc.nodeAt(anchor.from)!.marks[0].type.name, 'em');
  assert.ok(loaded.restoreRange(loaded.rangeRevisions[0].id));
  assert.match(loaded.text, /walked home/);
});
test('overlapping edits, formatting changes and deletion invalidate selected alternatives', () => {
  for (const type of ['typing', 'deletion', 'formatting']) {
    const doc = new StudioDocument(['Before target after.']); const a = doc.anchor(8, 14)!;
    doc.dispatch(type === 'typing' ? doc.state.tr.insertText('my ', 10) : type === 'deletion' ? doc.state.tr.delete(8, 14) : doc.state.tr.addMark(8, 14, schema.marks.strong.create()));
    assert.equal(doc.reviseRange(a.id, 'replacement', 'Redo'), false, type);
  }
});
test('selection spanning paragraphs preserves outside prose and can be restored', () => {
  const doc = new StudioDocument(['Before FIRST.', 'SECOND after.']);
  const original = doc.state.doc;
  const a = doc.anchor(8, original.child(0).nodeSize + 7)!;
  assert.ok(doc.reviseRange(a.id, 'new first.\n\nNew second', 'Redo'));
  assert.equal(doc.text, 'Before new first.\n\nNew second after.');
  assert.ok(doc.restoreRange(doc.rangeRevisions[0].id));
  assert.equal(doc.text, 'Before FIRST.\n\nSECOND after.');
});
test('later overlapping edits prevent restoration while keeping retained alternatives', () => {
  const doc = new StudioDocument(['A bad sentence.']); const a = doc.anchor(3, 6)!;
  doc.reviseRange(a.id, 'good', 'Polish'); doc.dispatch(doc.state.tr.insertText('very ', 4));
  assert.equal(doc.restoreRange(doc.rangeRevisions[0].id), false);
  assert.equal(doc.rangeRevisions.length, 1);
});
test('grammar corrections retain unchanged inline formatting within and outside the selected sentence', () => {
  const doc = new StudioDocument(['She walk toward home. Outside.']);
  doc.dispatch(doc.state.tr.addMark(10, 16, schema.marks.em.create()).addMark(23, 30, schema.marks.strong.create()));
  const a = doc.anchor(1, 22)!; assert.ok(doc.reviseRange(a.id, 'She walked toward home.', 'Grammar'));
  const marks: string[] = []; doc.state.doc.descendants(n => { if (n.isText && n.marks.length) marks.push(`${n.text}:${n.marks.map(m => m.type.name).join(',')}`); });
  assert.deepEqual(marks, ['toward:em', 'Outside:strong']);
});
const ref = (id: string, name: string, aliases: string[] = [], kind: StoryReference['kind'] = 'character'): StoryReference => ({ id, name, aliases, kind, text: '', passageId: '', quote: '' });
test('X-Ray resolves whole phrases across formatting, retains ambiguity and explicit disambiguation', () => {
  const doc = new StudioDocument(['Ann met Anna in New York. Ann came back.']);
  doc.dispatch(doc.state.tr.addMark(17, 20, schema.marks.em.create()));
  const refs = [ref('ann', 'Ann'), ref('anna', 'Anna', ['Ann']), ref('ny', 'New York', [], 'location'), ref('york', 'York', [], 'location')];
  const matches = findMentions(doc.state.doc, refs, [], []);
  assert.deepEqual(matches.map(m => m.text), ['Ann', 'Anna', 'New York', 'Ann']);
  assert.equal(matches[0].candidates.length, 2);
  const a = doc.anchor(matches[0].from, matches[0].to)!; doc.occurrences.push({ anchorId: a.id, entityId: 'ann' });
  let linked = findMentions(doc.state.doc, refs, doc.anchors, doc.occurrences);
  assert.deepEqual(linked[0].candidates, ['ann']); assert.equal(linked[0].confirmed, true);
  doc.dispatch(doc.state.tr.insertText('x', a.from + 1));
  linked = findMentions(doc.state.doc, refs, doc.anchors, doc.occurrences);
  assert.ok(!linked.some(m => m.confirmed)); assert.equal(doc.occurrences.length, 1);
});
test('case variants share ambiguous matches and non-ASCII names retain exact offsets', () => {
  const doc = new StudioDocument(['İpek met MARA.']); const refs = [ref('i', 'İpek'), ref('m', 'Mara'), ref('other', 'Other', ['MARA'])];
  const matches = findMentions(doc.state.doc, refs, [], []);
  assert.deepEqual(matches.map(m => [m.from, m.to]), [[1, 5], [10, 14]]);
  assert.equal(matches[1].candidates.length, 2);
});
test('only enabled, applicable AI instructions enter requests; private annotations do not', () => {
  const doc = new StudioDocument(['Source passage.', 'Other passage.']);
  const refs: StoryReference[] = [
    { ...ref('a', 'Private', [], 'annotation'), text: 'PRIVATE', enabled: true, scope: 'story' },
    { ...ref('b', 'Global', [], 'instruction'), text: 'GLOBAL', enabled: true, scope: 'story' },
    { ...ref('c', 'Local', [], 'instruction'), text: 'LOCAL', enabled: true, scope: 'passage', passageId: doc.state.doc.firstChild!.attrs.passageId, quote: 'Source passage.' },
  ];
  assert.match(applicableInstructions(refs, doc), /LOCAL/);
  assert.doesNotMatch(applicableInstructions(refs, doc, { from: 20, to: 25 }), /LOCAL|PRIVATE/);
  doc.dispatch(doc.state.tr.insertText('Changed ', 3));
  assert.equal(applicableInstructions(refs, doc), 'Global (whole story):\nGLOBAL');
});
test('joined human and AI paragraphs expose mixed origins', () => {
  const doc = new StudioDocument(['Human.']); doc.begin('a'); doc.append('a', 'AI.'); doc.finish('a');
  doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, doc.state.doc.firstChild!.nodeSize + 1)));
  joinBackward(doc.state, doc.dispatch);
  assert.equal(doc.state.doc.firstChild!.attrs.mixed, true);
});
