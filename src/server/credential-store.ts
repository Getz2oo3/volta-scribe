import { mkdir, readFile, writeFile, rename, open, unlink, link, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';

// Windows DPAPI binds ciphertext to the current OS account. Secrets travel on stdin,
// never command arguments, logs, browser storage, or the Vite-served source tree.
export function protectWindows(value: string, decrypt = false): Promise<string> {
  const operation = decrypt ? 'Unprotect' : 'Protect';
  const script = `Add-Type -AssemblyName System.Security; $bytes = [Convert]::FromBase64String([Console]::In.ReadToEnd()); $result = [Security.Cryptography.ProtectedData]::${operation}($bytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($result))`;
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    const timer = setTimeout(() => child.kill(), 15_000);
    child.stdout.setEncoding('utf8'); child.stdout.on('data', data => { output += data; });
    child.stderr.resume();
    child.on('error', () => { clearTimeout(timer); reject(new Error('Windows credential protection is unavailable.')); });
    child.on('close', code => { clearTimeout(timer); code === 0 ? resolve(output.trim()) : reject(new Error('Windows credential protection failed.')); });
    child.stdin.on('error', () => {});
    child.stdin.end(decrypt ? value : Buffer.from(value).toString('base64'));
  });
}

export class CredentialStore<T> {
  private tail: Promise<unknown> = Promise.resolve();
  readonly directory: string;
  private initial: () => T;
  constructor(directory: string, initial: () => T) { this.directory = directory; this.initial = initial; }
  async settled() { await this.tail.catch(() => {}); }

  // Serializes refresh-token rotation across calls AND local server processes.
  transaction<R>(action: (state: T) => Promise<R>): Promise<R> {
    const operation = this.tail.catch(() => {}).then(async () => {
      await mkdir(this.directory, { recursive: true, mode: 0o700 });
      const lockPath = join(this.directory, 'session.lock');
      const release = await acquireAccountLock(lockPath);
      const path = join(this.directory, process.platform === 'win32' ? 'accounts.dpapi' : 'accounts.json');
      try {
        let state: T;
        try {
          const stored = await readFile(path, 'utf8');
          state = JSON.parse(process.platform === 'win32' ? Buffer.from(await protectWindows(stored, true), 'base64').toString('utf8') : stored);
        } catch (error: any) { if (error.code !== 'ENOENT') throw error; state = this.initial(); }
        const before = JSON.stringify(state);
        try { return await action(state); }
        finally {
          const serialized = JSON.stringify(state);
          // Also persist the initial host identity, even if the first login fails.
          if (serialized !== before || !(await fileExists(path))) {
            const content = process.platform === 'win32' ? await protectWindows(serialized) : serialized;
            const temp = join(this.directory, `${randomUUID()}.tmp`);
            try { await writeFile(temp, content, { mode: 0o600, flag: 'wx' }); await rename(temp, path); }
            finally { await unlink(temp).catch(() => {}); }
          }
        }
      } finally { await release(); }
    });
    this.tail = operation;
    return operation;
  }
}

// Publish a fully written owner file atomically: a crash during initialization
// must never leave an empty session.lock. Also accept locks from older builds.
export async function acquireAccountLock(lockPath: string): Promise<() => Promise<void>> {
  const candidate = `${lockPath}.${randomUUID()}.tmp`;
  const identity = `${process.pid}\n${randomUUID()}`;
  try {
    await writeFile(candidate, identity, { mode: 0o600, flag: 'wx' });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await link(candidate, lockPath);
        return async () => {
          // Never remove a replacement lock belonging to a different transaction.
          if (await readFile(lockPath, 'utf8').catch(() => '') === identity) await unlink(lockPath);
        };
      } catch (error: any) {
        if (error.code !== 'EEXIST') throw error;
        // Serialize cleanup across processes, including concurrent startup after a crash.
        const cleanupPath = `${lockPath}.cleanup`;
        let cleanup = false;
        try {
          try { await link(candidate, cleanupPath); cleanup = true; }
          catch (e: any) {
            if (e.code !== 'EEXIST') throw e;
            if (await abandonedLock(cleanupPath)) await unlink(cleanupPath).catch(() => {});
            continue;
          }
          if (!await abandonedLock(lockPath)) break;
          await unlink(lockPath).catch((e: any) => { if (e.code !== 'ENOENT') throw e; });
          // Claim while holding the cleanup lock so another reaper cannot delete our new lock.
          await link(candidate, lockPath);
          return async () => {
            if (await readFile(lockPath, 'utf8').catch(() => '') === identity) await unlink(lockPath);
          };
        } finally { if (cleanup) await unlink(cleanupPath).catch(() => {}); }
      }
    }
    throw new Error('Another VoltaScribe process is updating the account. Try again shortly.');
  } finally { await unlink(candidate).catch(() => {}); }
}

async function abandonedLock(path: string) {
  try {
    const owner = Number((await readFile(path, 'utf8')).split('\n')[0]);
    if (Number.isSafeInteger(owner) && owner > 0) {
      try { process.kill(owner, 0); return false; }
      catch (error: any) { return error.code === 'ESRCH'; }
    }
    // Old versions briefly created an empty file before writing the PID. Give a
    // live initializer time to finish; malformed abandoned files recover on retry.
    return Date.now() - (await stat(path)).mtimeMs > 30_000;
  } catch (error: any) { if (error.code === 'ENOENT') return true; throw error; }
}

async function fileExists(path: string) {
  try { const file = await open(path, 'r'); await file.close(); return true; }
  catch (e: any) { if (e.code === 'ENOENT') return false; throw e; }
}
