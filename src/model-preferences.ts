// Only connection choices live here. Tokens and story text never enter browser storage.
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;
export class ModelPreferences {
  private storage?: Storage;
  private data: { provider?: string; models: Record<string, string> } = { models: {} };
  constructor(storage?: Storage) {
    this.storage = storage;
    try {
      const saved = JSON.parse(storage?.getItem('srp.connection-choices.v1') ?? '{}');
      if (['ollama','lm-studio', 'chatgpt', 'openai-compatible', 'api'].includes(saved.provider)) this.data.provider = saved.provider;
      if (saved.models && typeof saved.models === 'object' && !Array.isArray(saved.models)) {
        for (const [key, value] of Object.entries(saved.models)) if (typeof value === 'string' && value.length <= 200) this.data.models[key] = value;
      }
    } catch { /* Disabled storage or corrupt preferences must not prevent writing. */ }
  }
  get provider() { return this.data.provider; }
  setProvider(provider: string) { this.data.provider = provider; this.save(); }
  model(provider: string, profile = '') { return this.data.models[JSON.stringify([provider, profile])] ?? ''; }
  setModel(provider: string, profile: string, model: string) {
    this.data.models[JSON.stringify([provider, profile])] = model; this.save();
  }
  private save() { try { this.storage?.setItem('srp.connection-choices.v1', JSON.stringify(this.data)); } catch { /* Session choices remain usable. */ } }
}
