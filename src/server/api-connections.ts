import { randomUUID } from 'node:crypto';
import { HttpProvider } from '../providers/http.ts';
import { AnthropicProvider } from '../providers/anthropic.ts';
import { ProviderError } from '../providers/types.ts';
import type { Provider } from '../providers/types.ts';

type Profile = { id: string; revision: string; name: string; protocol: 'openai-compatible' | 'anthropic'; baseUrl: string; token: string; manualModel: string; maxOutputTokens: number };
export type ApiData = { active: string; profiles: Profile[] };
export const newApiData = (): ApiData => ({ active: '', profiles: [] });
export interface ApiStore { transaction<R>(action: (data: ApiData) => Promise<R>): Promise<R> }
const invalid = (message: string): never => { throw new ProviderError('invalid_configuration', message); };
const field = (v: unknown, max: number, label: string) => {
  if (typeof v !== 'string' || v.length > max || /[\u0000-\u001f\u007f]/.test(v)) return invalid(`Check ${label}.`);
  return v.trim();
};
const publicData = (data: ApiData) => ({ active: data.active, profiles: data.profiles.map(({ token, ...profile }) => ({ ...profile, hasKey: !!token })) });

export class ApiConnections {
  constructor(privateStore: ApiStore) { this.store = privateStore; }
  private store: ApiStore;
  status() { return this.store.transaction(async data => publicData(data)); }
  save(input: any) {
    return this.store.transaction(async data => {
      if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('Invalid API connection.');
      const id = field(input.id ?? '', 100, 'connection');
      const old = data.profiles.find(p => p.id === id);
      if (id && !old) invalid('This connection no longer exists.');
      if (!old && data.profiles.length >= 50) invalid('You can save up to 50 connections.');
      const name = field(input.name, 80, 'connection name');
      if (!name) invalid('Give this connection a name.');
      if (!['openai-compatible', 'anthropic'].includes(input.protocol)) invalid('Choose a supported API format.');
      const protocol = input.protocol as Profile['protocol'];
      const rawUrl = field(input.baseUrl, 2000, 'API base URL');
      // Reuse the adapter validation: HTTPS, or loopback HTTP; no URL credentials/query.
      try { new HttpProvider({ id: protocol, baseUrl: rawUrl }); }
      catch { invalid('Use an HTTPS base URL (or HTTP on localhost), without credentials, query or fragment.'); }
      const baseUrl = new URL(rawUrl).href.replace(/\/$/, '');
      const key = field(input.apiKey ?? '', 8000, 'API key');
      const sameDestination = old?.baseUrl === baseUrl && old?.protocol === protocol;
      if (old?.token && !sameDestination && !key && !input.clearKey) invalid('Enter the key for the new endpoint, or explicitly clear the saved key.');
      const token = input.clearKey === true ? '' : key || (sameDestination ? old!.token : '');
      const manualModel = field(input.manualModel ?? '', 200, 'model ID');
      const maxOutputTokens = input.maxOutputTokens ?? 4096;
      if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 256 || maxOutputTokens > 32768) invalid('Choose an output token ceiling between 256 and 32,768.');
      if (protocol === 'anthropic' && !token) invalid('Enter an Anthropic API key.');
      const profile: Profile = { id: old?.id ?? randomUUID(), revision: randomUUID(), name, protocol, baseUrl, token, manualModel, maxOutputTokens };
      if (old) data.profiles[data.profiles.indexOf(old)] = profile; else data.profiles.push(profile);
      data.active = profile.id;
      return publicData(data);
    });
  }
  select(id: string) {
    return this.store.transaction(async data => {
      if (!data.profiles.some(p => p.id === id)) invalid('Choose a saved API connection.');
      data.active = id; return publicData(data);
    });
  }
  remove(id: string) {
    return this.store.transaction(async data => {
      data.profiles = data.profiles.filter(p => p.id !== id);
      if (data.active === id) data.active = '';
      return publicData(data);
    });
  }
  provider(id: string, revision: string): Promise<Provider> {
    return this.store.transaction(async data => {
      const stored = data.profiles.find(p => p.id === id);
      if (!stored || stored.revision !== revision) invalid('This API connection changed. Reopen its settings before writing.');
      // Capture endpoint AND key together, so edits cannot redirect an in-flight request.
      const p = { ...stored! };
      const options = { baseUrl: p.baseUrl, token: async () => p.token };
      const provider = p.protocol === 'anthropic' ? new AnthropicProvider({ ...options, maxOutputTokens: p.maxOutputTokens }) : new HttpProvider({ ...options, id: 'openai-compatible' });
      if (p.manualModel) provider.models = async () => [{ id: p.manualModel, name: `${p.manualModel} · entered manually`, ...(p.protocol==='anthropic'?{outputReserveTokens:p.maxOutputTokens}:{}) }];
      return provider;
    });
  }
}
