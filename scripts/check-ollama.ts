import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const runner = join(root, '.local', 'ollama-runner');
await mkdir(runner, { recursive: true });
await writeFile(join(runner, 'package.json'), JSON.stringify({ name: pkg.name, version: pkg.version, main: join(root, 'scripts', 'check-ollama.cjs') }));
execFileSync(join(root, 'node_modules', 'electron', 'dist', 'electron.exe'), [runner], { stdio: 'inherit', windowsHide: true });
