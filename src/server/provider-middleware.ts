import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpProvider } from '../providers/http.ts';
import { LmStudioProvider } from '../providers/lm-studio.ts';
import { OllamaProvider } from '../providers/ollama.ts';
import { streamWatchdog } from '../providers/watchdog.ts';
import { readCollaboration } from '../providers/collaboration.ts';
import { readWriting, boundedText } from '../providers/writing.ts';
import { readEdit } from '../providers/editing.ts';
import { ProviderError, reasoningOptions } from '../providers/types.ts';
import type { ContributionLength, Provider } from '../providers/types.ts';
import { resolve } from 'node:path';
import { ChatGPTAuth, newAccountData } from './chatgpt-auth.ts';
import { CredentialStore } from './credential-store.ts';
import type { AccountData } from './chatgpt-auth.ts';
import { ApiConnections, newApiData } from './api-connections.ts';
import { allowedRequest, developmentAccess } from './access.ts';
import type { LocalAccess } from './access.ts';
import { parseAnalysis } from '../discovery.ts';
import { inferenceResource } from '../providers/resource.ts';

function configuredProvider(): Provider {
  const id = process.env.SRP_PROVIDER ?? 'lm-studio';
  if (!['ollama', 'lm-studio', 'openai-compatible', 'chatgpt'].includes(id)) throw new Error('Unknown SRP_PROVIDER');
  const options = {
    id: id as 'ollama' | 'lm-studio' | 'openai-compatible' | 'chatgpt',
    baseUrl: process.env.SRP_BASE_URL ?? (id === 'ollama' ? 'http://127.0.0.1:11434' : id === 'lm-studio' ? 'http://127.0.0.1:1234/v1' : 'https://api.openai.com/v1'),
    token: async () => process.env.SRP_ACCESS_TOKEN ?? '',
  };
  return id === 'ollama' ? new OllamaProvider(options) : id === 'lm-studio' ? new LmStudioProvider(options) : new HttpProvider(options);
}

