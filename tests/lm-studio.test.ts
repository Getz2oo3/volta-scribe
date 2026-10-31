import test from 'node:test';
import assert from 'node:assert/strict';
import { LmStudioProvider } from '../src/providers/lm-studio.ts';
import { streamWatchdog } from '../src/providers/watchdog.ts';
import type { ContinuationRequest, GenerationEvent } from '../src/providers/types.ts';

const input = (): ContinuationRequest => ({ model: 'qwen', manuscript: 'A knock at the door.', length: 'brief', signal: new AbortController().signal });
const catalog = (allowed: string[] = ['off', 'on']) => ({ models: [
  { type: 'embedding', key: 'embedder' },
  { type: 'llm', key: 'qwen', display_name: 'Qwen', capabilities: { reasoning: { allowed_options: allowed } } },
] });
const end = { type: 'chat.end', result: { output: [{ type: 'message', content: 'A reply.' }] } };
function fixture(events: unknown[], allowed = ['off', 'on']) {
  const payloads: any[] = [];
  const urls: string[] = [];
  const provider = new LmStudioProvider({ baseUrl: 'http://localhost:1234/v1', fetch: async (url, init) => {
    urls.push(String(url));
    if (!init?.body) return Response.json(catalog(allowed));
    payloads.push(JSON.parse(init.body as string));
    const encoded = new TextEncoder().encode(events.map(event => `event: native\ndata: ${JSON.stringify(event)}\n\n`).join(''));
    return new Response(new ReadableStream({ start(controller) {
      for (let i = 0; i < encoded.length; i += 3) controller.enqueue(encoded.slice(i, i + 3));
      controller.close();
    } }), { headers: { 'content-type': 'text/event-stream' } });
  } });
  return { provider, payloads, urls };
}

test('LM Studio filters text models and advertises only supported thinking settings', async () => {
  const { provider, urls } = fixture([]);
  assert.deepEqual(await provider.models(input().signal), [{ id: 'qwen', name: 'Qwen', reasoningOptions: ['off', 'on'] }]);
  assert.deepEqual(urls, ['http://localhost:1234/api/v1/models']);
});

test('LM Studio budgets against loaded context capacity, not the theoretical model maximum',async()=>{
  const provider=new LmStudioProvider({baseUrl:'http://localhost:1234/v1',fetch:async()=>Response.json({models:[
    {type:'llm',key:'loaded',max_context_length:262144,loaded_instances:[{config:{context_length:8192}},{config:{context_length:16384}}]},
    {type:'llm',key:'unloaded',max_context_length:262144,loaded_instances:[]}
  ]})});
  const models=await provider.models(input().signal);assert.equal(models[0].contextTokens,8192);assert.equal(models[1].contextTokens,undefined);
});

test('native generation defaults supported reasoning to off and streams prose once', async () => {
  const { provider, payloads, urls } = fixture([{ type: 'message.delta', content: 'A reply.' }, end]);
  assert.deepEqual(await Array.fromAsync(provider.generate(input())), [{ type: 'text', text: 'A reply.' }, { type: 'complete', reason: 'stop' }]);
  assert.equal(payloads[0].reasoning, 'off');
  assert.equal(payloads[0].store, false);
  assert.equal(payloads[0].input, input().manuscript);
  assert.equal(typeof payloads[0].system_prompt, 'string');
  assert.deepEqual(Object.keys(payloads[0]).sort(), ['input', 'model', 'reasoning', 'store', 'stream', 'system_prompt']);
  assert.equal(urls.at(-1), 'http://localhost:1234/api/v1/chat');
});

test('analysis preserves the local model default reasoning instead of forcing prose latency settings',async()=>{
  const {provider,payloads}=fixture([{type:'message.delta',content:'{"candidates":[],"memory":[]}'},end]);
  await Array.fromAsync(provider.generate({...input(),task:'discovery'}));assert.equal(payloads[0].reasoning,undefined);
});

test('configured reserve caps native output and reaching it is an incomplete contribution',async()=>{
  const {provider,payloads}=fixture([{type:'message.delta',content:'Partial prose.'},{type:'chat.end',result:{output:[{type:'message',content:'Partial prose.'}],stats:{total_output_tokens:1024}}}]);
  const events=await Array.fromAsync(provider.generate({...input(),outputTokens:1024}));
  assert.equal(payloads[0].max_output_tokens,1024);assert.deepEqual(events.at(-1),{type:'complete',reason:'length'});
});

