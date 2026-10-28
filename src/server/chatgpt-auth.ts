import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { JWTVerifyGetKey } from 'jose';
import { CredentialStore } from './credential-store.ts';
import { ProviderError } from '../providers/types.ts';

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const scope = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const terminalRefresh = new Set(['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused']);
type Tokens = { access: string; refresh?: string; id: string; expires: number; scopes: string[] };
type Profile = { id: string; label: string; clientId: string; subject?: string; email?: string; tokens?: Tokens; welcomed?: boolean };
export type AccountData = { hostId: string; active?: string; profiles: Profile[] };
export const newAccountData = (): AccountData => ({ hostId: `urn:uuid:${randomUUID()}`, profiles: [] });
type Attempt = { server: Server; timer?: ReturnType<typeof setTimeout>; controller: AbortController; phase: 'waiting' | 'exchanging'; state: string; nonce: string; verifier: string; launch: string; url: string; redirect: string; profileId?: string; clientId?: string };
type Options = { fetch?: typeof fetch; keys?: JWTVerifyGetKey; timeoutMs?: number };

export class ChatGPTAuth {
  private store: Pick<CredentialStore<AccountData>, 'transaction'>;
  private fetcher: typeof fetch;
  private keys: JWTVerifyGetKey;
  private timeoutMs: number;
  private attempt?: Attempt;
  private starting = false;
  private epoch = 0;
  private message = '';
  constructor(store: Pick<CredentialStore<AccountData>, 'transaction'>, options: Options = {}) {
    this.store = store;
    this.fetcher = options.fetch ?? fetch;
    this.keys = options.keys ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
    this.timeoutMs = options.timeoutMs ?? 10 * 60_000;
  }

  async status() {
    return this.store.transaction(async state => ({
      active: state.active ?? '', pending: !!this.attempt || this.starting, message: this.message,
      profiles: state.profiles.map(p => ({ id: p.id, label: p.label, email: p.email ?? '', connected: !!p.tokens,
        sharing: !!p.tokens?.access && p.tokens.scopes.includes('chatgpt.tokens.use.direct'), welcomed: !!p.welcomed })),
    }));
  }

  async select(id: string) {
    await this.store.transaction(async state => { this.profile(state, id); state.active = id; });
  }
  async acknowledge(id: string) { await this.store.transaction(async state => { this.profile(state, id).welcomed = true; }); }

