import { setupApiConnections } from './api-connections.ts';
type Profile = { id: string; label: string; email: string; connected: boolean; sharing: boolean; welcomed: boolean };
type Status = { active: string; pending: boolean; message: string; profiles: Profile[]; defaultProvider?: string };
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function setupConnection(changed: (ready: boolean) => void, openSettings: () => void, preferences: ModelPreferences) {
  let status: Status = { active: '', pending: false, message: '', profiles: [] };
  let selected = '';
  let initialized = false;
  let poll: ReturnType<typeof setTimeout> | undefined;
  let mutation = false;
  let actionError = '';
  let statusVersion = 0;
  const provider = get<HTMLSelectElement>('provider');
  const accounts = get<HTMLSelectElement>('chatgpt-account');
  const apis = setupApiConnections(() => { if (provider.value === 'api') changed(ready()); });

  function current() { return status.profiles.find(p => p.id === selected); }
  function ready() { return initialized && !mutation && (provider.value === 'api' ? apis.ready() : provider.value !== 'chatgpt' || !!current()?.sharing); }
  function render() {
    const chatgpt = provider.value === 'chatgpt'; const profile = current();
    get('chatgpt-connection').hidden = !chatgpt;
    get('ollama-help').hidden = provider.value !== 'ollama';
    get('api-connection').hidden = provider.value !== 'api';
    if (!status.pending) get('chatgpt-launch').hidden = true;
    get('provider-name').textContent = chatgpt ? 'ChatGPT plan · remote inference' : provider.value === 'ollama' ? 'Ollama · local inference' : provider.value === 'lm-studio' ? 'LM Studio · local inference' : 'API connection · selected endpoint';
    accounts.replaceChildren(new Option('Add an account or workspace', ''));
    for (const account of status.profiles) accounts.add(new Option(`${account.label}${account.email ? ` · ${account.email}` : ''}${account.connected ? '' : ' · signed out'}`, account.id));
    accounts.value = selected;
    accounts.disabled = status.pending || mutation;
    get<HTMLButtonElement>('chatgpt-login').disabled = status.pending || mutation;
    get('chatgpt-login').hidden = !!profile?.connected && !!profile.sharing;
    get('chatgpt-login').textContent = profile?.connected && !profile.sharing ? 'Enable ChatGPT plan usage' : 'Continue with ChatGPT';
    get('chatgpt-cancel').hidden = !status.pending;
    get('chatgpt-logout').hidden = !profile?.connected;
    get<HTMLButtonElement>('chatgpt-logout').disabled = mutation;
    get('chatgpt-status').textContent = actionError || (status.pending ? 'Finish signing in in the browser. Your manuscript stays here.' : status.message || (profile?.sharing ? 'Connected' : profile?.connected ? 'Signed in · ChatGPT plan usage is not enabled.' : 'Connect your account to use your eligible ChatGPT plan.'));
    get('chatgpt-plan').hidden = !profile?.sharing;
    get('chatgpt-welcome').hidden = !(profile?.sharing && !profile.welcomed);
  }
  async function request(path: string, body?: unknown) {
    const response = await fetch(`/api/auth/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-SRP-Request': 'studio', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(50_000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The account connection could not complete.');
    return data;
  }
  async function refresh(followActive = false) {
    const version = ++statusVersion;
    try {
      const next: Status = await request('status');
      if (version !== statusVersion) return;
      const old = current();
      const firstLoad = !initialized;
      const wasPending = status.pending;
      const hadConnection = old?.connected;
      status = next;
      if (wasPending && !next.pending) actionError = '';
      if (!initialized) {
        if (next.defaultProvider === 'openai-compatible') provider.add(new Option('API · server environment', 'openai-compatible'));
        const preferred = preferences.provider ?? next.defaultProvider;
        provider.value = Array.from(provider.options).some(option => option.value === preferred) ? preferred! : 'lm-studio';
      }
      if (!initialized || followActive || (wasPending && !next.pending)) selected = next.active;
      initialized = true;
      if (firstLoad || (provider.value === 'chatgpt' && (old?.id !== current()?.id || hadConnection !== current()?.connected || old?.sharing !== current()?.sharing))) changed(ready());
      render();
      if (wasPending && !next.pending && current()?.sharing && !current()?.welcomed) openSettings();
    } catch (error) { get('chatgpt-status').textContent = error instanceof Error ? error.message : 'Could not read the connection.'; }
    clearTimeout(poll);
    if (status.pending) poll = setTimeout(() => { void refresh(); }, 2000);
  }
  provider.onchange = () => { preferences.setProvider(provider.value); changed(ready()); render(); void refresh(); };
  accounts.onchange = async () => {
    selected = accounts.value; changed(ready()); render();
    if (selected) { try { await request('select', { profile: selected }); } catch (error) { get('chatgpt-status').textContent = (error as Error).message; } }
  };
  get('chatgpt-login').onclick = async () => {
    actionError = '';
    // Open synchronously to avoid popup blockers; auth URL and credentials stay server-side.
    const popup = window.desktop ? null : window.open('about:blank', '_blank');
    if (popup) popup.opener = null;
    mutation = true; render();
    try {
      const result = await request('login', { profile: selected || undefined, reconsent: !!current()?.connected && !current()?.sharing });
      const url = new URL(result.url);
      if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.pathname !== '/start') throw new Error('The sign-in link was invalid.');
      if (popup) popup.location.href = url.href;
      if (window.desktop) await window.desktop.openExternal(url.href);
      const link = get<HTMLAnchorElement>('chatgpt-launch'); link.href = url.href; link.hidden = false;
      status.pending = true;
    } catch (error) { popup?.close(); actionError = (error as Error).message; }
    finally { mutation = false; render(); void refresh(); }
  };
  for (const [id, action] of [['chatgpt-cancel', 'cancel'], ['chatgpt-logout', 'logout'], ['chatgpt-got-it', 'acknowledge']]) {
    get(id).onclick = async () => {
      actionError = '';
      mutation = true; render();
      if (action === 'logout') changed(false);
      try { await request(action, { profile: selected }); get('chatgpt-launch').hidden = true; }
      catch (error) { actionError = (error as Error).message; }
      finally { mutation = false; await refresh(); render(); }
    };
  }
  window.addEventListener('focus', () => { if (!mutation) void refresh(); });
  void refresh(); render();
  return {
    ready,
    identity: () => ({ provider: provider.value, profile: provider.value === 'chatgpt' ? selected : provider.value === 'api' ? apis.identity() : '' }),
    headers: (): Record<string, string> => ({ 'X-SRP-Provider': provider.value, ...(provider.value === 'chatgpt' ? { 'X-SRP-Profile': selected } : provider.value === 'api' ? apis.headers() : {}) }),
    requireReady: () => {
      if (provider.value === 'api') { try { apis.requireReady(); } catch (error) { openSettings(); throw error; } return; }
      if (provider.value !== 'chatgpt') return;
      const profile = current();
      if (!profile?.connected || !profile.sharing) { openSettings(); throw new Error('Connect ChatGPT and enable plan usage in AI connection settings.'); }
    },
    refresh: () => refresh(),
    refreshApis: () => apis.refresh(),
  };
}
import type { ModelPreferences } from './model-preferences.ts';
