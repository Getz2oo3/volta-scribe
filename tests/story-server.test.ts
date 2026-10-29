import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createStoryMiddleware } from '../src/server/story-middleware.ts';
import { StudioDocument } from '../src/editor/document.ts';
import { writingDefaults } from '../src/providers/writing.ts';

test('story HTTP routes enforce local origin, save conflicts, recovery and portable backups', async t => {
  const middleware = createStoryMiddleware(':memory:');
  const server = createServer((req, res) => { void middleware(req, res, () => res.writeHead(404).end()); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { middleware.dispose(); server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/stories`;
  function call(path = '', body?: unknown, extra: Record<string, string> = {}): Promise<{ status: number; data: any }> {
    return new Promise((resolve, reject) => {
      const req = request(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { Host: '127.0.0.1:5173', 'X-SRP-Request': 'studio', 'Content-Type': 'application/json', ...extra } }, res => {
        let text = ''; res.setEncoding('utf8'); res.on('data', chunk => text += chunk); res.on('end', () => resolve({ status: res.statusCode!, data: text ? JSON.parse(text) : null })); res.on('error', reject);
      });
      req.on('error', reject); req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
  assert.equal((await call('', undefined, { Origin: 'https://unrelated.invalid' })).status, 403);
  assert.equal((await call('', undefined, { Host: 'attacker.invalid:5173' })).status, 403);
  assert.equal((await call('', undefined, { 'X-SRP-Request': '' })).status, 403);
  assert.equal((await call('', {})).status, 400);
  const snapshot = { format: 1, title: 'HTTP fixture', editor: new StudioDocument(['A quiet room.']).serialize(), notes: '', collaboration: { mode: 'roleplay', humanCharacters: '', aiCharacters: '' }, writing: writingDefaults, length: 'brief', direction: '', mode: 'manual', paused: false, references: [], appearance: { theme: 'midnight', size: 20, leading: 1.85, margin: 40, paragraph: 1.05, font: 'literary', typewriter: false } };
  const created = await call('', snapshot); assert.equal(created.status, 201);
  const id = created.data.id;
  const updated = await call(`/${id}`, { revision: 1, snapshot: { ...snapshot, title: 'Changed' } }); assert.equal(updated.data.revision, 2);
  assert.equal((await call(`/${id}`, { revision: 1, snapshot })).status, 409);
  assert.equal((await call(`/${id}`)).data.snapshot.title, 'Changed');
  assert.equal((await call(`/${id}/revision/1`)).data.title, 'HTTP fixture');
  assert.equal((await call(`/${id}/restore`, { revision: 2, target: 1 })).data.revision, 3);
  const backup = (await call(`/${id}/export`)).data;
  const imported = await call('/import', backup); assert.equal(imported.status, 201); assert.notEqual(imported.data.id, id);
  assert.equal((await call(`/${imported.data.id}/history`)).data.length, 4);
  assert.equal((await call()).data.length, 2);
  const copy = await call(`/${id}/copy`, { revision: 3 }); assert.equal(copy.status, 201); assert.notEqual(copy.data.id, id);
  assert.equal((await call(`/${id}/delete`, { revision: 2 })).status, 409);
  assert.equal((await call(`/${id}/delete`, { revision: 3 }, { Origin: 'https://unrelated.invalid' })).status, 403);
  assert.equal((await call(`/${id}/delete`, { revision: 3 })).status, 200);
  assert.equal((await call(`/${id}`)).status, 410);
  assert.equal((await call(`/${id}`, { revision: 3, snapshot })).status, 410);
  assert.equal((await call('/deleted')).data.length, 1);
  assert.equal((await call(`/${id}/undelete`, { revision: 3 })).data.revision, 4);
  assert.equal((await call('/deleted')).data.length, 0);
});
