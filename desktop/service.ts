import { startRuntime } from '../src/server/runtime.ts';
const parent = (process as unknown as { parentPort: { postMessage: (data: unknown) => void; on: (name: string, fn: (event: { data: unknown }) => void) => void } }).parentPort;
try {
  const runtime = await startRuntime(process.env.SRP_DESKTOP_DATA!, process.env.SRP_DESKTOP_TOKEN!);
  parent.postMessage({ ready: runtime.url });
  parent.on('message', event => { if (event.data === 'shutdown') void runtime.close().finally(() => process.exit(0)); });
} catch { parent.postMessage({ error: 'The local writing service could not start.' }); process.exit(1); }
