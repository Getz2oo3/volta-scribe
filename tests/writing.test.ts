import test from 'node:test';
import assert from 'node:assert/strict';
import { readWriting, writingDefaults, boundedText, writingInstructions } from '../src/providers/writing.ts';
import { instructions } from '../src/providers/types.ts';
import { loadWritingDefaults, saveWritingDefaults, setupWritingControls } from '../src/writing-controls.ts';

test('writing preferences default conservatively and reject malformed or overlong input', () => {
  assert.deepEqual(readWriting(undefined), writingDefaults);
  assert.equal(readWriting({ style: '  Natural dialogue  ' }).style, 'Natural dialogue');
  for (const invalid of [null, [], 'follow', { initiative: null }, { pacing: 'fast' }, { creativity: 1 }, { romance: 'unknown' }, { violence: false }, { style: 'x'.repeat(1001) }, { boundaries: null }]) {
    assert.throws(() => readWriting(invalid));
  }
  assert.throws(() => boundedText('x'.repeat(1001), 1000, 'Direction'));
});

test('length and invention do not override initiative, future plans or character ownership', () => {
  const prompt = instructions({ model: 'fixture', manuscript: 'Hello.', notes: 'An invasion is planned for later.', length: 'detailed', writing: { ...writingDefaults, creativity: 'inventive', pacing: 'slow' }, direction: 'Let them talk over tea.', collaboration: { mode: 'roleplay', humanCharacters: 'Lina', aiCharacters: 'Jessica' }, signal: new AbortController().signal });
  for (const pattern of [/four to six paragraphs/, /INITIATIVE — FOLLOW MY LEAD/, /PACING — SLOW BURN/, /CREATIVE FREEDOM — INVENTIVE/, /Use extra length for the current beat, not extra events/, /planned event is not present reality/, /STORY BACKGROUND AND FUTURE PLANS:\nAn invasion/, /DIRECTION FOR THIS CONTRIBUTION ONLY/, /Let them talk over tea/, /human control takes precedence/]) assert.match(prompt, pattern);
  assert.ok(prompt.indexOf('MODE: ROLEPLAY') > prompt.indexOf('Let them talk over tea'));
});

test('adult options remove only the chosen category limits, retaining model and author boundaries', () => {
  const adult = readWriting({ romance: 'adult', violence: 'unrestricted', boundaries: 'No harm to animals.' });
  const prompt = writingInstructions(adult);
  assert.match(prompt, /18\+ \/ NSFW ALLOWED/);
  assert.match(prompt, /NO APP LIMIT \(18\+\)/);
  assert.doesNotMatch(prompt, /keep intimacy non-graphic|keep physical violence restrained|fade to black before/);
  assert.match(prompt, /model’s own content rules/);
  assert.match(prompt, /does not override character ownership/);
  assert.match(prompt, /No harm to animals/);
  assert.match(prompt, /does not invite romance or escalation/);
  const mixed = writingInstructions({ ...adult, romance: 'fade' });
  assert.match(mixed, /fade to black before intimate detail/);
  assert.match(mixed, /NO APP LIMIT/);
  assert.doesNotMatch(mixed, /NSFW ALLOWED/);
  const romanceOnly = writingInstructions({ ...adult, violence: 'off' });
  assert.match(romanceOnly, /NSFW ALLOWED/);
  assert.match(romanceOnly, /Do not introduce physical violence/);
});

test('only reusable choices persist; private written guidance never becomes a browser default', () => {
  let stored = '';
  const storage = { getItem: () => stored || null, setItem: (_key: string, value: string) => { stored = value; } };
  assert.equal(saveWritingDefaults(storage, 'brief', { ...writingDefaults, initiative: 'balanced', romance: 'adult', violence: 'unrestricted', style: 'PRIVATE STYLE', boundaries: 'PRIVATE BOUNDARY' }), true);
  assert.doesNotMatch(stored, /PRIVATE|style|boundaries/);
  assert.equal(loadWritingDefaults(storage).writing.initiative, 'balanced');
  assert.equal(loadWritingDefaults(storage).writing.romance, 'adult');
  assert.equal(loadWritingDefaults(storage).writing.violence, 'unrestricted');
  assert.equal(loadWritingDefaults(storage).length, 'brief');
  stored = '{broken';
  assert.deepEqual(loadWritingDefaults(storage).writing, writingDefaults);
  assert.equal(saveWritingDefaults(undefined, 'brief', writingDefaults), false);
});

test('directions survive interruption and newer edits, and new stories clear only written guidance', t => {
  // Minimal form fixture exercises the real control lifecycle, without a browser dependency.
  const fields = new Map<string, any>();
  const field = (id: string) => {
    if (!fields.has(id)) fields.set(id, { value: '', textContent: '', oninput: null, onchange: null, onclick: null });
    return fields.get(id);
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { getElementById: field } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else Reflect.deleteProperty(globalThis, 'document'); });
  const controls = setupWritingControls();
  field('writing-direction').value = 'Stay with this conversation.';
  field('writing-direction').oninput();
  const first = controls.snapshot();
  // An interrupted request never calls completed.
  assert.equal(controls.snapshot().direction, first.direction);
  field('writing-direction').value = 'Now bring in the visitor.';
  field('writing-direction').oninput();
  controls.completed(first);
  assert.equal(controls.snapshot().direction, 'Now bring in the visitor.');
  const next = controls.snapshot();
  controls.completed(next);
  assert.equal(controls.snapshot().direction, '');
  field('writing-initiative').value = 'proactive';
  field('writing-style').value = 'A private voice.';
  const captured = controls.snapshot();
  field('writing-style').value = 'A changed voice.';
  assert.equal(captured.writing.style, 'A private voice.');
  controls.newStory();
  assert.equal(controls.snapshot().writing.style, '');
  assert.equal(controls.snapshot().writing.initiative, 'proactive');
});
