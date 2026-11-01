import { HttpProvider } from '../src/providers/http.ts';
import { LmStudioProvider } from '../src/providers/lm-studio.ts';
import { OllamaProvider } from '../src/providers/ollama.ts';
import { ProviderError } from '../src/providers/types.ts';

// No files, account tokens or personal manuscripts are discovered automatically.
const id = process.env.SRP_PROVIDER ?? 'lm-studio';
if (!['ollama', 'lm-studio', 'openai-compatible', 'chatgpt'].includes(id)) throw new Error('Unknown SRP_PROVIDER');
const options = {
  id: id as 'ollama' | 'lm-studio' | 'openai-compatible' | 'chatgpt',
  baseUrl: process.env.SRP_BASE_URL ?? (id === 'ollama' ? 'http://127.0.0.1:11434' : id === 'lm-studio' ? 'http://127.0.0.1:1234/v1' : 'https://api.openai.com/v1'),
  token: async () => process.env.SRP_ACCESS_TOKEN ?? '',
};
const provider = id === 'ollama' ? new OllamaProvider(options) : id === 'lm-studio' ? new LmStudioProvider(options) : new HttpProvider(options);
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 60_000);
process.once('SIGINT', () => controller.abort());
try {
  const models = await provider.models(controller.signal);
  console.log(JSON.stringify({ provider: id, models: models.map(m => m.id) }));
  if (process.argv.includes('--generate')) {
    const model = process.env.SRP_MODEL;
    if (!model || !models.some(m => m.id === model)) throw new ProviderError('model_required', 'Set SRP_MODEL to an available text model; the probe will not choose or load a model silently.');
    let text = ''; let chunks = 0; let terminal = '';
    const started = performance.now();
    for await (const event of provider.generate({
      model, manuscript: 'The rain stopped just as Elara reached the inn. Behind the counter, an old woman looked up from a letter.',
      length: 'brief', signal: controller.signal,
    })) {
      if (event.type === 'text') {
        text += event.text; chunks++;
        if (process.argv.includes('--stop') && text.length >= 24) controller.abort();
      } else terminal = event.type;
    }
    console.log(JSON.stringify({ terminal, chunks, characters: text.length, elapsedMs: Math.round(performance.now() - started), text }, null, 2));
    if (terminal !== (process.argv.includes('--stop') ? 'interrupted' : 'complete')) process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof ProviderError ? `${error.code}: ${error.message}` : 'Probe could not complete. Check connection and credentials.');
  process.exitCode = 1;
} finally { clearTimeout(timeout); }
