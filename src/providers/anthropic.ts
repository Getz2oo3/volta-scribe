import { HttpProvider } from './http.ts';
import type { HttpOptions } from './http.ts';
import { instructions, ProviderError, modelContext } from './types.ts';
import type { ContinuationRequest, GenerationEvent, Model } from './types.ts';
import { readSSE } from './sse.ts';

/** Native Messages API. Tool calls and thinking are never inserted into fiction. */
export class AnthropicProvider extends HttpProvider {
  private maxOutputTokens: number;
  constructor(options: Omit<HttpOptions, 'id'> & { maxOutputTokens: number }) {
    super({ ...options, id: 'anthropic' });
    if (!Number.isInteger(options.maxOutputTokens) || options.maxOutputTokens < 256 || options.maxOutputTokens > 32768) throw new ProviderError('invalid_configuration', 'Choose an output token ceiling between 256 and 32,768.');
    this.maxOutputTokens = options.maxOutputTokens;
    this.capabilities.outputLimit = true;
  }
  override async models(signal: AbortSignal): Promise<Model[]> {
    const models: Model[] = []; const seen = new Set<string>(); let after = '';
    for (let page = 0; page < 50; page++) {
      const response = await this.request(`models?limit=100${after ? `&after_id=${encodeURIComponent(after)}` : ''}`, signal);
      const body = await response.json() as any;
      if (!Array.isArray(body.data)) throw new ProviderError('invalid_response', 'The Anthropic model catalog was not recognized.');
      for (const m of body.data) if (m && typeof m.id === 'string' && !seen.has(m.id)) {
        seen.add(m.id); models.push({ id: m.id, name: typeof m.display_name === 'string' ? m.display_name : m.id, ...modelContext(m.max_input_tokens), outputReserveTokens:this.maxOutputTokens });
      }
      if (!body.has_more) return models;
      if (typeof body.last_id !== 'string' || !body.last_id || body.last_id === after) break;
      after = body.last_id;
    }
    throw new ProviderError('invalid_response', 'The model catalog could not finish loading. You can enter a model ID instead.');
  }
  async countTokens(model:string,system:string,manuscript:string,signal:AbortSignal):Promise<number> {
    const response=await this.request('messages/count_tokens',signal,{model,system,messages:[{role:'user',content:manuscript}]});
    const result=await response.json();
    if(!Number.isSafeInteger(result.input_tokens)||result.input_tokens<0)throw new ProviderError('invalid_response','Token counting returned an invalid result.');
    return result.input_tokens;
  }
  override async *generate(input: ContinuationRequest): AsyncGenerator<GenerationEvent> {
    if (!input.model.trim() || !input.manuscript.trim()) throw new ProviderError('invalid_request', 'Choose a model and write some prose first.');
    let finish: 'stop' | 'length' | undefined;
    let hasText = false;
    try {
      const response = await this.request('messages', input.signal, {
        model: input.model, system: instructions(input), messages: [{ role: 'user', content: input.manuscript }],
        max_tokens: this.maxOutputTokens, stream: true,
      });
      if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
        await response.body?.cancel(); throw new ProviderError('invalid_stream', 'Anthropic did not return a text event stream.');
      }
      for await (const raw of readSSE(response.body, input.signal)) {
        if (input.signal.aborted) break;
        let event: any;
        try { event = JSON.parse(raw); } catch { throw new ProviderError('invalid_stream', 'Anthropic sent an unreadable stream event.'); }
        if (event.type === 'error') throw new ProviderError('generation_failed', 'Anthropic could not finish this request. Check access, usage limits and service availability.');
        if (event.type === 'message_start' || event.type === 'ping') yield { type: 'status', phase: 'processing' };
        if (event.type === 'content_block_delta') {
          if (event.delta?.type === 'thinking_delta') yield { type: 'status', phase: 'thinking' };
          if (event.delta?.type === 'text_delta' && typeof event.delta.text === 'string') {
            hasText ||= !!event.delta.text.trim(); yield { type: 'text', text: event.delta.text };
          }
        }
        if (event.type === 'message_delta' && event.delta?.stop_reason) {
          const reason = event.delta.stop_reason;
          if (!['end_turn', 'stop_sequence', 'max_tokens'].includes(reason)) throw new ProviderError('unsupported_finish', 'Anthropic did not finish with ordinary story prose. Partial prose is retained.');
          finish = reason === 'max_tokens' ? 'length' : 'stop';
        }
        if (event.type === 'message_stop') {
          if (!finish || !hasText) throw new ProviderError('incomplete_stream', 'Anthropic ended without a completed prose response.');
          yield { type: 'complete', reason: finish }; return;
        }
      }
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      throw new ProviderError('incomplete_stream', 'The connection ended before completion. Partial prose is retained.');
    } catch (error) {
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      if (error instanceof ProviderError) throw error;
      throw new ProviderError('connection_lost', 'The Anthropic connection was interrupted. Partial prose is retained.');
    }
  }
}