test('public local-model thinking stays separate from manuscript text', async () => {
  const { provider, payloads } = fixture([
    { type: 'model_load.progress', progress: 0.5 }, { type: 'prompt_processing.start' },
    { type: 'reasoning.delta', content: 'MODEL THINKING' },
    { type: 'message.delta', content: 'Café 🕯' }, end,
  ]);
  const events = await Array.fromAsync(provider.generate({ ...input(), reasoning: 'on' }));
  assert.equal(payloads[0].reasoning, 'on');
  assert.deepEqual(events, [{ type: 'status', phase: 'loading' }, { type: 'status', phase: 'processing' }, { type: 'status', phase: 'thinking' }, { type: 'thinking', text: 'MODEL THINKING', kind: 'model-output' }, { type: 'text', text: 'Café 🕯' }, { type: 'complete', reason: 'stop' }]);
  assert.doesNotMatch(JSON.stringify(events.filter(e => e.type === 'text')), /MODEL THINKING/);
});

test('reasoning is omitted for model default or unadvertised capability; unsupported settings fail before generation', async () => {
  for (const [allowed, reasoning] of [[[], undefined], [['off', 'on'], 'default']] as const) {
    const { provider, payloads } = fixture([{ type: 'message.delta', content: 'A reply.' }, end], [...allowed]);
    await Array.fromAsync(provider.generate({ ...input(), reasoning }));
    assert.equal('reasoning' in payloads[0], false);
  }
  const { provider, payloads } = fixture([]);
  await assert.rejects(Array.fromAsync(provider.generate({ ...input(), reasoning: 'high' })), /does not support/);
  assert.equal(payloads.length, 0);
});

test('native error, empty completion and missing terminal events cannot silently succeed', async () => {
  for (const events of [
    [end], [{ type: 'reasoning.delta', content: 'thinking only' }, end],
    [{ type: 'message.delta', content: 'Partial' }],
    [{ type: 'message.delta', content: 'Partial' }, { type: 'error', error: { message: 'PRIVATE DATA' } }, end],
    [{ type: 'message.delta', content: 'Partial' }, { type: 'chat.end' }],
    [{ type: 'tool_call.start' }, end],
  ]) {
    const { provider } = fixture(events);
    const received: GenerationEvent[] = [];
    await assert.rejects(async () => { for await (const event of provider.generate(input())) received.push(event); }, (error: Error) => !error.message.includes('PRIVATE DATA'));
    assert.equal(received.some(e => e.type === 'complete'), false);
  }
});

test('stop during native thinking or writing rejects buffered late prose', async () => {
  for (const first of [{ type: 'reasoning.delta', content: 'private' }, { type: 'message.delta', content: 'First' }]) {
    const { provider } = fixture([first, { type: 'message.delta', content: 'LATE' }, end]);
    const controller = new AbortController();
    const events: GenerationEvent[] = [];
    for await (const event of provider.generate({ ...input(), signal: controller.signal })) {
      events.push(event); controller.abort();
    }
    assert.equal(events.at(-1)?.type, 'interrupted');
    assert.doesNotMatch(JSON.stringify(events), /LATE|private/);
  }
});

test('ongoing activity survives the old two-minute deadline; idle and absolute limits still stop', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const expired: string[] = [];
  const watch = streamWatchdog(reason => expired.push(reason));
  t.mock.timers.tick(100_000); watch.touch();
  t.mock.timers.tick(100_000); watch.touch();
  assert.equal(expired.join(','), '');
  t.mock.timers.tick(120_000);
  assert.equal(expired.join(','), 'idle');
  watch.touch(); t.mock.timers.tick(600_000);
  assert.equal(expired.join(','), 'idle');
  const active = streamWatchdog(reason => expired.push(reason));
  for (let i = 0; i < 6; i++) { t.mock.timers.tick(100_000); active.touch(); }
  assert.equal(expired.join(','), 'idle,limit');
  const disposed = streamWatchdog(reason => expired.push(reason));
  disposed.dispose(); t.mock.timers.tick(600_000);
  assert.equal(expired.join(','), 'idle,limit');
});
