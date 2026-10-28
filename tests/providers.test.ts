import test from 'node:test';
import assert from 'node:assert/strict';
import { HttpProvider } from '../src/providers/http.ts';
import { readSSE } from '../src/providers/sse.ts';
import type { ContinuationRequest, GenerationEvent } from '../src/providers/types.ts';

const request = (signal = new AbortController().signal): ContinuationRequest => ({ model: 'test-model', manuscript: 'The door opened.', length: 'brief', signal });
const event = (data: unknown) => `data: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`;
function response(text: string, stride = 7) {
  const encoded = new TextEncoder().encode(text);
  return new Response(new ReadableStream({ start(controller) {
    for (let i = 0; i < encoded.length; i += stride) controller.enqueue(encoded.slice(i, i + stride));
    controller.close();
  } }), { headers: { 'content-type': 'text/event-stream' } });
}
function mockProvider(text: string, id: 'lm-studio' | 'chatgpt' = 'lm-studio') {
  return new HttpProvider({ id, baseUrl: id === 'chatgpt' ? 'https://api.openai.com/v1' : 'http://localhost:1234/v1', token: async () => 'test-only', fetch: async () => response(text) });
}
async function collect(provider: HttpProvider, input = request()) { return Array.fromAsync(provider.generate(input)); }

test('SSE handles every byte boundary, Unicode, comments and CRLF', async () => {
  const stream = response(': comment\r\ndata: {"text":\r\ndata: "café 🕯"}\r\n\r\n', 1);
  assert.deepEqual(await Array.fromAsync(readSSE(stream.body!, request().signal)), ['{"text":\n"café 🕯"}']);
});
test('compatible provider consumes text and requires confirmed completion', async () => {
  const p = mockProvider(event({ choices: [{ delta: { content: 'A knock.' } }] }) + event({ choices: [{ delta: {}, finish_reason: 'stop' }] }) + event('[DONE]'));
  assert.deepEqual(await collect(p), [{ type: 'text', text: 'A knock.' }, { type: 'complete', reason: 'stop' }]);
});

