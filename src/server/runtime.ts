import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { createStoryMiddleware } from './story-middleware.ts';
import { createProviderMiddleware } from './provider-middleware.ts';
import { ChatGPTAuth, newAccountData } from './chatgpt-auth.ts';
import { CredentialStore } from './credential-store.ts';
import { ApiConnections, newApiData } from './api-connections.ts';
import type { Provider } from '../providers/types.ts';
import type { LocalAccess } from './access.ts';

export async function startRuntime(directory: string, token: string, provider?: Provider) {
  if (token.length < 32) throw new Error('A private desktop service token is required.');
  const access: LocalAccess = { hosts: [], origins: ['srp://studio'], token };
  const stories = createStoryMiddleware(join(directory, 'stories', 'stories.sqlite'), access);
  const accounts = new CredentialStore(join(directory, 'chatgpt'), newAccountData);
  const connections = new CredentialStore(join(directory, 'api-connections'), newApiData);
  const auth = new ChatGPTAuth(accounts);
  const apis = new ApiConnections(connections);
  const bridge = createProviderMiddleware(provider, auth, apis, access);
  const server = createServer((req, res) => {
    void stories(req, res, () => { void bridge(req, res, () => res.writeHead(404).end()); });
  });
  server.requestTimeout = 0;
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const host = `127.0.0.1:${(server.address() as AddressInfo).port}`; access.hosts.push(host);
  let closed = false;
  return { url: `http://${host}`, async close() {
    if (closed) return; closed = true; bridge.dispose();
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
    await Promise.all([accounts.settled(), connections.settled()]); stories.dispose();
  } };
}
