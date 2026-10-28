import test from 'node:test';
import assert from 'node:assert/strict';
import { TextSelection } from 'prosemirror-state';
import { splitBlock } from 'prosemirror-commands';
import { StudioDocument } from '../src/editor/document.ts';
import { HandoffPolicy, automaticHandoff, isTurnBoundary } from '../src/editor/handoff.ts';

function harness(paragraphs = ['']) {
  const doc = new StudioDocument(paragraphs);
  const policy = new HandoffPolicy();
  let starts = 0;
  const enter = automaticHandoff(policy, () => { starts++; policy.start(); doc.begin(String(starts)); });
  const end = () => doc.dispatch(doc.state.tr.setSelection(TextSelection.atEnd(doc.state.doc)));
  return { doc, policy, enter, end, starts: () => starts };
}

test('Automatic is default; first Enter makes a paragraph and second hands off exactly once', () => {
  const h = harness();
  assert.equal(h.policy.mode, 'automatic');
  h.doc.dispatch(h.doc.state.tr.insertText('A new beginning.')); h.policy.humanEdit();
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), false);
  splitBlock(h.doc.state, h.doc.dispatch);
  assert.equal(h.doc.state.doc.childCount, 2);
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), true);
  assert.equal(h.starts(), 1);
  assert.equal(h.doc.state.doc.childCount, 3); // opening, AI, human continuation space
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), false);
});

test('empty stories, earlier blank paragraphs and selected ranges never hand off', () => {
  const blank = harness(); blank.policy.humanEdit();
  assert.equal(blank.enter(blank.doc.state, blank.doc.dispatch), false);
  const h = harness(['Opening.', '', 'Later.', '']); h.policy.humanEdit();
  h.doc.dispatch(h.doc.state.tr.setSelection(TextSelection.create(h.doc.state.doc, h.doc.state.doc.firstChild!.nodeSize + 1)));
  assert.equal(isTurnBoundary(h.doc.state), false);
  h.doc.dispatch(h.doc.state.tr.setSelection(TextSelection.create(h.doc.state.doc, 1, h.doc.state.doc.content.size - 1)));
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), false);
});

test('manual toggle preserves normal Enter and permits explicit generation', () => {
  const h = harness(['Opening.', '']); h.end(); h.policy.humanEdit(); h.policy.setMode('manual');
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), false);
  splitBlock(h.doc.state, h.doc.dispatch);
  assert.equal(h.doc.state.doc.childCount, 3);
  h.policy.start(); h.doc.begin('manual');
  assert.equal(h.policy.running, true);
});

test('AI completion and edits during streaming cannot chain another automatic turn', () => {
  const h = harness(['Opening.', '']); h.end(); h.policy.humanEdit();
  h.enter(h.doc.state, h.doc.dispatch);
  h.doc.append('1', 'A response.'); h.policy.humanEdit();
  h.doc.finish('1'); h.policy.complete(); h.end();
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), false);
  assert.equal(h.starts(), 1);
  h.doc.dispatch(h.doc.state.tr.insertText('My next turn.')); h.policy.humanEdit();
  splitBlock(h.doc.state, h.doc.dispatch);
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), true);
  assert.equal(h.starts(), 2);
});

test('stop disarms automatic handoff; manual override does not silently resume it', () => {
  const h = harness(['Opening.', '']); h.end(); h.policy.humanEdit();
  h.enter(h.doc.state, h.doc.dispatch); h.policy.stop(); h.doc.finish('1');
  h.policy.humanEdit();
  assert.equal(h.policy.paused, true);
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), false);
  h.policy.start(); h.policy.complete(); // explicit Continue while paused
  assert.equal(h.policy.paused, true);
  h.policy.humanEdit(); h.policy.resume();
  assert.equal(h.starts(), 1); // Resume itself never starts a request.
  h.end();
  assert.equal(h.enter(h.doc.state, h.doc.dispatch), true);
});

test('pausing auto or choosing Manual leaves the current contribution running', () => {
  const h = harness(['Opening.', '']); h.end(); h.policy.humanEdit();
  h.enter(h.doc.state, h.doc.dispatch); h.policy.pause();
  assert.equal(h.policy.running, true);
  assert.equal(h.doc.append('1', 'Continues normally.'), true);
  h.policy.setMode('manual');
  assert.equal(h.policy.running, true);
  assert.equal(h.doc.append('1', ' Still running.'), true);
});

test('new story preserves mode but clears pending prose and a previous stop', () => {
  const policy = new HandoffPolicy(); policy.humanEdit(); policy.stop(); policy.newStory();
  assert.equal(policy.paused, false);
  assert.equal(policy.canStartAutomatically, false);
  policy.setMode('manual'); policy.newStory();
  assert.equal(policy.mode, 'manual');
});

test('command dry-run does not start generation', () => {
  const h = harness(['Opening.', '']); h.end(); h.policy.humanEdit();
  assert.equal(h.enter(h.doc.state), true);
  assert.equal(h.starts(), 0);
});
