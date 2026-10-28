type ApiProfile = { id: string; revision: string; name: string; protocol: string; baseUrl: string; manualModel: string; maxOutputTokens: number; hasKey: boolean };
type ApiStatus = { active: string; profiles: ApiProfile[] };
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const apiConnectionsMarkup = `<div id="api-connection" class="account-card" hidden>
  <label for="api-profile">Saved API connection</label><select id="api-profile"><option value="">＋ Add a connection</option></select>
  <p class="small">Use your provider’s API account. Remote requests send your scene and story context to the endpoint below; provider API charges apply separately from ChatGPT plan usage.</p>
  <p id="api-summary" class="small"></p>
  <details id="api-editor" open><summary>Edit connection</summary>
  <fieldset id="api-fields">
    <label for="api-preset">Service</label><select id="api-preset"><option value="custom">Custom compatible API</option><option value="openai">OpenAI · API billing</option><option value="openrouter">OpenRouter</option><option value="deepseek">DeepSeek</option><option value="anthropic">Anthropic · native Messages API</option></select>
    <label for="api-name">Connection name</label><input id="api-name" maxlength="80" placeholder="e.g. My OpenRouter account" autocomplete="off">
    <label for="api-url">API base URL</label><input id="api-url" type="url" maxlength="2000" placeholder="https://your-provider.example/v1" autocomplete="off" spellcheck="false">
    <label for="api-key">API key</label><input id="api-key" type="password" maxlength="8000" autocomplete="new-password" placeholder="Enter API key" spellcheck="false">
    <p id="api-key-hint" class="small">Keys are stored on this device, protected by your Windows account. Leave empty for a local server without authentication.</p>
    <label class="api-check"><input id="api-clear-key" type="checkbox"> Clear saved key when saving</label>
    <details class="api-advanced"><summary>Advanced connection settings</summary>
      <label for="api-protocol">API format</label><select id="api-protocol"><option value="openai-compatible">OpenAI-compatible · Chat Completions</option><option value="anthropic">Anthropic · Messages</option></select>
      <label for="api-manual-model">Model ID <span class="small">optional</span></label><input id="api-manual-model" maxlength="200" autocomplete="off" spellcheck="false" placeholder="Leave empty to discover models">
      <p class="small">Enter an exact model ID to skip catalog discovery. This does not verify model access; the first contribution will do that.</p>
    </details>
    <div id="api-token-control" hidden><label for="api-max-tokens">Output token ceiling</label><input id="api-max-tokens" type="number" min="256" max="32768" step="1" value="4096"><p class="small">Required by Anthropic. This is a maximum, not the desired reply length. AI Writing still sets contribution length. Choose a ceiling your model supports.</p></div>
  </fieldset>
  <div class="account-actions"><button id="api-save" class="primary">Save connection</button><button id="api-remove" hidden>Remove connection</button></div>
  </details>
  <p id="api-status" role="status" class="small"></p>
</div>`;

