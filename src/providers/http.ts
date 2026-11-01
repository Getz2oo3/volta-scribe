import { instructions, ProviderError, modelContext } from './types.ts';
import type { ContinuationRequest, GenerationEvent, Model, Provider } from './types.ts';
import { readSSE } from './sse.ts';

export interface HttpOptions {
  id: 'ollama' | 'lm-studio' | 'openai-compatible' | 'chatgpt' | 'anthropic';
  baseUrl: string;
  /** Supplied by the server's credential store; never by manuscript content. */
  token?: () => Promise<string>;
  fetch?: typeof fetch;
}

export class HttpProvider implements Provider {
  readonly id: HttpOptions['id'];
  readonly capabilities: Provider['capabilities'];
  private readonly base: string;
  private readonly options: HttpOptions;

  constructor(options: HttpOptions) {
    const url = new URL(options.baseUrl);
    const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
    if (url.username || url.password || url.search || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))) {
      throw new ProviderError('invalid_configuration', 'Use HTTPS, or HTTP on localhost, with credentials supplied separately.');
    }
    if (options.id === 'chatgpt' && url.href.replace(/\/$/, '') !== 'https://api.openai.com/v1') {
      throw new ProviderError('invalid_configuration', 'ChatGPT plan usage must use the public OpenAI API.');
    }
    this.id = options.id;
    this.options = options;
    this.base = url.href.replace(/\/$/, '');
    this.capabilities = { streaming: true, cancellation: true, temperature: false, outputLimit: false };
  }

  protected async request(path: string, signal: AbortSignal, payload?: unknown): Promise<Response> {
    const token = await this.options.token?.();
    if (this.id === 'chatgpt' && !token) throw new ProviderError('sign_in_required', 'Sign in to ChatGPT and enable plan usage first.');
    signal.throwIfAborted();
    let response: Response;
    try {
      response = await (this.options.fetch ?? fetch)(`${this.base}/${path}`, {
        method: payload === undefined ? 'GET' : 'POST', signal, redirect: 'error',
        headers: { ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(this.id === 'anthropic' ? { 'anthropic-version': '2026-10-21' } : {}) },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new ProviderError('unavailable', 'The selected provider could not be reached. Check its server and connection settings.');
    }
    if (!response.ok) {
      if (this.id === 'chatgpt') {
        let data: any;
        try { data = await response.json(); } catch { /* Non-JSON admission errors have no stable code. */ }
        throw chatgptError(data?.error?.code, response.status);
      }
      await response.body?.cancel();
      const code = response.status === 401 ? 'sign_in_required' : response.status === 403 ? 'access_denied' : response.status === 429 ? 'usage_limit' : response.status === 404 ? 'model_or_endpoint_unavailable' : 'request_failed';
      throw new ProviderError(code, `The selected provider rejected the request (HTTP ${response.status}). No other provider was used.`);
    }
    return response;
  }

  async models(signal: AbortSignal): Promise<Model[]> {
    const response = await this.request('models', signal);
    const body = await response.json() as { data?: { id: string; context_length?:number }[]; models?: { slug: string; display_name?: string; visibility: string; context_window?:number }[] };
    if (this.id === 'chatgpt') {
      if (!Array.isArray(body.models)) throw new ProviderError('invalid_response', 'The account model catalog was not recognized.');
      return body.models.filter(m => m.visibility === 'list' && typeof m.slug === 'string').map(m => ({ id: m.slug, name: m.display_name ?? m.slug, ...modelContext(m.context_window) }));
    }
    if (!Array.isArray(body.data)) throw new ProviderError('invalid_response', 'The provider model catalog was not recognized.');
    return body.data.filter(m => m && typeof m.id === 'string').map(m => ({ id: m.id, name: m.id, ...modelContext(m.context_length) }));
  }

  async *generate(input: ContinuationRequest): AsyncGenerator<GenerationEvent> {
    if (!input.model.trim() || !input.manuscript.trim()) throw new ProviderError('invalid_request', 'Choose a model and write some prose first.');
    const chatgpt = this.id === 'chatgpt';
    const payload = chatgpt
      ? { model: input.model, instructions: instructions(input), input: [{ role: 'user', content: input.manuscript }], stream: true, store: false }
      : { model: input.model, messages: [{ role: 'system', content: instructions(input) }, { role: 'user', content: input.manuscript }], stream: true };
    // Length is a prose instruction. Do not guess model-specific sampling/token parameters.
    let finish: 'stop' | 'length' | undefined;
    try {
      const response = await this.request(chatgpt ? 'responses' : 'chat/completions', input.signal, payload);
      const contentType = response.headers.get('content-type')?.toLowerCase();
      // The live ChatGPT plan route can omit Content-Type while delivering valid SSE.
      // Permit absence on that fixed endpoint only; still require parsed terminal events.
      if (!response.body || (contentType ? !contentType.includes('text/event-stream') : !chatgpt)) {
        await response.body?.cancel();
        throw new ProviderError('invalid_stream', 'The provider did not return a text event stream.');
      }
      for await (const raw of readSSE(response.body, input.signal)) {
        if (input.signal.aborted) break;
        if (raw === '[DONE]') {
          if (!chatgpt && finish) { yield { type: 'complete', reason: finish }; return; }
          throw new ProviderError('incomplete_stream', 'The stream ended without a confirmed completion. Partial prose is retained.');
        }
        let event: any;
        try { event = JSON.parse(raw); } catch { throw new ProviderError('invalid_stream', 'The provider sent an unreadable stream event.'); }
        if (event.error || event.type === 'error' || event.type === 'response.failed') {
          if (chatgpt) throw chatgptError(event.response?.error?.code ?? event.error?.code ?? event.code);
          throw new ProviderError('generation_failed', 'Generation failed. Partial prose is retained; check account access, usage limits and model availability.');
        }
        if (chatgpt) {
          if (event.type === 'response.created' || event.type === 'response.in_progress') yield { type: 'status', phase: 'processing' };
          if (typeof event.type === 'string' && event.type.startsWith('response.reasoning')) yield { type: 'status', phase: 'thinking' };
          // Only the public summary channel; never raw/private reasoning or encrypted content.
          if (!input.signal.aborted && event.type === 'response.reasoning_summary_text.delta' && typeof event.delta === 'string') yield { type: 'thinking', text: event.delta, kind: 'summary' };
          if (event.type === 'response.output_text.delta' && typeof event.delta === 'string') yield { type: 'text', text: event.delta };
          if (event.type === 'response.completed') { yield { type: 'complete', reason: 'stop' }; return; }
          if (event.type === 'response.incomplete') throw new ProviderError('incomplete_stream', 'Generation was incomplete. Partial prose is retained.');
        } else {
          const choice = event.choices?.[0];
          if (typeof choice?.delta?.reasoning_content === 'string' && choice.delta.reasoning_content) yield { type: 'status', phase: 'thinking' };
          if (typeof choice?.delta?.content === 'string') yield { type: 'text', text: choice.delta.content };
          if (choice?.finish_reason) {
            if (!['stop', 'length'].includes(choice.finish_reason)) throw new ProviderError('unsupported_finish', 'The model did not finish with ordinary story prose. Partial output is retained.');
            finish = choice.finish_reason;
          }
        }
      }
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      throw new ProviderError('incomplete_stream', 'The connection ended before completion. Partial prose is retained.');
    } catch (error) {
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      if (error instanceof ProviderError) throw error;
      throw new ProviderError('connection_lost', 'The provider connection was interrupted. Partial prose is retained.');
    }
  }
}

function chatgptError(code?: string, status?: number): ProviderError {
  if (code === 'subscription_sharing_usage_limit_exceeded' || status === 429) return new ProviderError('usage_limit', 'ChatGPT usage limit reached. Open Settings → AI connection → Manage usage to review the app or plan limit. Partial prose is retained.');
  if (code === 'subscription_sharing_user_not_eligible') return new ProviderError('not_eligible', 'ChatGPT plan usage is unavailable for this account or workspace. Choose another connection.');
  if (code === 'subscription_sharing_unsupported_capability' || code === 'subscription_sharing_route_not_supported') return new ProviderError('unsupported_request', 'ChatGPT does not support this model or request through plan usage. Choose another model or connection.');
  if (status === 401 || code === 'subscription_sharing_invalid_user') return new ProviderError('sign_in_required', 'ChatGPT did not accept this account connection. Check plan permission or sign in again in Settings → AI connection.');
  if (status === 403) return new ProviderError('access_denied', 'ChatGPT denied this request because of account permission or policy. Check this connection in ChatGPT settings.');
  if (status === 503 || code === 'subscription_sharing_usage_unavailable' || code === 'subscription_sharing_user_unavailable') return new ProviderError('unavailable', 'ChatGPT plan usage is temporarily unavailable. Your connection is saved; try again later.');
  return new ProviderError('generation_failed', `ChatGPT could not complete the request${status ? ` (HTTP ${status})` : ''}. Partial prose is retained. No other provider was used.`);
}
