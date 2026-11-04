import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commitDraft, draftConflict, persistProposal, readProposal } from '../src/proposal/store.ts';
import { initialData } from '../src/proposal/fixtures.ts';

test('prototype drafts survive serialization without changing committed references', () => {
  const data = initialData(), story = data.stories[0], character = story.records[0];
  const oldText = character.text;
  const draft = { base: structuredClone(character), value: { ...character, text: 'A long, unfinished biography.' }, field: 'record-text', start: 12, end: 12, scroll: 200 };
  story.drafts[character.id] = draft;
  let json = '';
  persistProposal({ setItem(_key, value) { json = value; } }, data);
  const reopened = readProposal({ getItem: () => json })!;
  assert.equal(reopened.stories[0].records[0].text, oldText);
  assert.deepEqual(reopened.stories[0].drafts[character.id], draft);
  commitDraft(reopened.stories[0], draft);
  assert.equal(reopened.stories[0].records[0].text, draft.value.text);
  assert.equal(Object.keys(reopened.stories[0].drafts).length, 0);
});
test('prototype detects a changed saved record and preserves both versions', () => {
  const story = initialData().stories[0], record = story.records[0];
  const draft = { base: structuredClone(record), value: { ...record, text: 'Draft biography' }, field: '', start: 0, end: 0, scroll: 0 };
  record.text = 'Changed saved biography';
  assert.equal(draftConflict(draft, record), true);
  assert.throws(() => commitDraft(story, draft), /saved record changed/i);
  assert.equal(record.text, 'Changed saved biography');
  assert.equal(draft.value.text, 'Draft biography');
});
test('prototype persistence failures propagate; no successful-save claim', () => {
  assert.throws(() => persistProposal({ setItem() { throw new Error('quota'); } }, initialData()), /quota/);
});