  async begin(profileId?: string, reconsent = false) {
    if (this.starting || this.attempt) throw new ProviderError('login_pending', 'A ChatGPT sign-in is already open. Finish it or cancel first.');
    this.starting = true; this.message = '';
    const epoch = this.epoch;
    try {
      const saved = await this.store.transaction(async state => ({ hostId: state.hostId, profile: profileId ? structuredClone(this.profile(state, profileId)) : undefined }));
      if (epoch !== this.epoch) throw new ProviderError('cancelled', 'Sign-in cancelled.');
      const server = createServer((req, res) => {
        const attempt = this.attempt;
        res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer');
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (!attempt || attempt.server !== server || req.method !== 'GET' || req.headers.host !== new URL(attempt.redirect).host) { res.writeHead(400).end('Invalid sign-in request.'); return; }
        const url = new URL(req.url ?? '/', attempt.redirect);
        if (url.pathname === '/start' && same(url.searchParams.get('ticket'), attempt.launch) && attempt.launch) {
          attempt.launch = ''; res.writeHead(302, { Location: attempt.url }).end(); return;
        }
        if (url.pathname !== '/auth/callback' || attempt.phase !== 'waiting' || url.searchParams.getAll('state').length !== 1 || !same(url.searchParams.get('state'), attempt.state)) {
          res.writeHead(400).end('This sign-in link is invalid or expired. Return to Simple RolePlay.'); return;
        }
        attempt.phase = 'exchanging';
        void this.complete(attempt, url).then(() => {
          res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }).end(callbackPage('Connected to Simple RolePlay', 'You can close this tab and return to your manuscript.'));
        }).catch(error => {
          if (this.attempt === attempt) this.message = error instanceof ProviderError ? error.message : 'ChatGPT sign-in could not be verified. Try again.';
          res.writeHead(400, { 'Content-Type': 'text/html;charset=utf-8' }).end(callbackPage('Sign-in did not complete', 'Return to Simple RolePlay’s AI connection settings to try again.'));
        }).finally(() => { if (this.attempt === attempt) this.closeAttempt(); });
      });
      await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
      if (epoch !== this.epoch) { server.close(); throw new ProviderError('cancelled', 'Sign-in cancelled.'); }
      const redirect = `http://127.0.0.1:${(server.address() as AddressInfo).port}/auth/callback`;
      const attempt: Attempt = { server, controller: new AbortController(), phase: 'waiting', state: random(), nonce: random(), verifier: random(), launch: random(), url: '', redirect, profileId, clientId: saved.profile?.clientId };
      const params = new URLSearchParams({ client_id: attempt.clientId ?? 'dynamic_agent_client', ext_agent_host_id: saved.hostId,
        response_type: 'code', redirect_uri: redirect, scope, resource, state: attempt.state, nonce: attempt.nonce,
        code_challenge_method: 'S256', code_challenge: createHash('sha256').update(attempt.verifier).digest('base64url') });
      if (!attempt.clientId) params.set('agent_name_hint', 'Simple RolePlay');
      if (saved.profile?.tokens?.id) params.set('id_token_hint', saved.profile.tokens.id);
      if (saved.profile?.email) params.set('login_hint', saved.profile.email);
      if (reconsent) params.set('prompt', 'consent');
      attempt.url = `${issuer}/api/accounts/authorize?${params}`;
      this.attempt = attempt;
      attempt.timer = setTimeout(() => { if (this.attempt === attempt) { this.message = 'Sign-in expired. Continue with ChatGPT to try again.'; this.closeAttempt(); } }, this.timeoutMs);
      attempt.timer.unref();
      // Only a one-use local launch URL crosses the UI bridge, never an ID-token hint.
      return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/start?ticket=${attempt.launch}` };
    } finally { this.starting = false; }
  }

  cancel() { this.message = 'Sign-in cancelled.'; this.closeAttempt(); }
  dispose() { this.closeAttempt(); }
  private closeAttempt() {
    this.epoch++;
    const attempt = this.attempt; this.attempt = undefined;
    if (!attempt) return;
    clearTimeout(attempt.timer); attempt.controller.abort(); attempt.server.close(); attempt.server.closeIdleConnections();
  }

  private async complete(attempt: Attempt, url: URL) {
    if (url.searchParams.has('error')) throw new ProviderError('access_denied', 'ChatGPT sign-in was declined. You can try again or use LM Studio.');
    const code = url.searchParams.get('code'); const returnedId = url.searchParams.get('client_id');
    if (!code || url.searchParams.getAll('code').length !== 1 || url.searchParams.getAll('client_id').length > 1 ||
      (attempt.clientId && returnedId && returnedId !== attempt.clientId) || (!attempt.clientId && (!returnedId || !/^oaiapp_[A-Za-z0-9_-]+$/.test(returnedId)))) {
      throw new ProviderError('invalid_callback', 'ChatGPT returned an incomplete or mismatched registration. Please sign in again.');
    }
    const clientId = attempt.clientId ?? returnedId!;
    // Save issued registration before code exchange, including failed/expired-code attempts.
    const profileId = await this.store.transaction(async state => {
      attempt.controller.signal.throwIfAborted();
      if (attempt.profileId) return this.profile(state, attempt.profileId).id;
      if (state.profiles.some(p => p.clientId === clientId)) throw new Error('Duplicate registration.');
      const profile: Profile = { id: randomUUID(), clientId, label: `Connection ${state.profiles.length + 1}` };
      state.profiles.push(profile); return profile.id;
    });
    const tokens = await this.tokenRequest(new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId, code, code_verifier: attempt.verifier, redirect_uri: attempt.redirect, resource }), attempt.controller.signal);
    const identity = await this.verify(tokens.id_token, clientId, attempt.nonce);
    await this.store.transaction(async state => {
      attempt.controller.signal.throwIfAborted();
      const profile = this.profile(state, profileId);
      if (profile.subject && profile.subject !== identity.sub) throw new ProviderError('identity_changed', 'That sign-in belongs to a different account. Add it as a separate connection.');
      const credentials = readTokens(tokens);
      profile.subject = identity.sub; profile.email = typeof identity.email === 'string' ? identity.email : undefined;
      profile.tokens = credentials; state.active = profile.id;
    });
    this.message = 'ChatGPT connected.';
  }

  async accessToken(id: string): Promise<string> {
    return this.store.transaction(async state => {
      const profile = this.profile(state, id);
      let tokens = profile.tokens;
      if (!tokens) throw new ProviderError('sign_in_required', 'Continue with ChatGPT to connect this account.');
      if (!tokens.scopes.includes('chatgpt.tokens.use.direct')) throw new ProviderError('permission_required', 'Enable ChatGPT plan usage in AI connection settings first.');
      if (tokens.expires <= Date.now() + 60_000) {
        if (!tokens.refresh) { delete profile.tokens; throw new ProviderError('sign_in_required', 'Your ChatGPT connection needs a new sign-in.'); }
        try {
          const result = await this.tokenRequest(new URLSearchParams({ grant_type: 'refresh_token', client_id: profile.clientId, refresh_token: tokens.refresh, resource }));
          if (typeof result.refresh_token !== 'string' || !result.refresh_token) throw new ProviderError('invalid_refresh_token', 'ChatGPT returned an incomplete renewal. Sign in again.');
          if (result.id_token) {
            const identity = await this.verify(result.id_token, profile.clientId);
            if (identity.sub !== profile.subject) throw new ProviderError('identity_changed', 'The renewed account did not match. Sign in again.');
          }
          tokens = readTokens(result, tokens);
          profile.tokens = tokens;
        } catch (error) {
          if (error instanceof ProviderError && (terminalRefresh.has(error.code) || error.code === 'identity_changed')) delete profile.tokens;
          throw error;
        }
      }
      if (!tokens.scopes.includes('chatgpt.tokens.use.direct')) throw new ProviderError('permission_required', 'ChatGPT plan usage is disabled. Enable it in AI connection settings.');
      return tokens.access;
    });
  }

  async signOut(id: string) {
    this.closeAttempt();
    let revoked = true;
    await this.store.transaction(async state => {
      const profile = this.profile(state, id);
      if (profile.tokens?.refresh) {
        revoked = false;
        try {
          const discovery = await this.fetcher(`${issuer}/.well-known/openid-configuration`, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
          const metadata = await discovery.json() as { revocation_endpoint?: string };
          const endpoint = new URL(metadata.revocation_endpoint ?? '');
          if (!discovery.ok || endpoint.origin !== issuer || endpoint.username || endpoint.password) throw new Error('Invalid discovery');
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const response = await this.fetcher(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ token: profile.tokens.refresh, token_type_hint: 'refresh_token', client_id: profile.clientId }) });
              await response.body?.cancel(); revoked = response.status === 200;
              if (revoked || response.status < 500) break;
            } catch { /* One bounded retry; never expose token/network diagnostics. */ }
            if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 250));
          }
        } catch { /* Local sign-out still clears credentials. */ }
      }
      delete profile.tokens;
    });
    this.message = revoked ? 'Signed out of ChatGPT.' : 'Signed out locally. Remote revocation could not be confirmed; disconnect Simple RolePlay in ChatGPT settings.';
  }

  private profile(state: AccountData, id: string) {
    const profile = state.profiles.find(p => p.id === id);
    if (!profile) throw new ProviderError('unknown_account', 'Choose a saved ChatGPT account or add one.');
    return profile;
  }
  private async verify(token: unknown, audience: string, nonce?: string) {
    if (typeof token !== 'string') throw new Error('Missing ID token');
    const { payload } = await jwtVerify(token, this.keys, { issuer, audience, algorithms: ['RS256'], requiredClaims: ['sub', 'exp', 'iat'], clockTolerance: 5 });
    if (!payload.sub || (nonce && payload.nonce !== nonce) || (payload.azp !== undefined && payload.azp !== audience)) throw new Error('Invalid identity');
    return payload;
  }
  private async tokenRequest(body: URLSearchParams, signal?: AbortSignal): Promise<Record<string, any>> {
    let response;
    try { response = await this.fetcher(`${issuer}/api/accounts/oauth/token`, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000) }); }
    catch { throw new ProviderError('auth_unavailable', 'ChatGPT sign-in is temporarily unreachable. Try again shortly.'); }
    const data = await response.json() as Record<string, any>;
    if (!response.ok) {
      const code = typeof data.error === 'string' ? data.error : data.error?.code;
      throw new ProviderError(terminalRefresh.has(code) ? code : 'auth_rejected', terminalRefresh.has(code) ? 'Your ChatGPT session expired or was revoked. Sign in again.' : 'ChatGPT could not authorize this connection. Please try again.');
    }
    return data;
  }
}

function readTokens(data: Record<string, any>, previous?: Tokens): Tokens {
  const scopes = typeof data.scope === 'string' ? data.scope.split(/\s+/) : previous?.scopes ?? [];
  const sharing = scopes.includes('chatgpt.tokens.use.direct');
  if ((sharing && (typeof data.access_token !== 'string' || !data.access_token || !Number.isFinite(data.expires_in) || data.expires_in <= 0 || String(data.token_type).toLowerCase() !== 'bearer')) || (!previous && typeof data.id_token !== 'string')) throw new Error('Invalid token response');
  return { access: typeof data.access_token === 'string' ? data.access_token : '', refresh: typeof data.refresh_token === 'string' ? data.refresh_token : previous?.refresh,
    id: typeof data.id_token === 'string' ? data.id_token : previous?.id ?? '', expires: Date.now() + (Number(data.expires_in) || 0) * 1000, scopes };
}
function random() { return randomBytes(32).toString('base64url'); }
function same(a: string | null, b: string) { return !!a && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b)); }
function callbackPage(title: string, text: string) { return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Simple RolePlay · ChatGPT</title><style>body{background:#181d23;color:#eee9df;font:18px system-ui;max-width:36rem;margin:15vh auto;padding:32px;line-height:1.7}h1{font:32px Georgia}</style><h1>${title}</h1><p>${text}</p></html>`; }
