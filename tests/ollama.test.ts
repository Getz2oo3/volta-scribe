import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { OllamaProvider } from '../src/providers/ollama.ts';
import type { ContinuationRequest, GenerationEvent } from '../src/providers/types.ts';
import { ModelPreferences } from '../src/model-preferences.ts';
import { readAnalysisBinding } from '../src/discovery-controls.ts';
import { createProviderMiddleware } from '../src/server/provider-middleware.ts';

const input = (): ContinuationRequest => ({ model: 'qwen:latest', manuscript: 'A knock at the door.', length: 'brief', contextTokens: 16384, outputTokens: 4096, signal: new AbortController().signal });
const info = { capabilities: ['completion', 'thinking'], thinking: { values: [false, true] }, model_info: { 'general.architecture': 'qwen', 'qwen.context_length': 131072 } };
const completed = [{ message: { content: 'Café 🕯' }, done: false }, { message: { content: '' }, done: true, done_reason: 'stop' }];
function fixture(events: unknown[] = completed, details: any = info) {
  const calls: { path: string; payload: any }[] = [];
  const provider = new OllamaProvider({ baseUrl: 'http://localhost:11434', fetch: async (url, init) => {
    const path = new URL(String(url)).pathname, payload = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ path, payload });
    if (path === '/api/show') return Response.json(details);
    if (path === '/api/tags') return Response.json({ models: [{ model: 'qwen:latest' }] });
    if (path === '/api/ps') return Response.json({ models: [{ model: 'qwen:latest', context_length: 16384 }] });
    assert.equal(path, '/api/chat');
    const bytes = new TextEncoder().encode(events.map(e => JSON.stringify(e)).join('\r\n'));
    return new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3)); c.close(); } }), { headers: { 'Content-Type': 'application/x-ndjson' } });
  } });
  return { provider, calls };
}

test('Ollama discovers installed local text models without loading them and uses allocated context', async () => {
  const { provider, calls } = fixture();
  assert.deepEqual(await provider.models(input().signal), [{ id: 'qwen:latest', name: 'qwen:latest', contextTokens: 16384, reasoningOptions: ['off', 'on'] }]);
  assert.equal(calls.some(c => c.path === '/api/chat'), false);
  for (const details of [{ ...info, remote_host: 'https://ollama.com' }, { capabilities: ['embedding'] }]) {
    assert.deepEqual(await fixture([], details).provider.models(input().signal), []);
    await assert.rejects(Array.fromAsync(fixture([], details).provider.generate(input())), /local text model/);
  }
});

test('unloaded Ollama model uses explicit 8k default or configured num_ctx, never architecture maximum', async () => {
  for (const [parameters, expected] of [['', 8192], ['temperature 0.7\nnum_ctx 16384\n', 16384]] as const) {
    const p = new OllamaProvider({ baseUrl: 'http://localhost:11434/api', fetch: async url => {
      const path = new URL(String(url)).pathname;
      return Response.json(path.endsWith('tags') ? { models: [{ name: 'qwen' }] } : path.endsWith('ps') ? { models: [] } : { ...info, parameters });
    } });
    assert.equal((await p.models(input().signal))[0].contextTokens, expected);
  }
});

test('native stream handles split UTF-8, CRLF and final line; applies shared instructions and budget', async () => {
  const { provider, calls } = fixture();
  const events = await Array.fromAsync(provider.generate({ ...input(), notes: 'The key is brass.', direction: 'Stay in the room.' }));
  assert.deepEqual(events.filter(e => e.type === 'text'), [{ type: 'text', text: 'Café 🕯' }]);
  assert.deepEqual(events.at(-1), { type: 'complete', reason: 'stop' });
  const body = calls.at(-1)!.payload;
  assert.deepEqual(body.options, { num_ctx: 16384, num_predict: 4096 });
  assert.equal(body.think, false); assert.equal(body.stream, true);
  assert.match(body.messages[0].content, /The key is brass/); assert.match(body.messages[0].content, /Stay in the room/);
  assert.equal(body.messages[1].content, input().manuscript);
});

