import { build } from 'esbuild';
await build({ entryPoints: ['desktop/main.ts'], outfile: 'desktop-dist/main.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'], sourcemap: true });
await build({ entryPoints: ['desktop/preload.ts'], outfile: 'desktop-dist/preload.cjs', bundle: true, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'] });
await build({ entryPoints: ['desktop/service.ts'], outfile: 'desktop-dist/service.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node24', sourcemap: true });
console.log('Desktop shell, preload and local service built.');
