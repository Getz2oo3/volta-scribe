import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = process.cwd(), runner = join(root, '.local', 'design-check-runner');
await mkdir(runner, { recursive: true });
await writeFile(join(runner, 'package.json'), JSON.stringify({ name: 'srp-design-check', version: '1.0.0', main: join(root, 'scripts', 'check-design.cjs') }));
execFileSync(join(root, 'node_modules', 'electron', 'dist', 'electron.exe'), [runner], { stdio: 'inherit', windowsHide: true });
const result = JSON.parse(await readFile(join(root, '.local', 'design-evidence', 'results.json'), 'utf8'));
execFileSync(join(root, 'node_modules', 'electron', 'dist', 'electron.exe'), [runner, '--restore-profile', result.profile], { stdio: 'inherit', windowsHide: true });