test('thinking output is separate, levels follow metadata, and legacy models use default behavior', async () => {
  const { provider, calls } = fixture([{ message: { thinking: 'Public model output' }, done: false }, ...completed]);
  const events = await Array.fromAsync(provider.generate({ ...input(), reasoning: 'on' }));
  assert.equal(calls.at(-1)!.payload.think, true);
  assert.equal(events.some(e => e.type === 'thinking' && e.text === 'Public model output'), true);
  assert.equal(events.filter(e => e.type === 'text').length, 1);
  const named = fixture(completed, { ...info, thinking: { values: ['low', 'medium', 'high'] } });
  await Array.fromAsync(named.provider.generate({ ...input(), reasoning: 'high' }));
  assert.equal(named.calls.at(-1)!.payload.think, 'high');
  await assert.rejects(Array.fromAsync(named.provider.generate({ ...input(), reasoning: 'off' })), /thinking setting/);
  const legacy = fixture(completed, { capabilities: ['completion', 'thinking'] });
  await Array.fromAsync(legacy.provider.generate(input()));
  assert.equal('think' in legacy.calls.at(-1)!.payload, false);
});

test('revisions share editing instructions; discovery requests JSON and model-default thinking', async () => {
  const edit = fixture();
  await Array.fromAsync(edit.provider.generate({ ...input(), edit: { action: 'grammar', text: 'He were home.', before: '', after: '', instruction: '', scope: 'selection' } }));
  assert.match(edit.calls.at(-1)!.payload.messages[0].content, /Revise only the supplied passage/);
  const discovery = fixture([{ message: { content: '{"candidates":[],"memory":[]}' }, done: true, done_reason: 'stop' }]);
  await Array.fromAsync(discovery.provider.generate({ ...input(), task: 'discovery' }));
  assert.equal(discovery.calls.at(-1)!.payload.format, 'json');
  assert.equal('think' in discovery.calls.at(-1)!.payload, false);
});

test('empty, broken, tool and error responses never count as successful; provider detail stays private', async () => {
  for (const events of [[], [{ done: true }], [{ message: { content: 'Partial' } }], [{ error: 'PRIVATE SERVER DETAIL' }], [{ message: { tool_calls: [{}] } }], [{ message: { content: 'Partial' }, done: true, done_reason: 'tool_calls' }], [null]]) {
    const seen: GenerationEvent[] = [];
    await assert.rejects(async () => { for await (const e of fixture(events).provider.generate(input())) seen.push(e); }, (e: Error) => !e.message.includes('PRIVATE SERVER DETAIL'));
    assert.equal(seen.some(e => e.type === 'complete'), false);
  }
  const length = fixture([{ message: { content: 'Partial' }, done: true, done_reason: 'length' }]);
  assert.deepEqual((await Array.fromAsync(length.provider.generate(input()))).at(-1), { type: 'complete', reason: 'length' });
  await assert.rejects(Array.fromAsync(fixture().provider.generate({ ...input(), contextTokens: 262144 })), /advertised limit/);
});

