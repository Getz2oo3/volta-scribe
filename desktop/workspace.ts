import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Optional, untracked checkout configuration. Installed builds never read it.
export function workspaceProfile(root: string): { dataRoot: string; devPort: number } | undefined {
  const file = join(root, '.local', 'workspace.json');
  if (!existsSync(file)) return undefined;
  const value = JSON.parse(readFileSync(file, 'utf8'));
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(value.profile ?? '') ||
      !Number.isInteger(value.devPort) || value.devPort < 1024 || value.devPort > 65535) {
    throw new Error('Invalid .local/workspace.json: use a simple profile name and a port from 1024 to 65535.');
  }
  return { dataRoot: join(root, '.local', value.profile), devPort: value.devPort };
}
