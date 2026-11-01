import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
let id = 'source-build';
try {
  id = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { encoding: 'utf8', windowsHide: true }).trim();
  if (execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8', windowsHide: true }).trim()) id += '-modified';
} catch { /* Source archives may not include Git metadata. */ }
const metadata = { id, date: new Date().toISOString() };
await build({ entryPoints: ['desktop/main.ts'], outfile: 'desktop-dist/main.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'], sourcemap: true, define: { __SRP_BUILD__: JSON.stringify(metadata) } });
await build({ entryPoints: ['desktop/preload.ts'], outfile: 'desktop-dist/preload.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'] });
// The LM Studio SDK includes CommonJS dependencies (os, ws). Bundled ESM must
// supply Node's real require; otherwise counting silently falls back in releases.
await build({ entryPoints: ['desktop/service.ts'], outfile: 'desktop-dist/service.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node24', sourcemap: true,
  banner: { js: "import { createRequire as srpCreateRequire } from 'node:module'; const require = srpCreateRequire(import.meta.url);" } });
console.log('Desktop shell, preload and local service built.');
