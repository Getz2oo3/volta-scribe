import type { IncomingMessage } from 'node:http';
export type LocalAccess = { hosts: string[]; origins?: string[]; token?: string };
export const developmentAccess: LocalAccess = { hosts: ['127.0.0.1:5173', 'localhost:5173'] };
export function allowedRequest(req: IncomingMessage, access: LocalAccess) {
  return access.hosts.includes(req.headers.host ?? '') && req.headers['x-srp-request'] === 'studio' &&
    (!access.token || req.headers['x-srp-desktop-token'] === access.token) &&
    (!req.headers.origin || (access.origins ?? access.hosts.map(h => `http://${h}`)).includes(req.headers.origin));
}
