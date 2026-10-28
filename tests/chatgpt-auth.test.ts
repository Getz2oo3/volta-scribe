import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPair, SignJWT } from 'jose';
import { ChatGPTAuth, newAccountData } from '../src/server/chatgpt-auth.ts';
import type { AccountData } from '../src/server/chatgpt-auth.ts';
import { CredentialStore } from '../src/server/credential-store.ts';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const keys = await generateKeyPair('RS256');
function fixture() {
  const data: AccountData = newAccountData();
  let tail: Promise<unknown> = Promise.resolve();
  const store = { transaction<R>(fn: (state: AccountData) => Promise<R>): Promise<R> { const result = tail.catch(() => {}).then(() => fn(data)); tail = result; return result; } };
  let authorization: URL;
  let refreshes = 0;
  let scope = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
  let identity: Record<string, unknown> = {};
  let refreshError = '';
  let revokeFails = false;
  const calls: URLSearchParams[] = [];
  const auth = new ChatGPTAuth(store, { keys: async () => keys.publicKey, fetch: async (url, options) => {
    if (String(url).endsWith('openid-configuration')) return Response.json({ revocation_endpoint: 'https://auth.openai.com/api/accounts/oauth/revoke' });
    const body = options?.body as URLSearchParams; calls.push(body);
    if (String(url).endsWith('/revoke')) return new Response('', { status: revokeFails ? 503 : 200 });
    if (body.get('grant_type') === 'refresh_token') {
      refreshes++;
      if (refreshError) return Response.json({ error: refreshError }, { status: 400 });
      assert.equal(body.get('refresh_token'), 'refresh-secret');
      assert.equal(body.get('scope'), null);
      return Response.json({ access_token: 'renewed-secret', refresh_token: 'rotated-secret', expires_in: 3600, token_type: 'Bearer' });
    }
    assert.equal(body.get('redirect_uri'), authorization.searchParams.get('redirect_uri'));
    assert.equal(body.get('resource'), 'https://api.openai.com/v1');
    assert.equal(body.get('client_secret'), null);
    const token = await new SignJWT({ nonce: authorization.searchParams.get('nonce'), email: 'fixture@example.invalid', ...identity })
      .setProtectedHeader({ alg: 'RS256' }).setIssuer(String(identity.iss ?? 'https://auth.openai.com')).setSubject(String(identity.sub ?? 'subject-one')).setAudience(String(identity.aud ?? body.get('client_id'))).setIssuedAt().setExpirationTime(identity.exp as number ?? '1h').sign(keys.privateKey);
    return Response.json({ access_token: 'access-secret', refresh_token: 'refresh-secret', id_token: token, token_type: 'Bearer', expires_in: 3600, scope });
  } });
  async function start(profile?: string, reconsent = false) {
    const result = await auth.begin(profile, reconsent);
    const redirect = await fetch(result.url, { redirect: 'manual' });
    assert.equal(redirect.status, 302);
    authorization = new URL(redirect.headers.get('location')!);
    assert.equal(authorization.origin, 'https://auth.openai.com');
    const callback = new URL(authorization.searchParams.get('redirect_uri')!);
    callback.searchParams.set('state', authorization.searchParams.get('state')!);
    callback.searchParams.set('code', 'fixture-code');
    if (!profile) callback.searchParams.set('client_id', `oaiapp_fixture_${data.profiles.length}`);
    return { callback, authorization, launch: result.url };
  }
  return { auth, data, calls, start, get refreshes() { return refreshes; }, setScope: (value: string) => { scope = value; }, setIdentity: (value: Record<string, unknown>) => { identity = value; }, setRefreshError: (value: string) => { refreshError = value; }, failRevocation: () => { revokeFails = true; } };
}

test('registration uses fresh PKCE and state; validates callback; stores issued client before exchange', async t => {
  const f = fixture(); t.after(() => f.auth.dispose());
  const { callback, authorization, launch } = await f.start();
  assert.equal(authorization.searchParams.get('client_id'), 'dynamic_agent_client');
  assert.equal(authorization.searchParams.get('agent_name_hint'), 'Simple RolePlay');
  assert.equal(authorization.searchParams.get('ext_agent_host_id'), f.data.hostId);
  assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(authorization.searchParams.get('nonce'));
  assert.equal((await fetch(launch, { redirect: 'manual' })).status, 400);
  const bad = new URL(callback); bad.searchParams.set('state', 'wrong');
  assert.equal((await fetch(bad)).status, 400); assert.equal(f.calls.length, 0);
  const deniedHost = await fetch(callback, { method: 'POST' }); assert.equal(deniedHost.status, 400);
  assert.equal((await fetch(callback)).status, 200);
  const status = await f.auth.status();
  assert.equal(status.profiles[0].sharing, true);
  assert.equal(await f.auth.accessToken(status.active), 'access-secret');
  assert.equal(f.calls[0].get('client_id'), 'oaiapp_fixture_0');
  assert.doesNotMatch(JSON.stringify(status), /secret|id_token|clientId|subject-one/);
  await f.auth.acknowledge(status.active); assert.equal((await f.auth.status()).profiles[0].welcomed, true);
  const returning = await f.start(status.active);
  assert.equal(returning.authorization.searchParams.get('client_id'), 'oaiapp_fixture_0');
  assert.equal(returning.authorization.searchParams.get('agent_name_hint'), null);
  assert.ok(returning.authorization.searchParams.get('id_token_hint'));
  assert.notEqual(returning.authorization.searchParams.get('state'), authorization.searchParams.get('state'));
  returning.callback.searchParams.set('client_id', 'oaiapp_different');
  assert.equal((await fetch(returning.callback)).status, 400);
  assert.equal(await f.auth.accessToken(status.active), 'access-secret');
});

