import { HttpProvider } from './http.ts';
import type { HttpOptions } from './http.ts';
import { instructions, modelContext, ProviderError, reasoningOptions } from './types.ts';
import type { ContinuationRequest, GenerationEvent, Model } from './types.ts';

/** Ollama streams newline-delimited JSON, not OpenAI-compatible SSE. */
export async function* readOllamaStream(body: ReadableStream<Uint8Array>, signal: AbortSignal): AsyncGenerator<any> {
  const reader = body.getReader(), decoder = new TextDecoder();
  let buffer = '';
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  const parse = (line: string) => {
    try { const value = JSON.parse(line); if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(); return value; }
    catch { throw new ProviderError('invalid_stream', 'Ollama sent an unreadable stream event.'); }
  };
  try {
    while (!signal.aborted) {
      const chunk = await reader.read();
      if (signal.aborted) return;
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      let end: number;
      while ((end = buffer.indexOf('\n')) !== -1) {
        if (end > 1_048_576) throw new ProviderError('invalid_stream', 'Ollama sent an oversized stream event.');
        const line = buffer.slice(0, end).trim(); buffer = buffer.slice(end + 1);
        if (line) yield parse(line);
      }
      if (buffer.length > 1_048_576) throw new ProviderError('invalid_stream', 'Ollama sent an oversized stream event.');
      if (chunk.done) { if (buffer.trim()) yield parse(buffer); return; }
    }
  } finally { signal.removeEventListener('abort', cancel); await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

function thinking(info: any): Model['reasoningOptions'] {
  const values = info.thinking?.values;
  // Older servers without explicit metadata use the model default. Never guess
  // that every thinking model supports disabling it or named effort levels.
  if (!Array.isArray(values) || (values.length === 1 && values[0] === false)) return undefined;
  const supported = reasoningOptions.filter(v => values.includes(v === 'off' ? false : v === 'on' ? true : v));
  return supported.length ? supported : undefined;
}
function localTextModel(info: any): boolean {
  return !info.remote_host && !info.remote_model && Array.isArray(info.capabilities) && info.capabilities.includes('completion');
}

export class OllamaProvider extends HttpProvider {
  constructor(options: Omit<HttpOptions, 'id'>) {
    const url = new URL(options.baseUrl);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new ProviderError('invalid_configuration', 'The Ollama connection must use a local server.');
    url.pathname = `${url.pathname.replace(/\/(?:api|v1)\/?$/, '').replace(/\/$/, '')}/api`;
    super({ ...options, id: 'ollama', baseUrl: url.href });
  }
  override readonly capabilities = { streaming: true as const, cancellation: true as const, temperature: false, outputLimit: true };

  protected override async request(path: string, signal: AbortSignal, payload?: unknown): Promise<Response> {
    try { return await super.request(path, signal, payload); }
    catch (error) {
      if (error instanceof ProviderError && error.code === 'unavailable') throw new ProviderError('unavailable', 'Ollama could not be reached. Start the Ollama app or run ollama serve, then find available models again.');
      throw error;
    }
  }
  private async info(model: string, signal: AbortSignal): Promise<any> {
    return (await this.request('show', signal, { model })).json();
  }
  override async models(signal: AbortSignal): Promise<Model[]> {
    const catalog = await (await this.request('tags', signal)).json();
    if (!Array.isArray(catalog.models)) throw new ProviderError('invalid_response', 'Ollama’s model catalog was not recognized. Update Ollama and try again.');
    let running: any[] = [];
    try { const ps = await (await this.request('ps', signal)).json(); running = Array.isArray(ps.models) ? ps.models : []; }
    catch { signal.throwIfAborted(); /* Unloaded/older servers use the explicit 8k request default. */ }
    const models: Model[] = [];
    for (const entry of catalog.models) {
      const id = entry?.model ?? entry?.name;
      if (typeof id !== 'string' || !id.trim() || id.length > 200 || entry.remote_host || entry.remote_model) continue;
      const info = await this.info(id, signal);
      if (!localTextModel(info)) continue;
      const loaded = running.find(m => m.model === id || m.name === id);
      const configured = typeof info.parameters === 'string' ? Number(info.parameters.match(/^\s*num_ctx\s+(\d+)\s*$/m)?.[1]) : undefined;
      const contextTokens = modelContext(loaded?.context_length).contextTokens ?? modelContext(configured).contextTokens ?? 8192;
      models.push({ id, name: id, contextTokens, ...(thinking(info) ? { reasoningOptions: thinking(info) } : {}) });
    }
    return models;
  }
  override async *generate(input: ContinuationRequest): AsyncGenerator<GenerationEvent> {
    if (!input.model.trim() || !input.manuscript.trim()) throw new ProviderError('invalid_request', 'Choose a model and write some prose first.');
    let hasProse = false;
    try {
      const info = await this.info(input.model, input.signal);
      if (!localTextModel(info)) throw new ProviderError('model_unavailable', 'Choose an installed local text model in Ollama. Cloud and embedding models are not used by this local connection.');
      const allowed = thinking(info);
      const choice = input.reasoning ?? (input.task === 'discovery' ? 'default' : allowed?.includes('off') ? 'off' : 'default');
      if (choice !== 'default' && !allowed?.includes(choice)) throw new ProviderError('unsupported_reasoning', 'This Ollama model does not advertise that thinking setting. Find available models again or use Model default.');
      const capacity = input.contextTokens ?? 8192, reserve = input.outputTokens ?? 1024;
      if (!modelContext(capacity).contextTokens || !Number.isInteger(reserve) || reserve < 1 || reserve >= capacity) throw new ProviderError('invalid_configuration', 'Check this model’s capacity and output reserve in Writing Context.');
      const architecture = info.model_info?.['general.architecture'];
      const maximum = info.model_info?.[`${architecture}.context_length`];
      if (Number.isInteger(maximum) && maximum > 0 && capacity > maximum) throw new ProviderError('invalid_configuration', 'The saved Writing Context capacity exceeds this Ollama model’s advertised limit. Lower it before continuing.');
      yield { type: 'status', phase: 'processing' };
      const response = await this.request('chat', input.signal, {
        model: input.model, stream: true,
        messages: [{ role: 'system', content: instructions(input) }, { role: 'user', content: input.manuscript }],
        options: { num_ctx: capacity, num_predict: reserve },
        ...(input.task === 'discovery' ? { format: 'json' } : {}),
        ...(choice === 'default' ? {} : { think: choice === 'off' ? false : choice === 'on' ? true : choice }),
      });
      if (!response.body) throw new ProviderError('invalid_stream', 'Ollama did not return a response stream.');
      for await (const event of readOllamaStream(response.body, input.signal)) {
        if (input.signal.aborted) break;
        if (event.error) throw new ProviderError('generation_failed', 'Ollama could not finish the request. Check its model and available memory. Partial prose is retained.');
        if (event.message?.tool_calls?.length) throw new ProviderError('unsupported_output', 'Ollama requested a tool instead of prose. No tools are enabled.');
        if (typeof event.message?.thinking === 'string' && event.message.thinking) {
          yield { type: 'status', phase: 'thinking' };
          yield { type: 'thinking', text: event.message.thinking, kind: 'model-output' };
        }
        if (typeof event.message?.content === 'string' && event.message.content) {
          hasProse ||= !!event.message.content.trim();
          yield { type: 'text', text: event.message.content };
        }
        if (event.done === true) {
          if (!hasProse) throw new ProviderError('empty_output', 'Ollama finished without story text. Try another thinking setting or increase the output reserve.');
          if (event.done_reason !== undefined && !['stop', 'length'].includes(event.done_reason)) throw new ProviderError('unsupported_finish', 'Ollama ended without confirming ordinary prose completion. Partial prose is retained.');
          yield { type: 'complete', reason: event.done_reason === 'length' || event.eval_count >= reserve ? 'length' : 'stop' }; return;
        }
      }
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      throw new ProviderError('incomplete_stream', 'Ollama disconnected before completing the contribution. Partial prose is retained.');
    } catch (error) {
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      if (error instanceof ProviderError) throw error;
      throw new ProviderError('connection_lost', 'The Ollama connection was interrupted. Partial prose is retained.');
    }
  }
}
