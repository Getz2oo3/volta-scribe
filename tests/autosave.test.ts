import test from 'node:test';
import assert from 'node:assert/strict';
import { Autosave } from '../src/autosave.ts';
import type { StorySnapshot } from '../src/story.ts';

test('overlapping flushes serialize writes and never mark newer text saved from an older response', async () => {
  let title = 'one'; const calls: { path: string; body: any }[] = []; let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  const save = new Autosave(() => ({ title } as StorySnapshot), () => {}, async (path, body: any) => {
    calls.push({ path, body }); if (calls.length === 1) await gate;
    return { id: 'story', revision: calls.length, snapshot: path ? body.snapshot : body, updated: Date.now() };
  });
  save.changed(); const first = save.flush(); title = 'two'; save.changed(); const second = save.flush();
  assert.equal(calls.length, 1); release(); await Promise.all([first, second]);
  assert.equal(calls.length, 2); assert.equal(calls[1].path, '/story'); assert.equal(calls[1].body.revision, 1); assert.equal(calls[1].body.snapshot.title, 'two'); assert.equal(save.dirty, false);
});
test('failed saves retain dirty work; retry and copy never silently overwrite a conflict', async () => {
  let fail = true; let lastPath = '';
  const save = new Autosave(() => ({ title: 'unsaved' } as StorySnapshot), () => {}, async (path, body: any) => {
    lastPath = path; if (fail) throw new Error('conflict'); return { id: 'copy', revision: 1, snapshot: body, updated: 1 };
  });
  save.adopt({ id: 'original', revision: 2, updated: 1, snapshot: {} as StorySnapshot }); save.changed();
  await assert.rejects(save.flush(), /conflict/); assert.equal(save.dirty, true); assert.equal(save.id, 'original');
  fail = false; await save.copy(); assert.equal(lastPath, ''); assert.equal(save.id, 'copy'); assert.equal(save.dirty, false);
});