test('incorrect nonce, issuer, audience and expired identity never establish a session', async t => {
  for (const identity of [{ nonce: 'wrong' }, { iss: 'https://attacker.invalid' }, { aud: 'oaiapp_other' }, { exp: 1 }]) {
    const f = fixture(); t.after(() => f.auth.dispose()); f.setIdentity(identity);
    const { callback } = await f.start();
    assert.equal((await fetch(callback)).status, 400);
    assert.equal(f.data.profiles.length, 1); // issued ID retained for retry, no credentials
    assert.equal(f.data.profiles[0].tokens, undefined);
    assert.equal(f.data.active, undefined);
  }
});

test('identity-only consent stays connected without permitting plan inference', async t => {
  const f = fixture(); t.after(() => f.auth.dispose()); f.setScope('openid email profile');
  assert.equal((await fetch((await f.start()).callback)).status, 200);
  const state = await f.auth.status();
  assert.equal(state.profiles[0].connected, true); assert.equal(state.profiles[0].sharing, false);
  await assert.rejects(f.auth.accessToken(state.active), /Enable ChatGPT plan usage/);
  const retry = await f.start(state.active, true);
  assert.equal(retry.authorization.searchParams.get('prompt'), 'consent');
});

test('denied consent, cancellation and expired attempts never exchange a code', async t => {
  const f = fixture(); t.after(() => f.auth.dispose());
  const { callback } = await f.start(); callback.searchParams.set('error', 'access_denied');
  assert.equal((await fetch(callback)).status, 400); assert.equal(f.calls.length, 0);
  await f.start(); f.auth.cancel();
  assert.equal((await f.auth.status()).pending, false);
  assert.equal(f.calls.length, 0);
  const auth = new ChatGPTAuth({ transaction: async fn => fn(newAccountData()) }, { timeoutMs: 10 });
  t.after(() => auth.dispose()); await auth.begin();
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal((await auth.status()).pending, false);
});

test('refresh rotation is serialized and terminal failures clear tokens without losing registration', async t => {
  const f = fixture(); t.after(() => f.auth.dispose());
  await fetch((await f.start()).callback);
  const profile = f.data.profiles[0]; profile.tokens!.expires = 0;
  assert.deepEqual(await Promise.all([f.auth.accessToken(profile.id), f.auth.accessToken(profile.id)]), ['renewed-secret', 'renewed-secret']);
  assert.equal(f.refreshes, 1); assert.equal(profile.tokens!.refresh, 'rotated-secret');
  profile.tokens!.expires = 0; f.setRefreshError('invalid_grant');
  await assert.rejects(f.auth.accessToken(profile.id), /expired or was revoked/);
  assert.equal(profile.tokens, undefined); assert.equal(profile.clientId, 'oaiapp_fixture_0');
});

test('temporary refresh failures preserve tokens; account mismatch cannot replace a saved identity', async t => {
  const f = fixture(); t.after(() => f.auth.dispose());
  await fetch((await f.start()).callback); const profile = f.data.profiles[0];
  profile.tokens!.expires = 0; f.setRefreshError('temporarily_unavailable');
  await assert.rejects(f.auth.accessToken(profile.id)); assert.ok(profile.tokens);
  f.setIdentity({ sub: 'different-subject' });
  assert.equal((await fetch((await f.start(profile.id)).callback)).status, 400);
  assert.equal(profile.subject, 'subject-one');
});

test('separate registrations remain separate even with identical emails; sign-out revokes only selected session', async t => {
  const f = fixture(); t.after(() => f.auth.dispose());
  await fetch((await f.start()).callback); await fetch((await f.start()).callback);
  assert.equal(f.data.profiles.length, 2);
  assert.equal(f.data.profiles[0].email, f.data.profiles[1].email);
  const [one, two] = f.data.profiles;
  await f.auth.select(one.id); await f.auth.signOut(one.id);
  assert.equal(one.tokens, undefined); assert.ok(two.tokens);
  assert.equal(f.calls.at(-1)!.get('token_type_hint'), 'refresh_token');
  assert.equal(f.calls.at(-1)!.get('client_id'), one.clientId);
  f.failRevocation(); await f.auth.signOut(two.id);
  assert.equal(two.tokens, undefined); assert.match((await f.auth.status()).message, /Remote revocation could not be confirmed/);
});

test('protected storage survives restart and serializes updates without plaintext credentials on Windows', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'srp-auth-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = new CredentialStore(directory, () => ({ secret: 'fixture-access-secret', count: 0 }));
  await Promise.all([store.transaction(async state => { state.count++; }), store.transaction(async state => { state.count++; })]);
  const again = new CredentialStore(directory, () => ({ secret: '', count: 0 }));
  assert.deepEqual(await again.transaction(async state => state), { secret: 'fixture-access-secret', count: 2 });
  if (process.platform === 'win32') assert.doesNotMatch(await readFile(join(directory, 'accounts.dpapi'), 'utf8'), /fixture-access-secret/);
});
