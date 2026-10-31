import { HttpProvider } from './http.ts';
import type { HttpOptions } from './http.ts';
import { instructions, ProviderError, reasoningOptions, modelContext } from './types.ts';
import type { ContinuationRequest, GenerationEvent, Model, ReasoningOption } from './types.ts';
import { readSSE } from './sse.ts';

/** LM Studio's native API exposes per-model reasoning controls and progress events. */
export class LmStudioProvider extends HttpProvider {
  private tokenOptions:Omit<HttpOptions,'id'>;
  constructor(options: Omit<HttpOptions, 'id'>) {
    const url = new URL(options.baseUrl);
    // Accept the existing /v1 configuration, a server root, or the native API base.
    const path = url.pathname.replace(/\/$/, '');
    url.pathname = path.endsWith('/api/v1') ? path : `${path.replace(/\/v1$/, '')}/api/v1`;
    super({ ...options, id: 'lm-studio', baseUrl: url.href });
    this.tokenOptions=options;
  }
  async countTokens(model:string,system:string,manuscript:string,signal:AbortSignal):Promise<number> {
    const { LMStudioClient, Chat } = await import('@lmstudio/sdk');
    const url=new URL(this.tokenOptions.baseUrl);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.pathname=url.pathname.replace(/\/(?:api\/v1|v1)\/?$/,'');
    const token=await this.tokenOptions.token?.();signal.throwIfAborted();
    await using client=new LMStudioClient({baseUrl:url.href.replace(/\/$/,''),apiToken:token||undefined,logger:{debug(){},info(){},warn(){},error(){}}});
    // A dynamic handle only addresses an already loaded model. Counting must not load
    // another model or silently change the user's selected instance/configuration.
    const handle=client.llm.createDynamicHandle(model);
    const count=async()=>handle.countTokens(await handle.applyPromptTemplate(Chat.from([{role:'system',content:system},{role:'user',content:manuscript}])));
    let abort:()=>void=()=>{};
    try {return await Promise.race([count(),new Promise<never>((_,reject)=>{abort=()=>reject(signal.reason);signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();})]);}
    finally {signal.removeEventListener('abort',abort);}
  }

  override async models(signal: AbortSignal): Promise<Model[]> {
    const response = await this.request('models', signal);
    const body = await response.json();
    if (!Array.isArray(body.models)) throw new ProviderError('invalid_response', 'LM Studio’s model catalog was not recognized. Update LM Studio to a version with the native v1 API.');
    return body.models.filter((m: any) => m.type === 'llm' && typeof m.key === 'string').map((m: any) => {
      const allowed = m.capabilities?.reasoning?.allowed_options;
      const options = Array.isArray(allowed) ? reasoningOptions.filter(option => allowed.includes(option)) : [];
      const loaded = (m.loaded_instances ?? []).map((i:any)=>i.config?.context_length).filter((n:any)=>Number.isInteger(n)&&n>=4096);
      return { id: m.key, name: typeof m.display_name === 'string' ? m.display_name : m.key, ...(options.length ? { reasoningOptions: options } : {}), ...modelContext(loaded.length?Math.min(...loaded):undefined) };
    });
  }

  override async *generate(input: ContinuationRequest): AsyncGenerator<GenerationEvent> {
    if (!input.model.trim() || !input.manuscript.trim()) throw new ProviderError('invalid_request', 'Choose a model and write some prose first.');
    let hasProse = false;
    try {
      // Recheck capabilities: the model/server may have changed since discovery.
      const model = (await this.models(input.signal)).find(model => model.id === input.model);
      if (!model) throw new ProviderError('model_unavailable', 'The selected model is no longer available. Find available models again.');
      // Extraction needs evidence/chronology work; don't force its reasoning off as we do for prose latency.
      const choice = input.reasoning ?? (input.task==='discovery' ? 'default' : model.reasoningOptions?.includes('off') ? 'off' : 'default');
      if (choice !== 'default' && !model.reasoningOptions?.includes(choice as ReasoningOption)) {
        throw new ProviderError('unsupported_reasoning', 'This model does not support that thinking setting. Find available models again.');
      }
      const response = await this.request('chat', input.signal, {
        model: input.model, input: input.manuscript, system_prompt: instructions(input),
        stream: true, store: false, ...(input.outputTokens?{max_output_tokens:input.outputTokens}:{}), ...(choice === 'default' ? {} : { reasoning: choice }),
      });
      if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
        await response.body?.cancel();
        throw new ProviderError('invalid_stream', 'LM Studio did not return a text event stream.');
      }
      for await (const raw of readSSE(response.body, input.signal)) {
        if (input.signal.aborted) break;
        let event: any;
        try { event = JSON.parse(raw); } catch { throw new ProviderError('invalid_stream', 'LM Studio sent an unreadable stream event.'); }
        if (event.type === 'error' || event.error) throw new ProviderError('generation_failed', 'LM Studio could not finish this contribution. Check the model and thinking setting. Partial prose is retained.');
        if (typeof event.type !== 'string') throw new ProviderError('invalid_stream', 'LM Studio sent an unrecognized stream event.');
        if (event.type.startsWith('model_load.')) yield { type: 'status', phase: 'loading' };
        if (event.type.startsWith('prompt_processing.')) yield { type: 'status', phase: 'processing' };
        // Public model output is separate from prose and displayed only in the details viewer.
        if (event.type.startsWith('reasoning.')) yield { type: 'status', phase: 'thinking' };
        if (!input.signal.aborted && event.type === 'reasoning.delta' && typeof event.content === 'string') yield { type: 'thinking', text: event.content, kind: 'model-output' };
        if (event.type === 'message.start') yield { type: 'status', phase: 'writing' };
        if (event.type === 'message.delta' && typeof event.content === 'string') {
          hasProse ||= !!event.content.trim();
          yield { type: 'text', text: event.content };
        }
        if (event.type.startsWith('tool_call.')) throw new ProviderError('unsupported_output', 'The model requested a tool instead of story prose. No tools are enabled.');
        if (event.type === 'chat.end') {
          if (!event.result || !Array.isArray(event.result.output)) throw new ProviderError('invalid_stream', 'LM Studio did not confirm the completed response.');
          if (event.result.output.some((part: any) => part.type === 'tool_call')) throw new ProviderError('unsupported_output', 'The model requested a tool instead of story prose. No tools are enabled.');
          if (!hasProse) throw new ProviderError('empty_output', 'The model finished without story text. Try turning thinking off, or choose another model.');
          // chat.end repeats the full response; never append it a second time.
          yield { type: 'complete', reason: input.outputTokens && event.result.stats?.total_output_tokens>=input.outputTokens ? 'length' : 'stop' }; return;
        }
      }
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      throw new ProviderError('incomplete_stream', 'LM Studio disconnected before completing the contribution. Partial prose is retained.');
    } catch (error) {
      if (input.signal.aborted) { yield { type: 'interrupted' }; return; }
      if (error instanceof ProviderError) throw error;
      throw new ProviderError('connection_lost', 'The LM Studio connection was interrupted. Partial prose is retained.');
    }
  }
}
