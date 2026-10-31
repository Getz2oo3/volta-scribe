import { resolve, sep } from 'node:path';
export const studioOrigin = 'srp://studio';
export function trustedPage(url: string) { try { const u = new URL(url); return u.protocol === 'srp:' && u.hostname === 'studio' && !u.port && !u.username && !u.password; } catch { return false; } }
export function externalLink(url: string) {
  try {
    const u = new URL(url); if (u.username || u.password) return false;
    return url === 'https://web3forms.com/privacy' || (u.protocol === 'https:' && ['chatgpt.com', 'auth.openai.com'].includes(u.hostname)) ||
      (u.protocol === 'http:' && u.hostname === '127.0.0.1' && !!u.port && u.pathname === '/start' && /^[a-zA-Z0-9_-]{20,100}$/.test(u.searchParams.get('ticket') ?? ''));
  } catch { return false; }
}
export function assetPath(root: string, pathname: string) {
  const relative = decodeURIComponent(pathname);
  if (relative.includes('\\') || relative.includes('\0') || relative.split('/').includes('..')) throw new Error('Invalid asset path.');
  const file = resolve(root, '.' + (relative === '/' ? '/index.html' : relative));
  if (!file.startsWith(resolve(root) + sep)) throw new Error('Invalid asset path.');
  return file;
}
