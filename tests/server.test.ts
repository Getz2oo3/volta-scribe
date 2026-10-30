import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createProviderMiddleware } from '../src/server/provider-middleware.ts';
import type { Provider } from '../src/providers/types.ts';
import { ApiConnections, newApiData } from '../src/server/api-connections.ts';

// Native HTTP lets the fixture deliberately send alternate Host headers; fetch rewrites them.
function localRequest(url: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Response> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(url, { method: options.method, headers: options.headers }, res => {
      const chunks: Buffer[] = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve(new Response(Buffer.concat(chunks), { status: res.statusCode })));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

test('saved API connections route real HTTP catalogs and streams using protected server-side profiles', async t => {
  const data = newApiData();
  const apis = new ApiConnections({ transaction: async action => action(data) });
  const received: { path: string; auth: string | undefined; input: any }[] = [];
  const upstream = createServer(async (req, res) => {
    const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const body = Buffer.concat(chunks).toString();
    received.push({ path: req.url!, auth: req.headers.authorization, input: body ? JSON.parse(body) : undefined });
    if (req.headers.authorization === 'Bearer rejected-key') { res.writeHead(401).end('rejected-key'); return; }
    if (req.url?.startsWith('/v1/models')) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ data: [{ id: 'fixture-model', display_name: 'Fixture' }], has_more: false })); return; }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const emit = (e: unknown) => res.write(`data: ${JSON.stringify(e)}\n\n`);
    if (req.url === '/v1/messages') {
      assert.equal(req.headers['anthropic-version'], '2026-10-21');
      emit({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Native reply.' } });
      emit({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }); emit({ type: 'message_stop' });
    } else {
      emit({ choices: [{ delta: { content: 'Compatible reply.' } }] }); emit({ choices: [{ finish_reason: 'stop' }] }); res.write('data: [DONE]\n\n');
    }
    res.end();
  });
  const middleware = createProviderMiddleware(undefined, undefined, apis);
  const bridge = createServer((req, res) => { void middleware(req, res, () => res.writeHead(404).end()); });
  for (const s of [upstream, bridge]) await new Promise<void>(resolve => s.listen(0, '127.0.0.1', resolve));
  t.after(() => { middleware.dispose(); for (const s of [upstream, bridge]) { s.closeAllConnections(); s.close(); } });
  const baseUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}/v1`;
  const bridgeUrl = `http://127.0.0.1:${(bridge.address() as AddressInfo).port}`;
  const headers = { Host: '127.0.0.1:5173', 'X-SRP-Request': 'studio', 'Content-Type': 'application/json' };
  const call = (path: string, body?: unknown, extra = {}) => localRequest(`${bridgeUrl}${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...headers, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  assert.equal((await call('/api/connections/save', {}, { Origin: 'https://unrelated.invalid' })).status, 403);
  assert.equal((await call('/api/connections/save', { name: 'bad' })).status, 400);
  assert.equal((await call('/api/connections/save', { large: 'x'.repeat(16001) })).status, 413);
  for (const protocol of ['openai-compatible', 'anthropic']) {
    const result = await call('/api/connections/save', { name: protocol, protocol, baseUrl, apiKey: 'fixture-secret' });
    assert.equal(result.status, 200);
    const saved = await result.json() as any; const p = saved.profiles.find((p: any) => p.id === saved.active);
    assert.equal(JSON.stringify(saved).includes('fixture-secret'), false);
    const selection = { 'X-SRP-Provider': 'api', 'X-SRP-Api-Id': p.id, 'X-SRP-Api-Revision': p.revision };
    const catalog = await call('/api/models', undefined, selection);
    assert.equal(catalog.status, 200); assert.equal(((await catalog.json()) as any).models[0].id, 'fixture-model');
    const prose = await call('/api/continue', { model: 'fixture-model', manuscript: 'A door.', length: 'brief', notes: '', edit: { action: 'expand', text: 'A door.' } }, selection);
    const response = await prose.text(); assert.match(response, /reply/); assert.match(response, /"type":"complete"/); assert.doesNotMatch(response, /fixture-secret/);
    assert.equal(received.at(-1)!.auth, 'Bearer fixture-secret');
    assert.match(JSON.stringify(received.at(-1)!.input), /A door/);
    const count = received.length;
    await call('/api/connections/save', { id: p.id, name: protocol, protocol, baseUrl, apiKey: 'rejected-key' });
    assert.equal((await call('/api/models', undefined, selection)).status, 400);
    assert.equal(received.length, count, 'stale selections must not reach an upstream');
    const latest = data.profiles.find(x => x.id === p.id)!;
    const rejected = await call('/api/models', undefined, { ...selection, 'X-SRP-Api-Revision': latest.revision });
    assert.equal(rejected.status, 502); assert.doesNotMatch(await rejected.text(), /rejected-key/);
    await call('/api/connections/remove', { id: p.id });
  }
  assert.deepEqual(await (await call('/api/connections')).json(), { active: '', profiles: [] });
});

test('local bridge validates origin, payload and stream lifecycle without exposing credentials', async t => {
  const inputs: string[] = [];
  const collaborations: unknown[] = [];
  const edits: unknown[] = [];
  const writingRequests: { writing: unknown; direction: unknown; passageInstructions: unknown }[] = [];
  const provider: Provider = {
    id: 'fixture', capabilities: { streaming: true, cancellation: true, temperature: false, outputLimit: false },
    async models() { return [{ id: 'fixture', name: 'Fixture model' }]; },
    async *generate(request) { inputs.push(request.manuscript); collaborations.push(request.collaboration); edits.push(request.edit); writingRequests.push({ writing: request.writing, direction: request.direction, passageInstructions: request.passageInstructions }); assert.equal(request.reasoning, 'off'); yield { type: 'status', phase: 'thinking' }; if (request.edit) yield { type: 'thinking', kind: 'summary', text: 'x'.repeat(20000) }; yield { type: 'text', text: 'A reply.' }; yield { type: 'complete', reason: 'stop' }; },
  };
  const middleware = createProviderMiddleware(provider);
  const server = createServer((req, res) => { void middleware(req, res, () => { res.writeHead(404).end(); }); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { Host: '127.0.0.1:5173', 'X-SRP-Request': 'studio', 'Content-Type': 'application/json' };
  await t.test('other websites and unexpected hosts are denied', async () => {
    assert.equal((await localRequest(`${base}/api/models`)).status, 403);
    assert.equal((await localRequest(`${base}/api/models`, { headers: { ...headers, Origin: 'https://unrelated.invalid' } })).status, 403);
    assert.equal((await localRequest(`${base}/api/models`, { headers: { ...headers, Host: 'unrelated.invalid' } })).status, 403);
  });
  await t.test('model list contains only provider identity and models', async () => {
    const response = await localRequest(`${base}/api/models`, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { provider: 'fixture', models: [{ id: 'fixture', name: 'Fixture model' }] });
  });
  await t.test('invalid and oversized requests never reach the provider', async () => {
    for (const input of [null, {}, { model: 'fixture', manuscript: 'x'.repeat(16001), notes: '', length: 'brief' }, { model: 'fixture', manuscript: 'Hello', notes: '', length: 'brief', reasoning: 'unsupported' }]) {
      assert.equal((await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify(input) })).status, 400);
    }
    assert.equal(inputs.length, 0);
  });
  await t.test('Unicode prose streams through and completes', async () => {
    const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ model: 'fixture', manuscript: 'Café 🕯', notes: '', length: 'brief', reasoning: 'off' }) });
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.match(text, /A reply\./);
    assert.match(text, /"type":"status","phase":"thinking"/);
    assert.match(text, /"type":"complete"/);
    assert.deepEqual(inputs, ['Café 🕯']);
    assert.deepEqual(collaborations, [{ mode: 'roleplay', humanCharacters: '', aiCharacters: '' }]);
  });
  await t.test('collaboration settings are validated and carried to the provider', async () => {
    const valid = { model: 'fixture', manuscript: 'A visitor arrived.', notes: '', length: 'brief', reasoning: 'off' };
    const count = inputs.length;
    for (const collaboration of [null, [], { mode: 'invalid' }, { humanCharacters: 'x'.repeat(501) }, { aiCharacters: 7 }]) {
      const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, collaboration }) });
      assert.equal(response.status, 400);
    }
    assert.equal(inputs.length, count);
    for (const mode of ['roleplay', 'co-writing']) {
      const collaboration = { mode, humanCharacters: 'the visitor', aiCharacters: 'the innkeeper' };
      const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, collaboration }) });
      assert.equal(response.status, 200);
      assert.deepEqual(collaborations.at(-1), collaboration);
    }
  });
  await t.test('writing controls and one-turn direction are validated before generation', async () => {
    const valid = { model: 'fixture', manuscript: 'Hello.', notes: '', length: 'brief', reasoning: 'off' };
    const count = inputs.length;
    for (const extra of [{ writing: null }, { writing: { initiative: 'unknown' } }, { writing: { style: 'x'.repeat(1001) } }, { direction: 7 }, { direction: 'x'.repeat(1001) }]) {
      const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, ...extra }) });
      assert.equal(response.status, 400);
    }
    assert.equal(inputs.length, count);
    const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, writing: { initiative: 'proactive', romance: 'adult', violence: 'unrestricted' }, direction: '  Stay here.  ' }) });
    assert.equal(response.status, 200);
    assert.equal((writingRequests.at(-1)!.writing as any).initiative, 'proactive');
    assert.equal((writingRequests.at(-1)!.writing as any).romance, 'adult');
    assert.equal((writingRequests.at(-1)!.writing as any).violence, 'unrestricted');
    assert.equal(writingRequests.at(-1)!.direction, 'Stay here.');
  });
  await t.test('paragraph actions validate before inference and thinking display is bounded separately', async () => {
    const valid = { model: 'fixture', manuscript: 'She walk home.', notes: '', length: 'brief', reasoning: 'off' };
    const count = inputs.length;
    for (const edit of [null, { action: 'delete', text: 'Hello' }, { action: 'custom', text: 'Hello' }, { action: 'grammar', text: 'x'.repeat(16001) }]) {
      assert.equal((await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, edit }) })).status, 400);
    }
    assert.equal(inputs.length, count);
    const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, edit: { action: 'grammar', text: '  She walk home.  ' } }) });
    assert.equal(response.status, 200);
    assert.deepEqual(edits.at(-1), { action: 'grammar', text: 'She walk home.', before: '', after: '', instruction: '' });
    const events = (await response.text()).split('\n\n').filter(Boolean).map(line => JSON.parse(line.slice(6)));
    assert.equal(events.find(e => e.type === 'thinking').text.length, 16000);
    assert.equal(events.find(e => e.type === 'text').text, 'A reply.');
  });
  await t.test('selection scope and enabled passage instructions reach the provider with explicit size limits', async () => {
    const valid = { model: 'fixture', manuscript: 'She walk home.', notes: '', length: 'brief', reasoning: 'off', edit: { action: 'grammar', text: 'walk', scope: 'selection' } };
    const count = inputs.length;
    for (const passageInstructions of [5, 'x'.repeat(8001)]) assert.equal((await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, passageInstructions }) })).status, 400);
    assert.equal(inputs.length, count);
    const response = await localRequest(`${base}/api/continue`, { method: 'POST', headers, body: JSON.stringify({ ...valid, passageInstructions: 'Keep her name unknown.' }) });
    assert.equal(response.status, 200); assert.equal((edits.at(-1) as any).scope, 'selection'); assert.equal(writingRequests.at(-1)!.passageInstructions, 'Keep her name unknown.');
  });
});
