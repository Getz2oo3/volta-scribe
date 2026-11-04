import { defineConfig } from 'vite';
import { createProviderMiddleware } from './src/server/provider-middleware.ts';
import { createStoryMiddleware } from './src/server/story-middleware.ts';

export default defineConfig({
  build: { rollupOptions: { input: { studio: 'index.html', proposal: 'proposal.html' } } },
  plugins: [{ name: 'local-studio', configureServer(server) { const stories = createStoryMiddleware(); const bridge = createProviderMiddleware(); server.middlewares.use(stories); server.middlewares.use(bridge); server.httpServer?.once('close', () => { bridge.dispose(); stories.dispose(); }); } }],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, watch: { ignored: ['**/release/**', '**/desktop-dist/**', '**/.local/**'] }, fs: { deny: ['.env', '.env.*', '**/.git/**', '**/.local/**', '**/release/**', '**/*.{crt,pem,key}'] } },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
