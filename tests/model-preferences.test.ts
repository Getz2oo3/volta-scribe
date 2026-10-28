import test from 'node:test';
import assert from 'node:assert/strict';
import { ModelPreferences } from '../src/model-preferences.ts';

test('model choices survive reload and remain separate across providers and ChatGPT accounts', () => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  const initial = new ModelPreferences(storage);
  initial.setProvider('chatgpt');
  initial.setModel('chatgpt', 'account-a', 'model-a');
  initial.setModel('chatgpt', 'account-b', 'model-b');
  initial.setModel('lm-studio', '', 'local-model');
  const restored = new ModelPreferences(storage);
  assert.equal(restored.provider, 'chatgpt');
  assert.equal(restored.model('chatgpt', 'account-a'), 'model-a');
  assert.equal(restored.model('chatgpt', 'account-b'), 'model-b');
  assert.equal(restored.model('chatgpt', 'new-account'), '');
  assert.equal(restored.model('lm-studio'), 'local-model');
});

test('corrupt or unavailable browser storage does not block session choices', () => {
  for (const storage of [undefined, { getItem: () => '{broken', setItem: () => { throw new Error('disabled'); } }, { getItem: () => { throw new Error('disabled'); }, setItem: () => {} }]) {
    const preferences = new ModelPreferences(storage);
    assert.equal(preferences.model('chatgpt', 'a'), '');
    preferences.setModel('chatgpt', 'a', 'model-a');
    assert.equal(preferences.model('chatgpt', 'a'), 'model-a');
  }
});
