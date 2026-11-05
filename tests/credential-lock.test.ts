import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, rm, utimes, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { acquireAccountLock } from '../src/server/credential-store.ts';

async function fixture(t: any) {
  const directory = await mkdtemp(join(tmpdir(), 'vs-lock-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return { directory, path: join(directory, 'session.lock') };
}
test('credential lock publishes an owner, excludes competing transactions and releases cleanly', async t => {
  const { directory, path } = await fixture(t);
  const release = await acquireAccountLock(path);
  assert.equal(Number((await readFile(path, 'utf8')).split('\n')[0]), process.pid);
  await assert.rejects(acquireAccountLock(path), /Another VoltaScribe/);
  await release();
  const nextRelease = await acquireAccountLock(path);
  await release(); // A delayed duplicate release must not delete a replacement.
  await assert.rejects(acquireAccountLock(path), /Another VoltaScribe/);
  await nextRelease();
  assert.deepEqual(await readdir(directory), []);
});
test('concurrent recovery attempts grant only one credential transaction access', async t => {
  const { path } = await fixture(t);
  await writeFile(path, '');
  const past = new Date(Date.now() - 60_000); await utimes(path, past, past);
  const attempts = await Promise.allSettled(Array.from({ length: 8 }, () => acquireAccountLock(path)));
  const owners = attempts.filter(result => result.status === 'fulfilled');
  assert.equal(owners.length, 1);
  await owners[0].value();
});
test('abandoned empty and malformed legacy locks recover, without touching credentials', async t => {
  const { directory, path } = await fixture(t);
  const accounts = join(directory, 'accounts.dpapi');
  await writeFile(accounts, 'untouched encrypted account fixture');
  for (const value of ['', 'invalid owner']) {
    await writeFile(path, value);
    const past = new Date(Date.now() - 60_000); await utimes(path, past, past);
    await (await acquireAccountLock(path))();
    await assert.rejects(access(path));
  }
  assert.equal(await readFile(accounts, 'utf8'), 'untouched encrypted account fixture');
});
test('fresh empty locks and live legacy owners are not stolen', async t => {
  const { path } = await fixture(t);
  await writeFile(path, '');
  await assert.rejects(acquireAccountLock(path), /Another VoltaScribe/);
  await writeFile(path, String(process.pid));
  const past = new Date(Date.now() - 60_000); await utimes(path, past, past);
  await assert.rejects(acquireAccountLock(path), /Another VoltaScribe/);
  assert.equal(await readFile(path, 'utf8'), String(process.pid));
});
test('dead owners and interrupted cleanup recover on restart', async t => {
  const { path } = await fixture(t);
  const child = spawnSync(process.execPath, ['-e', 'process.exit(0)']);
  assert.equal(child.status, 0);
  await writeFile(path, String(child.pid));
  await writeFile(`${path}.cleanup`, String(child.pid));
  await (await acquireAccountLock(path))();
  await assert.rejects(access(path));
  await assert.rejects(access(`${path}.cleanup`));
});
