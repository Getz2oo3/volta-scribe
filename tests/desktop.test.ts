import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { startRuntime } from '../src/server/runtime.ts';
import { trustedPage, externalLink, assetPath } from '../desktop/policy.ts';
import { StudioDocument } from '../src/editor/document.ts';
import { writingDefaults } from '../src/providers/writing.ts';
import type { Provider } from '../src/providers/types.ts';

test('desktop navigation and asset boundaries reject foreign pages and traversal', () => {
  assert.equal(trustedPage('srp://studio/'), true);
  for (const url of ['https://studio/', 'srp://studio.evil/', 'srp://user@studio/', 'srp://studio:443/', 'file:///secret']) assert.equal(trustedPage(url), false);
  assert.equal(externalLink('https://chatgpt.com/'), true);
  assert.equal(externalLink('http://127.0.0.1:12345/start?ticket=' + 'a'.repeat(32)), true);
  for (const url of ['javascript:alert(1)', 'file:///secret', 'https://chatgpt.com.evil/', 'https://user@chatgpt.com/', 'http://127.0.0.1:12345/admin']) assert.equal(externalLink(url), false);
  const root = join(tmpdir(), 'srp-assets');
  assert.equal(assetPath(root, '/'), join(root, 'index.html'));
  assert.equal(assetPath(root, '/assets/app.js'), join(root, 'assets/app.js'));
  for (const path of ['/../secret', '/%2e%2e/secret', '/assets%5c..%5csecret', '/%00', '/%XX']) assert.throws(() => assetPath(root, path));
});

test('desktop runtime authenticates requests, streams, persists across restart and closes its listener', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'srp-desktop-'));
  const token = 'test-only-token-'.repeat(4);
  const provider: Provider = {
    id: 'fixture', capabilities: { streaming: true, cancellation: true, temperature: false, outputLimit: false },
    async models() { return [{ id: 'fixture', name: 'Fixture' }]; },
    async *generate() { yield { type: 'text', text: 'The door opened.' }; yield { type: 'complete', reason: 'stop' }; },
  };
  let runtime = await startRuntime(directory, token, provider);
  t.after(async () => { await runtime.close(); await rm(directory, { recursive: true, force: true }); });
  function call(path: string, body?: unknown, extra: Record<string, string> = {}): Promise<{ status: number; text: string }> {
    return new Promise((resolve, reject) => {
      const req = request(runtime.url + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-SRP-Request': 'studio', 'X-SRP-Desktop-Token': token, Origin: 'srp://studio', 'Content-Type': 'application/json', ...extra } }, res => {
        let text = ''; res.setEncoding('utf8'); res.on('data', chunk => text += chunk); res.on('end', () => resolve({ status: res.statusCode!, text })); res.on('error', reject);
      });
      req.on('error', reject); req.end(body === undefined ? undefined : JSON.stringify(body));
    });
  }
  for (const path of ['/api/stories', '/api/models']) {
    const invalidHeaders: Record<string, string>[] = [{ 'X-SRP-Desktop-Token': '' }, { Origin: 'https://foreign.invalid' }, { Host: 'foreign.invalid' }, { 'X-SRP-Request': '' }];
    for (const extra of invalidHeaders) assert.equal((await call(path, undefined, extra)).status, 403);
    assert.equal((await call(path)).status, 200);
  }
  const stream = await call('/api/continue', { model: 'fixture', manuscript: 'A quiet room.', notes: '', length: 'brief' });
  assert.equal(stream.status, 200); assert.match(stream.text, /The door opened/); assert.match(stream.text, /"type":"complete"/);
  const snapshot = { format: 1, title: 'Desktop fixture', editor: new StudioDocument(['Persisted prose.']).serialize(), notes: '', collaboration: { mode: 'roleplay', humanCharacters: '', aiCharacters: '' }, writing: writingDefaults, length: 'brief', direction: '', mode: 'manual', paused: false, references: [], appearance: { theme: 'midnight', size: 20, leading: 1.85, margin: 40, paragraph: 1.05, font: 'literary', typewriter: false } };
  const saved = await call('/api/stories', snapshot); assert.equal(saved.status, 201);
  const id = JSON.parse(saved.text).id;
  const previousUrl = runtime.url;
  await runtime.close(); await runtime.close();
  await assert.rejects(fetch(previousUrl + '/api/stories'));
  runtime = await startRuntime(directory, token, provider);
  const reopened = JSON.parse((await call('/api/stories/' + id)).text);
  assert.equal(reopened.snapshot.title, 'Desktop fixture');
  assert.match(JSON.stringify(reopened.snapshot.editor), /Persisted prose/);
});

test('desktop shutdown cancels an active provider instead of leaving it generating', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'srp-desktop-stop-'));
  const token = 'test-only-token-'.repeat(4);
  let aborted = false;
  const provider: Provider = {
    id: 'fixture', capabilities: { streaming: true, cancellation: true, temperature: false, outputLimit: false },
    async models() { return []; },
    async *generate({ signal }) {
      yield { type: 'text', text: 'A partial sentence' };
      await new Promise<void>(resolve => {
        if (signal.aborted) { aborted = true; resolve(); }
        else signal.addEventListener('abort', () => { aborted = true; resolve(); }, { once: true });
      });
      yield { type: 'interrupted' };
    },
  };
  const runtime = await startRuntime(directory, token, provider);
  t.after(async () => { await runtime.close(); await rm(directory, { recursive: true, force: true }); });
  const response = await fetch(runtime.url + '/api/continue', { method: 'POST', headers: { 'X-SRP-Request': 'studio', 'X-SRP-Desktop-Token': token, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'fixture', manuscript: 'A quiet room.', notes: '', length: 'brief' }) });
  const reader = response.body!.getReader();
  assert.match(new TextDecoder().decode((await reader.read()).value), /A partial sentence/);
  await runtime.close();
  assert.equal(aborted, true);
  await reader.cancel().catch(() => {});
});