export function createProviderMiddleware(fixedProvider?: Provider, auth = new ChatGPTAuth(new CredentialStore<AccountData>(resolve('.local/chatgpt'), newAccountData)), apis = new ApiConnections(new CredentialStore(resolve('.local/api-connections'), newApiData)), access: LocalAccess = developmentAccess) {
  const defaultProvider = fixedProvider ?? configuredProvider();
  const localProvider = fixedProvider ?? new LmStudioProvider({ baseUrl: process.env.SRP_LM_STUDIO_URL ?? (defaultProvider.id === 'lm-studio' ? process.env.SRP_BASE_URL : undefined) ?? 'http://127.0.0.1:1234/v1' });
  const ollamaProvider = new OllamaProvider({ baseUrl: process.env.SRP_OLLAMA_URL ?? (defaultProvider.id === 'ollama' ? process.env.SRP_BASE_URL : undefined) ?? 'http://127.0.0.1:11434' });
  let busy = false;
  let analysis: {controller:AbortController;resource:string} | undefined;
  let active: { controller: AbortController; profile: string;resource:string } | undefined;
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split('?')[0];
    if (!path?.startsWith('/api/')) { next(); return; }
    res.setHeader('Cache-Control', 'no-store');
    // No CORS; custom header plus host/origin checks keeps unrelated sites off this local bridge.
    if (!allowedRequest(req, access)) {
      res.writeHead(403).end(); return;
    }
    const controller = new AbortController();
    const resource=inferenceResource(req.headers);
    let timeoutMessage = '';
    const watchdog = streamWatchdog(reason => {
      timeoutMessage = reason === 'idle' ? 'No model activity arrived for two minutes. Partial prose is retained.' : 'The ten-minute generation limit was reached. Partial prose is retained.';
      controller.abort();
    });
    res.on('close', () => controller.abort());
    let ownsGeneration = false;
    const json = (status: number, value: unknown) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)); };
    try {
      if (path.startsWith('/api/connections')) {
        if (path === '/api/connections' && req.method === 'GET') { json(200, await apis.status()); return; }
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) { json(405, { error: 'Expected a JSON POST.' }); return; }
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > 16000) { json(413, { error: 'Connection settings are too large.' }); return; } chunks.push(Buffer.from(chunk)); }
        let input;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json(400, { error: 'Invalid connection settings.' }); return; }
        if (!input || typeof input !== 'object' || Array.isArray(input)) { json(400, { error: 'Invalid connection settings.' }); return; }
        if (path === '/api/connections/save') { json(200, await apis.save(input)); return; }
        if (typeof input.id !== 'string' || input.id.length > 100) { json(400, { error: 'Choose a saved API connection.' }); return; }
        if (path === '/api/connections/select') { json(200, await apis.select(input.id)); return; }
        if (path === '/api/connections/remove') { json(200, await apis.remove(input.id)); return; }
        json(404, { error: 'Unknown connection operation.' }); return;
      }
      if (path.startsWith('/api/auth/')) {
        if (path === '/api/auth/status' && req.method === 'GET') { json(200, { ...await auth.status(), defaultProvider: defaultProvider.id }); return; }
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) { json(405, { error: 'Expected a JSON POST.' }); return; }
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > 4096) { json(413, { error: 'Request too large.' }); return; } chunks.push(Buffer.from(chunk)); }
        let input;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json(400, { error: 'Invalid request.' }); return; }
        if (!input || typeof input !== 'object' || Array.isArray(input) || (input.profile !== undefined && (typeof input.profile !== 'string' || input.profile.length > 100))) { json(400, { error: 'Invalid account selection.' }); return; }
        if (path === '/api/auth/login') { json(200, await auth.begin(input.profile || undefined, input.reconsent === true)); return; }
        if (path === '/api/auth/cancel') auth.cancel();
        else if (path === '/api/auth/select') await auth.select(input.profile);
        else if (path === '/api/auth/acknowledge') await auth.acknowledge(input.profile);
        else if (path === '/api/auth/logout') { if (active && active.profile === input.profile) active.controller.abort(); if(analysis?.resource===`chatgpt:${input.profile}`)analysis.controller.abort();await auth.signOut(input.profile); }
        else { json(404, { error: 'Unknown account operation.' }); return; }
        json(200, await auth.status()); return;
      }
      const selected = req.headers['x-srp-provider'] ?? defaultProvider.id;
      const profile = req.headers['x-srp-profile'];
      let provider: Provider;
      if (fixedProvider) provider = fixedProvider;
      else if (selected === 'lm-studio') provider = localProvider;
      else if (selected === 'ollama') provider = ollamaProvider;
      else if (selected === 'chatgpt') {
        if (typeof profile !== 'string' || !profile) { json(401, { error: 'Choose a ChatGPT account in AI connection settings.' }); return; }
        provider = new HttpProvider({ id: 'chatgpt', baseUrl: 'https://api.openai.com/v1', token: () => auth.accessToken(profile) });
      } else if (selected === 'api') {
        const id = req.headers['x-srp-api-id']; const revision = req.headers['x-srp-api-revision'];
        if (typeof id !== 'string' || typeof revision !== 'string' || id.length > 100 || revision.length > 100) { json(400, { error: 'Choose and save an API connection in Settings.' }); return; }
        provider = await apis.provider(id, revision);
      } else if (selected === 'openai-compatible' && defaultProvider.id === 'openai-compatible') provider = defaultProvider;
      else { json(400, { error: 'Choose a supported connection.' }); return; }
      const id = provider.id;
      if (path === '/api/models' && req.method === 'GET') {
        json(200, { provider: id, models: await provider.models(controller.signal) });
      } else if (path === '/api/count-tokens' && req.method === 'POST') {
        if(!provider.countTokens){json(200,{supported:false});return;}
        if(!req.headers['content-type']?.startsWith('application/json')){json(415,{error:'Expected JSON.'});return;}
        const chunks:Buffer[]=[];let bytes=0;
        for await(const chunk of req){bytes+=chunk.length;if(bytes>2_000_000){json(413,{error:'Token-count request is too large.'});return;}chunks.push(Buffer.from(chunk));}
        let input:any;try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{json(400,{error:'Invalid token-count request.'});return;}
        if(typeof input?.model!=='string'||!input.model.trim()||input.model.length>200||typeof input.system!=='string'||input.system.length>400000||typeof input.manuscript!=='string'||input.manuscript.length>240000){json(400,{error:'Invalid token-count input.'});return;}
        try {const tokens=await provider.countTokens(input.model,input.system,input.manuscript,AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]));
          if(!Number.isSafeInteger(tokens)||tokens<1)throw new Error('Invalid count');json(200,{supported:true,tokens});
        }catch{if(!res.destroyed)json(200,{supported:false,reason:'Token counting unavailable; conservative budgeting remains available.'});}
      } else if (path === '/api/discover' && req.method === 'POST') {
        if (active?.resource===resource || analysis) { json(409, { error: 'Writing or discovery is already running on this connection.' }); return; }
        if (!req.headers['content-type']?.startsWith('application/json')) { json(415, { error: 'Expected JSON.' }); return; }
        const chunks: Buffer[] = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; if (size > 40000) { json(413, { error: 'Discovery excerpt is too large.' }); return; } chunks.push(Buffer.from(chunk)); }
        let input: any;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json(400, { error: 'Invalid discovery request.' }); return; }
        if (!input || typeof input.model !== 'string' || !input.model.trim() || input.model.length > 200 || typeof input.text !== 'string' || !input.text.trim() || input.text.length > 6000) { json(400, { error: 'Choose an analysis model and an excerpt of up to 6,000 characters.' }); return; }
        if (active?.resource===resource || analysis) { json(409, { error: 'Writing or discovery is already running on this connection.' }); return; }
        if(input.contextTokens!==undefined&&(!Number.isInteger(input.contextTokens)||input.contextTokens<4096||input.contextTokens>2000000)){json(400,{error:'Invalid model context capacity.'});return;}
        if(input.outputTokens!==undefined&&(!Number.isInteger(input.outputTokens)||input.outputTokens<1024||input.outputTokens>131072)){json(400,{error:'Invalid analysis output reserve.'});return;}
        analysis = {controller,resource};
        let output = '', completed = false;
        try {
          for await (const event of provider.generate({ task: 'discovery', model: input.model, manuscript: input.text, outputTokens:input.outputTokens, contextTokens:input.contextTokens, length: 'detailed', signal: controller.signal })) {
            watchdog.touch(); controller.signal.throwIfAborted();
            if (event.type === 'text') { output += event.text; if (output.length > 100000) { controller.abort(); throw new ProviderError('oversized_discovery','Discovery response exceeded the size limit.'); } }
            if (event.type === 'complete') completed = event.reason === 'stop';
          }
          controller.signal.throwIfAborted();
          if (!completed) throw new ProviderError('incomplete_discovery', 'Discovery ended early. No records were added.');
          let analysis;
          try { analysis = parseAnalysis(output,input.text); } catch (error) { throw new ProviderError('invalid_discovery', (error as Error).message); }
          json(200, analysis);
        } catch(error) {
          if(error instanceof ProviderError && ['invalid_discovery','incomplete_discovery','oversized_discovery','empty_output'].includes(error.code)) {
            json(502,{error:error.message,code:error.code,preview:output.slice(0,900)+(output.length>900?'\n…\n'+output.slice(-250):'')});
          } else throw error;
        } finally { if (analysis?.controller === controller) analysis = undefined; }
      } else if (path === '/api/continue' && req.method === 'POST') {
        if (busy) { json(409, { error: 'A contribution is already running.' }); return; }
        if (!req.headers['content-type']?.startsWith('application/json')) { json(415, { error: 'Expected JSON.' }); return; }
        const chunks: Buffer[] = []; let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 2_000_000) { json(413, { error: 'The writing request is too large. Reduce the selected passage or attached directions.' }); return; }
          chunks.push(Buffer.from(chunk));
        }
        let input: any;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json(400, { error: 'Invalid request.' }); return; }
        if (!input || typeof input !== 'object') { json(400, { error: 'Invalid request.' }); return; }
        if(input.contextTokens!==undefined&&(!Number.isInteger(input.contextTokens)||input.contextTokens<4096||input.contextTokens>2000000)){json(400,{error:'Invalid model context capacity.'});return;}
        if(input.outputTokens!==undefined&&(!Number.isInteger(input.outputTokens)||input.outputTokens<1024||input.outputTokens>131072)){json(400,{error:'Invalid output reserve.'});return;}
        if (input.contextTruncated !== undefined && typeof input.contextTruncated !== 'boolean') { json(400, { error: 'Invalid context indicator.' }); return; }
        try { input.memoryContext = boundedText(input.memoryContext,120000,'Story context'); } catch { json(400,{error:'Invalid story context.'}); return; }
        let collaboration, writing, direction, edit, passageInstructions;
        try { collaboration = readCollaboration(input.collaboration); writing = readWriting(input.writing); direction = boundedText(input.direction, 1000, 'Next-contribution direction'); edit = readEdit(input.edit); passageInstructions = boundedText(input.passageInstructions, 8000, 'Passage instructions'); }
        catch (error) { json(400, { error: error instanceof Error ? error.message : 'Invalid collaboration settings.' }); return; }
        if (input.reasoning !== undefined && input.reasoning !== 'default' && !reasoningOptions.includes(input.reasoning)) {
          json(400, { error: 'Invalid thinking setting.' }); return;
        }
        if (typeof input.model !== 'string' || !input.model.trim() || input.model.length > 200 || typeof input.manuscript !== 'string' || !input.manuscript.trim() || input.manuscript.length > 240000 || typeof input.notes !== 'string' || input.notes.length > 4000 || !['brief', 'balanced', 'detailed'].includes(input.length)) {
          json(400, { error: 'Select a model and supply a bounded writing excerpt, with up to 4,000 note characters. The full manuscript can be longer.' }); return;
        }
        // Another request may have completed its body while this one was being read.
        if (busy) { json(409, { error: 'A contribution is already running.' }); return; }
        busy = true; ownsGeneration = true;
        if(analysis?.resource===resource)analysis.controller.abort();
        active = { controller, resource, profile: typeof profile === 'string' ? profile : '' };
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no', 'X-SRP-Provider-Id': provider.id });
        res.flushHeaders();
        let thinkingLeft = 16000;
        for await (const event of provider.generate({ ...input, task: undefined, collaboration, writing, direction, edit, passageInstructions, length: input.length as ContributionLength, signal: controller.signal })) {
          if (timeoutMessage) throw new ProviderError('timeout', timeoutMessage);
          watchdog.touch();
          if (event.type === 'thinking') {
            const text = event.text.slice(0, thinkingLeft); thinkingLeft -= text.length;
            if (text && !res.destroyed) res.write(`data: ${JSON.stringify({ ...event, text })}\n\n`);
          } else if (!res.destroyed) res.write(`data: ${JSON.stringify(event)}\n\n`);
        }
        if (timeoutMessage) throw new ProviderError('timeout', timeoutMessage);
        res.end();
      } else json(404, { error: 'Unknown operation.' });
    } catch (error) {
      const message = timeoutMessage || (error instanceof ProviderError ? error.message : controller.signal.aborted ? 'The request stopped. Partial prose is retained.' : 'The connection could not complete the request.');
      if (!res.destroyed) {
        if (res.headersSent) res.end(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
        else json(error instanceof ProviderError && error.code === 'invalid_configuration' ? 400 : 502, { error: message, code: timeoutMessage ? 'timeout' : error instanceof ProviderError ? error.code : 'connection_error' });
      }
    } finally {
      watchdog.dispose();
      if (ownsGeneration) { busy = false; active = undefined; }
    }
  };
  middleware.dispose = () => { active?.controller.abort(); analysis?.controller.abort(); auth.dispose(); };
  return middleware;
}
