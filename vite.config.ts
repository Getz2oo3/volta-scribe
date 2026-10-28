import { defineConfig } from 'vite';
import { createProviderMiddleware } from './src/server/provider-middleware.ts';

export default defineConfig({
  plugins: [{ name: 'local-provider-spike', configureServer(server) { const bridge = createProviderMiddleware(); server.middlewares.use(bridge); server.httpServer?.once('close', () => bridge.dispose()); } }],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, fs: { deny: ['.env', '.env.*', '**/.git/**', '**/.local/**', '**/*.{crt,pem,key}'] } },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