test('compatible reasoning deltas report activity without leaking reasoning text', async () => {
  const p = mockProvider(event({ choices: [{ delta: { reasoning_content: 'PRIVATE THINKING' } }] }) + event({ choices: [{ delta: { content: 'Story.' } }] }) + event({ choices: [{ finish_reason: 'stop' }] }) + event('[DONE]'));
  assert.deepEqual(await collect(p), [{ type: 'status', phase: 'thinking' }, { type: 'text', text: 'Story.' }, { type: 'complete', reason: 'stop' }]);
});
test('token limit is distinguished from ordinary completion', async () => {
  const p = mockProvider(event({ choices: [{ finish_reason: 'length' }] }) + event('[DONE]'));
  assert.deepEqual(await collect(p), [{ type: 'complete', reason: 'length' }]);
});
test('truncated streams, missing finish reasons, and malformed events fail', async () => {
  for (const data of [event({ choices: [{ delta: { content: 'Partial' } }] }), event('[DONE]'), 'data: {broken}\n\n']) {
    await assert.rejects(collect(mockProvider(data)), /completion|unreadable/);
  }
});
test('abort retains delivered text, rejects buffered late data and reports interrupted', async () => {
  const controller = new AbortController();
  const p = mockProvider(event({ choices: [{ delta: { content: 'First' } }] }) + event({ choices: [{ delta: { content: 'LATE' } }] }) + event({ choices: [{ finish_reason: 'stop' }] }) + event('[DONE]'));
  const events = [];
  for await (const part of p.generate(request(controller.signal))) {
    events.push(part);
    if (part.type === 'text') controller.abort();
  }
  assert.deepEqual(events, [{ type: 'text', text: 'First' }, { type: 'interrupted' }]);
});
test('ChatGPT sends only supported fields, account token and fresh manuscript context', async () => {
  let sent: any;
  const p = new HttpProvider({ id: 'chatgpt', baseUrl: 'https://api.openai.com/v1', token: async () => 'fake-token', fetch: async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal((init?.headers as any).Authorization, 'Bearer fake-token');
    sent = JSON.parse(init?.body as string);
    return response(event({ type: 'response.output_text.delta', delta: 'Story.' }) + event({ type: 'response.completed' }));
  } });
  assert.deepEqual(await collect(p), [{ type: 'text', text: 'Story.' }, { type: 'complete', reason: 'stop' }]);
  assert.deepEqual(Object.keys(sent).sort(), ['input', 'instructions', 'model', 'store', 'stream']);
  assert.equal(sent.store, false); assert.equal(sent.stream, true);
  assert.deepEqual(sent.input, [{ role: 'user', content: 'The door opened.' }]);
});
test('ChatGPT failures after text never masquerade as successful completion', async () => {
  const p = mockProvider(event({ type: 'response.output_text.delta', delta: 'Partial' }) + event({ type: 'response.failed', response: { error: { code: 'subscription_sharing_usage_limit_exceeded' } } }), 'chatgpt');
  const delivered: GenerationEvent[] = [];
  await assert.rejects(async () => { for await (const e of p.generate(request())) delivered.push(e); }, /ChatGPT usage limit reached/);
  assert.deepEqual(delivered, [{ type: 'text', text: 'Partial' }]);
  await assert.rejects(collect(mockProvider(event('[DONE]'), 'chatgpt')), /completion/);
});
test('ChatGPT model discovery uses visible account catalog slugs', async () => {
  const p = new HttpProvider({ id: 'chatgpt', baseUrl: 'https://api.openai.com/v1', token: async () => 'fake-token', fetch: async () => Response.json({ models: [{ slug: 'allowed', display_name: 'Allowed', visibility: 'list' }, { slug: 'hidden', visibility: 'hidden' }] }) });
  assert.deepEqual(await p.models(request().signal), [{ id: 'allowed', name: 'Allowed' }]);
});
test('ChatGPT accepts a headerless SSE stream but still rejects non-SSE bodies and explicit wrong media types', async () => {
  const stream = event({ type: 'response.output_text.delta', delta: 'Story.' }) + event({ type: 'response.completed' });
  const provider = (body: string, contentType?: string) => new HttpProvider({ id: 'chatgpt', baseUrl: 'https://api.openai.com/v1', token: async () => 'fixture', fetch: async () => new Response(new TextEncoder().encode(body), { headers: contentType ? { 'Content-Type': contentType } : {} }) });
  assert.deepEqual(await collect(provider(stream)), [{ type: 'text', text: 'Story.' }, { type: 'complete', reason: 'stop' }]);
  await assert.rejects(collect(provider('{"output":"not a stream"}')), /before completion/);
  await assert.rejects(collect(provider(stream, 'application/json')), /text event stream/);
});
test('authentication, limits, unavailable models and server errors are sanitized without fallback', async () => {
  for (const status of [401, 403, 404, 429, 500]) {
    let calls = 0;
    const p = new HttpProvider({ id: 'openai-compatible', baseUrl: 'https://example.invalid/v1', fetch: async () => { calls++; return new Response('PRIVATE SERVER DETAILS', { status }); } });
    await assert.rejects(collect(p), (error: Error) => error.message.includes(`HTTP ${status}`) && !error.message.includes('PRIVATE'));
    assert.equal(calls, 1);
  }
});
test('rejects insecure remote URLs, embedded credentials and alternate ChatGPT endpoints', () => {
  for (const baseUrl of ['http://example.com/v1', 'https://key:secret@example.com/v1', 'https://example.com/v1?key=secret']) {
    assert.throws(() => new HttpProvider({ id: 'openai-compatible', baseUrl }), /HTTPS/);
  }
  assert.throws(() => new HttpProvider({ id: 'chatgpt', baseUrl: 'https://example.com/v1' }), /public OpenAI/);
});
test('missing ChatGPT token does not make a network request', async () => {
  const p = new HttpProvider({ id: 'chatgpt', baseUrl: 'https://api.openai.com/v1', fetch: async () => { throw new Error('Must not call'); } });
  await assert.rejects(collect(p), /Sign in/);
});

test('ChatGPT exposes public summary deltas only, separate from prose', async () => {
  const p = new HttpProvider({ id: 'chatgpt', baseUrl: 'https://api.openai.com/v1', token: async () => 'fixture', fetch: async () => response(
    event({ type: 'response.reasoning_text.delta', delta: 'PRIVATE RAW' }) +
    event({ type: 'response.reasoning_summary_text.delta', delta: 'PUBLIC SUMMARY' }) +
    event({ type: 'response.output_text.delta', delta: 'Story.' }) + event({ type: 'response.completed' })) });
  const events = await collect(p);
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE RAW/);
  assert.ok(events.some(e => e.type === 'thinking' && e.kind === 'summary' && e.text === 'PUBLIC SUMMARY'));
  assert.deepEqual(events.filter(e => e.type === 'text'), [{ type: 'text', text: 'Story.' }]);
});
