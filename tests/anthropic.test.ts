import test from 'node:test';
import assert from 'node:assert/strict';
import { AnthropicProvider } from '../src/providers/anthropic.ts';
import type { ContinuationRequest } from '../src/providers/types.ts';
const input = (signal = new AbortController().signal): ContinuationRequest => ({ model: 'fixture-claude', manuscript: 'She walk home.', length: 'brief', notes: 'Quiet evening.', signal });
const event = (data: unknown) => `data: ${JSON.stringify(data)}\n\n`;
const text = { type: 'content_block_delta', delta: { type: 'text_delta', text: 'She walked home.' } };
const finish = (reason = 'end_turn') => event({ type: 'message_delta', delta: { stop_reason: reason } }) + event({ type: 'message_stop' });
const stream = (s: string) => new Response(s, { headers: { 'Content-Type': 'text/event-stream' } });
const provider = (s: string) => new AnthropicProvider({ baseUrl: 'https://api.anthropic.com/v1', maxOutputTokens: 4096, token: async () => 'fake-key', fetch: async () => stream(s) });

test('Anthropic native requests carry writing/edit context and required fields, with no guessed sampling settings', async () => {
  let sent: any;
  const p = new AnthropicProvider({ baseUrl: 'https://api.anthropic.com/v1', maxOutputTokens: 2048, token: async () => 'fake-key', fetch: async (url, options) => {
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    assert.equal(options?.redirect, 'error');
    assert.equal((options?.headers as any).Authorization, 'Bearer fake-key');
    assert.equal((options?.headers as any)['anthropic-version'], '2026-10-21');
    sent = JSON.parse(options?.body as string);
    return stream(event(text) + finish());
  } });
  const result = await Array.fromAsync(p.generate({ ...input(), edit: { action: 'grammar', text: 'She walk home.', before: '', after: '', instruction: '' }, direction: 'NOT FOR EDIT', writing: { initiative: 'follow', pacing: 'measured', creativity: 'balanced', romance: 'natural', violence: 'restrained', style: '', boundaries: '' } }));
  assert.equal(sent.max_tokens, 2048); assert.equal(sent.stream, true);
  assert.match(sent.system, /She walk home/); assert.doesNotMatch(sent.system, /NOT FOR EDIT/);
  assert.deepEqual(Object.keys(sent).sort(), ['max_tokens', 'messages', 'model', 'stream', 'system']);
  assert.deepEqual(result, [{ type: 'text', text: 'She walked home.' }, { type: 'complete', reason: 'stop' }]);
});

test('Anthropic paginates model discovery and uses provider display names', async () => {
  let calls = 0;
  const p = new AnthropicProvider({ baseUrl: 'https://api.anthropic.com/v1', maxOutputTokens: 4096, fetch: async url => {
    calls++;
    assert.match(String(url), calls === 1 ? /models\?limit=100$/ : /after_id=first$/);
    return Response.json(calls === 1 ? { data: [{ id: 'first', display_name: 'First', max_input_tokens:200000 }], has_more: true, last_id: 'first' } : { data: [{ id: 'second', display_name: 'Second' }], has_more: false });
  } });
  assert.deepEqual(await p.models(input().signal), [{ id: 'first', name: 'First',contextTokens:200000,outputReserveTokens:4096 }, { id: 'second', name: 'Second',outputReserveTokens:4096 }]);
});

test('Anthropic separates thinking activity, recognizes limits, and rejects incomplete/unsupported output', async () => {
  const thought = event({ type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'Not fiction' } });
  const result = await Array.fromAsync(provider(thought + event(text) + finish('max_tokens')).generate(input()));
  assert.deepEqual(result, [{ type: 'status', phase: 'thinking' }, { type: 'text', text: 'She walked home.' }, { type: 'complete', reason: 'length' }]);
  for (const s of [event(text), event(text) + event({ type: 'message_stop' }), finish(), event(text) + finish('tool_use'), event({ type: 'error', error: { message: 'secret upstream details' } }), 'data: {broken}\n\n']) {
    await assert.rejects(Array.fromAsync(provider(s).generate(input())), error => error instanceof Error && !error.message.includes('secret upstream'));
  }
});

test('Anthropic cancellation rejects buffered late prose', async () => {
  const controller = new AbortController(); const events = [];
  for await (const e of provider(event(text) + event(text) + finish()).generate(input(controller.signal))) {
    events.push(e); if (e.type === 'text') controller.abort();
  }
  assert.deepEqual(events, [{ type: 'text', text: 'She walked home.' }, { type: 'interrupted' }]);
});