export function setupApiConnections(changed: () => void) {
  let status: ApiStatus = { active: '', profiles: [] };
  let selected = ''; let dirty = false; let busy = false; let initialized = false;
  let operation = 0;
  const profileSelect = get<HTMLSelectElement>('api-profile');
  const value = (id: string) => get<HTMLInputElement>(id).value;
  const current = () => status.profiles.find(p => p.id === selected);
  const ready = () => initialized && !dirty && !busy && !!current();
  function controls() {
    profileSelect.disabled = busy;
    get<HTMLFieldSetElement>('api-fields').disabled = busy;
    get<HTMLButtonElement>('api-save').disabled = busy;
    get<HTMLButtonElement>('api-remove').disabled = busy;
    get('api-remove').hidden = !selected;
    get('api-token-control').hidden = value('api-protocol') !== 'anthropic';
  }
  function render() {
    const p = current();
    profileSelect.replaceChildren(new Option('＋ Add a connection', ''));
    for (const profile of status.profiles) profileSelect.add(new Option(profile.name, profile.id));
    profileSelect.value = selected;
    for (const [id, v] of Object.entries({ 'api-name': p?.name ?? '', 'api-url': p?.baseUrl ?? '', 'api-protocol': p?.protocol ?? 'openai-compatible', 'api-manual-model': p?.manualModel ?? '', 'api-max-tokens': String(p?.maxOutputTokens ?? 4096), 'api-key': '' })) get<HTMLInputElement>(id).value = v;
    get<HTMLSelectElement>('api-preset').value = p?.baseUrl === 'https://api.openai.com/v1' ? 'openai' : p?.baseUrl === 'https://openrouter.ai/api/v1' ? 'openrouter' : p?.baseUrl === 'https://api.deepseek.com' ? 'deepseek' : p?.protocol === 'anthropic' && p.baseUrl === 'https://api.anthropic.com/v1' ? 'anthropic' : 'custom';
    get<HTMLInputElement>('api-key').placeholder = p?.hasKey ? 'Saved key · leave blank to keep it' : 'Enter API key';
    get<HTMLInputElement>('api-clear-key').checked = false;
    get<HTMLDetailsElement>('api-editor').open = !p;
    get('api-summary').textContent = p ? `${p.protocol === 'anthropic' ? 'Anthropic Messages' : 'Chat Completions'} · ${p.baseUrl}` : '';
    dirty = false; controls();
  }
  async function request(path = '', body?: unknown): Promise<ApiStatus> {
    const response = await fetch(`/api/connections${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-SRP-Request': 'studio', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(45000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not update this API connection.');
    return data;
  }
  function edited() {
    ++operation;
    if (!dirty) { dirty = true; changed(); }
    get('api-status').textContent = 'Save these changes before writing with this connection.'; controls();
  }
  get('api-fields').addEventListener('input', edited);
  get('api-fields').addEventListener('change', edited);
  get('api-preset').onchange = () => {
    const presets: Record<string, [string, string, string]> = {
      openai: ['OpenAI API', 'https://api.openai.com/v1', 'openai-compatible'],
      openrouter: ['OpenRouter', 'https://openrouter.ai/api/v1', 'openai-compatible'],
      deepseek: ['DeepSeek', 'https://api.deepseek.com', 'openai-compatible'],
      anthropic: ['Anthropic', 'https://api.anthropic.com/v1', 'anthropic'],
    };
    const p = presets[value('api-preset')];
    if (p) {
      get<HTMLInputElement>('api-name').value = p[0]; get<HTMLInputElement>('api-url').value = p[1]; get<HTMLSelectElement>('api-protocol').value = p[2];
    }
    edited();
  };
  profileSelect.onchange = async () => {
    ++operation;
    selected = profileSelect.value; render(); busy = true; controls(); changed();
    try { if (selected) status = await request('/select', { id: selected }); get('api-status').textContent = selected ? 'Connection selected.' : 'Add a service and save its connection.'; }
    catch (error) { get('api-status').textContent = (error as Error).message; }
    finally { busy = false; controls(); changed(); }
  };
  get('api-save').onclick = async () => {
    ++operation;
    busy = true; controls(); changed(); get('api-status').textContent = 'Saving connection…';
    try {
      status = await request('/save', { id: selected, name: value('api-name'), baseUrl: value('api-url'), protocol: value('api-protocol'), apiKey: value('api-key'), clearKey: get<HTMLInputElement>('api-clear-key').checked, manualModel: value('api-manual-model'), maxOutputTokens: Number(value('api-max-tokens')) });
      selected = status.active; initialized = true; render();
      get('api-status').textContent = current()?.manualModel ? 'Saved. Using the entered model ID; access is checked when you write.' : 'Saved. Discovering models for this connection.';
    } catch (error) { get('api-status').textContent = (error as Error).message; }
    finally { get<HTMLInputElement>('api-key').value = ''; busy = false; controls(); changed(); }
  };
  get('api-remove').onclick = async () => {
    ++operation;
    busy = true; controls(); changed();
    try { status = await request('/remove', { id: selected }); selected = ''; render(); get('api-status').textContent = 'Connection removed from this device. Provider keys are not revoked.'; }
    catch (error) { get('api-status').textContent = (error as Error).message; }
    finally { busy = false; controls(); changed(); }
  };
  async function refresh() {
    if (busy || dirty) return;
    const version = ++operation;
    try {
      const data = await request();
      if (version !== operation || busy || dirty) return;
      const oldRevision = current()?.revision;
      const first = !initialized;
      status = data;
      if (first) selected = data.active;
      if (selected && !current()) selected = '';
      initialized = true;
      if (first || oldRevision !== current()?.revision) { render(); changed(); }
    } catch { get('api-status').textContent = 'Could not load saved API connections. Reopen AI connection settings to try again.'; }
  }
  void refresh();
  controls();
  return {
    ready,
    refresh,
    identity: () => current()?.id ?? '',
    headers: (): Record<string, string> => current() ? { 'X-SRP-Api-Id': current()!.id, 'X-SRP-Api-Revision': current()!.revision } : {},
    requireReady: () => { if (!ready()) throw new Error(dirty ? 'Save your API connection changes before writing.' : 'Choose and save an API connection in Settings.'); },
  };
}
