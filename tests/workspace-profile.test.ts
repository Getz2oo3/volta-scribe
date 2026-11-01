import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { workspaceProfile } from '../desktop/workspace.ts';

test('checkout profile is opt-in, stays local, and rejects unsafe configuration', () => {
  const root = mkdtempSync(join(tmpdir(), 'srp-workspace-'));
  try {
    assert.equal(workspaceProfile(root), undefined);
    mkdirSync(join(root, '.local'));
    const file = join(root, '.local', 'workspace.json');
    writeFileSync(file, JSON.stringify({ profile: 'ux-profile', devPort: 5175 }));
    assert.deepEqual(workspaceProfile(root), { dataRoot: join(root, '.local', 'ux-profile'), devPort: 5175 });
    for (const profile of ['../main', 'C:\\Users\\Admin', '', 'a/b']) {
      writeFileSync(file, JSON.stringify({ profile, devPort: 5175 }));
      assert.throws(() => workspaceProfile(root), /Invalid/);
    }
    for (const devPort of [0, 1023, 65536, 5175.5, '5175']) {
      writeFileSync(file, JSON.stringify({ profile: 'ux-profile', devPort }));
      assert.throws(() => workspaceProfile(root), /Invalid/);
    }
    writeFileSync(file, '{broken');
    assert.throws(() => workspaceProfile(root));
  } finally { rmSync(root, { recursive: true, force: true }); }
});