test('cancellation closes a blocked native stream and retains already delivered prose', async () => {
  const controller = new AbortController(); let cancelled = false;
  const p = new OllamaProvider({ baseUrl: 'http://localhost:11434', fetch: async url => String(url).endsWith('/show') ? Response.json(info) : new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"message":{"content":"Partial"},"done":false}\n')); }, cancel() { cancelled = true; } })) });
  const events: GenerationEvent[] = [];
  for await (const event of p.generate({ ...input(), signal: controller.signal })) { events.push(event); if (event.type === 'text') controller.abort(); }
  assert.equal(cancelled, true); assert.deepEqual(events.at(-1), { type: 'interrupted' });
});

test('Ollama preference and analysis binding survive restoration', () => {
  const values = new Map<string, string>(), storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  const p = new ModelPreferences(storage); p.setProvider('ollama'); p.setModel('ollama', '', 'qwen:latest');
  assert.equal(new ModelPreferences(storage).provider, 'ollama'); assert.equal(new ModelPreferences(storage).model('ollama'), 'qwen:latest');
  const binding = { model: 'qwen:latest', label: 'Ollama · Qwen', headers: { 'X-SRP-Provider': 'ollama' }, capacity: 16384, reserve: 4096 };
  assert.deepEqual(readAnalysisBinding(binding), binding);
});

test('Ollama unreachable errors are actionable and endpoint stays local', async () => {
  const p = new OllamaProvider({ baseUrl: 'http://localhost:11434', fetch: async () => { throw new Error('SECRET'); } });
  await assert.rejects(p.models(input().signal), /Start the Ollama app/);
  assert.throws(() => new OllamaProvider({ baseUrl: 'https://remote.example' }), /local server/);
});

test('server routes Ollama catalog, writing, editing and discovery with explicit budget', async t => {
  const previous = process.env.SRP_OLLAMA_URL;
  const payloads: any[] = [];
  const ollama = createServer(async (req, res) => {
    const parts: Buffer[] = []; for await (const c of req) parts.push(c);
    const body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : undefined;
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/tags') res.end(JSON.stringify({ models: [{ model: 'qwen:latest' }] }));
    else if (req.url === '/api/ps') res.end(JSON.stringify({ models: [] }));
    else if (req.url === '/api/show') res.end(JSON.stringify(info));
    else { payloads.push(body); res.end(JSON.stringify({ message: { content: body.format ? '{"candidates":[],"memory":[]}' : 'A reply.' }, done: true, done_reason: 'stop' }) + '\n'); }
  });
  await new Promise<void>(resolve => ollama.listen(0, '127.0.0.1', resolve));
  process.env.SRP_OLLAMA_URL = `http://127.0.0.1:${(ollama.address() as AddressInfo).port}`;
  const middleware = createProviderMiddleware();
  const server = createServer((req, res) => { void middleware(req, res, () => res.writeHead(404).end()); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { middleware.dispose(); server.closeAllConnections(); server.close(); ollama.closeAllConnections(); ollama.close(); if (previous === undefined) delete process.env.SRP_OLLAMA_URL; else process.env.SRP_OLLAMA_URL = previous; });
  const call = (path: string, body?: any) => new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: (server.address() as AddressInfo).port, path, method: body ? 'POST' : 'GET', headers: { Host: '127.0.0.1:5173', 'X-SRP-Request': 'studio', 'X-SRP-Provider': 'ollama', 'Content-Type': 'application/json' } }, res => { let text = ''; res.on('data', c => { text += c; }); res.on('end', () => resolve({ status: res.statusCode!, text })); });
    req.on('error', reject); req.end(body ? JSON.stringify(body) : undefined);
  });
  assert.equal(JSON.parse((await call('/api/models')).text).provider, 'ollama');
  assert.deepEqual(JSON.parse((await call('/api/count-tokens', {})).text), { supported: false });
  for (const edit of [undefined, { action: 'grammar', text: 'He were home.', before: '', after: '', instruction: '', scope: 'selection' }]) {
    const result = await call('/api/continue', { ...input(), signal: undefined, notes: '', edit });
    assert.equal(result.status, 200); assert.match(result.text, /"type":"complete"/);
  }
  const discovery = await call('/api/discover', { model: 'qwen:latest', text: 'Mara waited.', outputTokens: 4096, contextTokens: 16384 });
  assert.equal(discovery.status, 200); assert.deepEqual(JSON.parse(discovery.text).candidates, []);
  assert.equal(payloads.length, 3); assert.equal(payloads.every(p => p.options.num_ctx === 16384 && p.options.num_predict === 4096), true);
  assert.equal((await call('/api/discover', { model: 'qwen', text: 'A', contextTokens: -1 })).status, 400);
});
