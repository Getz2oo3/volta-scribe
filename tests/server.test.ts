import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createProviderMiddleware } from '../src/server/provider-middleware.ts';
import type { Provider } from '../src/providers/types.ts';

test('token counting uses the selected provider without generation and reports unsupported counters',async()=>{
  let generated=0,counted=0;
  const provider:Provider={id:'fixture',capabilities:{streaming:true,cancellation:true,temperature:false,outputLimit:false},models:async()=>[],
    countTokens:async(model,system,manuscript)=>{counted++;assert.equal(model,'fixture');assert.equal(system,'Instructions');assert.equal(manuscript,'Prose');return 123;},
    async *generate(){generated++;yield {type:'complete',reason:'stop'};}};
  const middleware=createProviderMiddleware(provider),server=createServer((req,res)=>{void middleware(req,res,()=>res.writeHead(404).end());});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/count-tokens`;
  const call=(body:any)=>localRequest(url,{method:'POST',headers:{Host:'127.0.0.1:5173','Content-Type':'application/json','X-SRP-Request':'studio'},body:JSON.stringify(body)});
  try {
    assert.equal((await call({model:'fixture',system:123,manuscript:'Prose'})).status,400);
    assert.deepEqual(await (await call({model:'fixture',system:'Instructions',manuscript:'Prose'})).json(),{supported:true,tokens:123});
    delete provider.countTokens;assert.deepEqual(await (await call({})).json(),{supported:false});
    assert.equal(counted,1);assert.equal(generated,0);
  }finally{middleware.dispose();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
import { ApiConnections, newApiData } from '../src/server/api-connections.ts';
import { instructions } from '../src/providers/types.ts';
import { assembleContext } from '../src/retrieval.ts';
import { StudioDocument } from '../src/editor/document.ts';

test('independent remote discovery continues during local writing without losing its completion',async t=>{
 let started!:()=>void,finish!:()=>void,signal:AbortSignal|undefined;
 const ready=new Promise<void>(r=>started=r),release=new Promise<void>(r=>finish=r);
 const provider:Provider={id:'fixture',capabilities:{streaming:true,cancellation:true,temperature:false,outputLimit:false},models:async()=>[],async *generate(input){
  if(input.task==='discovery'){signal=input.signal;started();await release;yield {type:'text',text:'{"candidates":[],"memory":[]}'};}
  else yield {type:'text',text:'A short reply.'};
  yield {type:'complete',reason:'stop'};
 }};
 const middleware=createProviderMiddleware(provider),server=createServer((req,res)=>{void middleware(req,res,()=>res.writeHead(404).end());});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{finish();middleware.dispose();server.closeAllConnections();server.close();});
 const url=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 const call=(path:string,input:any,headers:any)=>localRequest(url+path,{method:'POST',headers:{Host:'127.0.0.1:5173','X-SRP-Request':'studio','Content-Type':'application/json',...headers},body:JSON.stringify(input)});
 const pending=call('/api/discover',{model:'fixture',text:'Nora waited.'},{'X-SRP-Provider':'api','X-SRP-Api-Id':'remote'});await ready;
 const prose=await call('/api/continue',{model:'fixture',manuscript:'Nora waited.',notes:'',length:'brief'},{'X-SRP-Provider':'lm-studio'});
 assert.equal(prose.status,200);assert.match(await prose.text(),/A short reply/);assert.equal(signal?.aborted,false);finish();assert.equal((await pending).status,200);
});

test('long-story continuation and targeted edits reach the provider while discovery yields', async t => {
  let analysisStarted!: () => void;
  let started = new Promise<void>(resolve => { analysisStarted = resolve; });
  const received: any[] = [];
  const provider: Provider = { id:'fixture', capabilities:{streaming:true,cancellation:true,temperature:false,outputLimit:false}, models:async()=>[],
    async *generate(input) {
      if (input.task === 'discovery') {
        analysisStarted();
        await new Promise<void>(resolve => input.signal.addEventListener('abort', () => resolve(), {once:true}));
        yield {type:'interrupted'}; return;
      }
      received.push(input);
      assert.match(instructions(input), /omitted, not erased/);
      yield {type:'text',text:input.edit ? 'I was waiting.' : 'Megan returned.'};
      yield {type:'complete',reason:'stop'};
    } };
  const middleware = createProviderMiddleware(provider);
  const server = createServer((req,res) => { void middleware(req,res,()=>res.writeHead(404).end()); });
  await new Promise<void>(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => { middleware.dispose(); server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = (path:string, body:unknown) => localRequest(url+path,{method:'POST',headers:{Host:'127.0.0.1:5173','X-SRP-Request':'studio','Content-Type':'application/json'},body:JSON.stringify(body)});
  const full = 'Old story. '.repeat(8000) + 'Fran waited at the Dry Well.';
  const base={model:'fixture',manuscript:'',length:'brief' as const,signal:new AbortController().signal};
  const budget={capacity:32768,reserve:8192,semantic:true};
  const continuation = assembleContext(new StudioDocument([full]),[],[],base,budget);
  const revisionDoc=new StudioDocument([full,'I were waiting.','She stayed. '.repeat(5000)]),from=revisionDoc.state.doc.firstChild!.nodeSize+1;
  const revision = assembleContext(revisionDoc,[],[],{...base,edit:{action:'grammar',text:'I were waiting.',before:'',after:'',instruction:''}},budget,{from,to:from+'I were waiting.'.length}).edit!;
  const requests = [
    {manuscript:continuation.manuscript},
    {manuscript:revision.text, edit:{action:'grammar', text:revision.text, before:revision.before, after:revision.after, instruction:'', scope:'selection'}},
    {manuscript:revision.text, edit:{action:'grammar', text:revision.text, before:revision.before, after:revision.after, instruction:''}},
  ];
  for (const input of requests) {
    const pending = call('/api/discover',{model:'fixture',text:'Fran waited.'}); await started;
    const response = await call('/api/continue',{model:'fixture',notes:'',length:'brief',contextTruncated:true,...input});
    assert.equal(response.status,200);
    assert.match(await response.text(), /"type":"text"/);
    assert.equal((await pending).status,502);
    started = new Promise<void>(resolve => { analysisStarted = resolve; });
  }
  assert.equal(received.length,3);
  assert.ok(received[0].manuscript.endsWith('Fran waited at the Dry Well.'));
  assert.equal(received[1].edit.text, 'I were waiting.');
  assert.equal(received[1].edit.scope, 'selection');
  assert.equal(received[2].edit.scope, undefined);
});

test('discovery endpoint validates evidence, keeps analysis separate and yields to writing', async t => {
  let calls = 0, startSlow!: () => void;
  const started = new Promise<void>(resolve => { startSlow = resolve; });
  const provider: Provider = { id:'fixture', capabilities:{ streaming:true, cancellation:true, temperature:false, outputLimit:false }, models:async()=>[],
    async *generate(input) {
      calls++;
      if (input.task === 'discovery') {
        assert.match(instructions(input), /extract a small/); assert.equal(input.notes, undefined);
        if (input.model === 'slow') { startSlow(); await new Promise<void>(resolve => input.signal.addEventListener('abort', () => resolve(), {once:true})); yield { type:'interrupted' }; return; }
        const quote = input.model === 'invented' ? 'Invented text.' : 'Mara arrived.';
        yield { type:'text', text:JSON.stringify({ candidates:[{kind:'character', name:'Mara', text:'Arrives in the scene.', quote, mention:input.model === 'invented' ? 'Invented' : 'Mara'}] }) };
        yield { type:'complete', reason:input.model === 'truncated' ? 'length' : 'stop' };
      } else { assert.doesNotMatch(instructions(input), /extract a small/); yield {type:'text',text:'Story prose.'}; yield {type:'complete',reason:'stop'}; }
    } };
  const middleware = createProviderMiddleware(provider);
  const server = createServer((req,res) => { void middleware(req,res,()=>res.writeHead(404).end()); });
  await new Promise<void>(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => { middleware.dispose(); server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = {Host:'127.0.0.1:5173','X-SRP-Request':'studio','Content-Type':'application/json'};
  const call = (path:string, body:unknown, extra={}) => localRequest(url+path,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)});
  assert.equal((await call('/api/discover',{model:'fixture',text:'Mara arrived.'},{Origin:'https://other.invalid'})).status,403);
  assert.equal((await call('/api/discover',{model:'fixture',text:'x'.repeat(6001)})).status,400); assert.equal(calls,0);
  const valid = await call('/api/discover',{model:'fixture',text:'Mara arrived.'}); assert.equal(valid.status,200); assert.equal((await valid.json() as any).candidates[0].name,'Mara');
  const rejected=await call('/api/discover',{model:'invented',text:'Mara arrived.'});
  assert.equal(rejected.status,200);const skipped=await rejected.json() as any;assert.deepEqual(skipped.candidates,[]);assert.equal(skipped.rejected,1);assert.equal(skipped.issues.length,1);
  assert.equal((await call('/api/discover',{model:'truncated',text:'Mara arrived.'})).status,502);
  const slow = call('/api/discover',{model:'slow',text:'Mara arrived.'}); await started;
  assert.equal((await call('/api/discover',{model:'fixture',text:'Mara arrived.'})).status,409);
  const prose = await call('/api/continue',{model:'fixture',manuscript:'Mara arrived.',length:'brief',notes:'',task:'discovery'});
  assert.match(await prose.text(), /Story prose/); assert.equal((await slow).status,502);
});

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
    for (const input of [null, {}, { model: 'fixture', manuscript: 'x'.repeat(240001), notes: '', length: 'brief' }, { model: 'fixture', manuscript: 'Hello', notes: '', length: 'brief', reasoning: 'unsupported' }]) {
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
    for (const edit of [null, { action: 'delete', text: 'Hello' }, { action: 'custom', text: 'Hello' }, { action: 'grammar', text: 'x'.repeat(120001) }]) {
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
