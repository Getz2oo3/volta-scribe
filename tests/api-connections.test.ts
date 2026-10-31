import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiConnections, newApiData } from '../src/server/api-connections.ts';
import type { ApiStore } from '../src/server/api-connections.ts';
const setup = () => {
  const data = newApiData();
  const store: ApiStore = { transaction: async action => action(data) };
  return { api: new ApiConnections(store), data };
};
const input = { name: 'Test API', protocol: 'openai-compatible', baseUrl: 'https://one.example/v1', apiKey: 'fake-secret', manualModel: '', maxOutputTokens: 4096 };

test('API profiles redact keys, keep blank keys, select explicitly and preserve other profiles', async () => {
  const { api, data } = setup();
  const first = await api.save(input); const id = first.active;
  assert.equal(JSON.stringify(first).includes('fake-secret'), false);
  assert.equal(first.profiles[0].hasKey, true);
  const second = await api.save({ ...input, baseUrl: 'https://two.example/v1', apiKey: 'other-secret', name: 'Second' });
  assert.notEqual(second.active, id);
  const updated = await api.save({ ...input, id, apiKey: '', name: 'Renamed' });
  assert.equal(data.profiles.find(p => p.id === id)?.token, 'fake-secret');
  assert.notEqual(updated.profiles[0].revision, first.profiles[0].revision);
  await assert.rejects(api.provider(id, first.profiles[0].revision), /changed/);
  assert.equal((await api.select(second.active)).active, second.active);
  await api.remove(id);
  assert.equal((await api.status()).profiles.length, 1);
  assert.equal(data.profiles[0].token, 'other-secret');
  await api.remove(second.active);
  assert.deepEqual(await api.status(), { active: '', profiles: [] });
});

test('changing destination or format never silently reuses a saved API key', async () => {
  const { api, data } = setup();
  const { active: id } = await api.save(input);
  await assert.rejects(api.save({ ...input, id, apiKey: '', baseUrl: 'https://two.example/v1' }), /new endpoint/);
  await assert.rejects(api.save({ ...input, id, apiKey: '', protocol: 'anthropic' }), /new endpoint/);
  assert.equal(data.profiles[0].baseUrl, input.baseUrl);
  await api.save({ ...input, id, apiKey: 'new-secret', baseUrl: 'https://two.example/v1' });
  assert.equal(data.profiles[0].token, 'new-secret');
  await api.save({ ...input, id, apiKey: '', baseUrl: 'http://127.0.0.1:1234/v1', clearKey: true });
  assert.equal(data.profiles[0].token, '');
});

test('API settings reject unsafe endpoints, invalid fields and missing native credentials', async () => {
  const { api } = setup();
  for (const patch of [
    { baseUrl: 'http://remote.example/v1' }, { baseUrl: 'https://key@one.example/v1' }, { baseUrl: 'https://one.example/v1?key=secret' },
    { baseUrl: 'not-a-url' }, { baseUrl: 'file:///tmp/x' }, { protocol: 'unknown' }, { name: '' }, { apiKey: 'bad\nkey' },
    { manualModel: 'x'.repeat(201) }, { maxOutputTokens: 10 }, { maxOutputTokens: 12.5 }, { protocol: 'anthropic', apiKey: '' },
  ]) await assert.rejects(api.save({ ...input, ...patch }));
  assert.equal((await api.status()).profiles.length, 0);
});

test('manual model bypasses discovery; selected protocol creates the matching adapter', async () => {
  const { api } = setup();
  for (const protocol of ['openai-compatible', 'anthropic']) {
    const saved = await api.save({ ...input, protocol, manualModel: 'exact/model-id' });
    const p = saved.profiles.find(p => p.id === saved.active)!;
    const provider = await api.provider(p.id, p.revision);
    assert.equal(provider.id, protocol);
    assert.deepEqual(await provider.models(new AbortController().signal), [{ id: 'exact/model-id', name: 'exact/model-id · entered manually', ...(protocol==='anthropic'?{outputReserveTokens:4096}:{}) }]);
  }
});
