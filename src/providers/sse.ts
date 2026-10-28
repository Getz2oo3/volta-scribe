import { ProviderError } from './types.ts';

/** Decode network boundaries independently of UTF-8, SSE line and event boundaries. */
export async function* readSSE(body: ReadableStream<Uint8Array>, signal: AbortSignal): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let data: string[] = [];
  let size = 0;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    while (!signal.aborted) {
      const chunk = await reader.read();
      if (signal.aborted) return;
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      if (buffer.length > 1_048_576) throw new ProviderError('invalid_stream', 'The provider sent an oversized stream event.');
      let end: number;
      while ((end = buffer.search(/[\r\n]/)) !== -1) {
        // A CR at the end of a chunk may be the first half of CRLF.
        if (buffer[end] === '\r' && end === buffer.length - 1 && !chunk.done) break;
        const line = buffer.slice(0, end);
        const delimiter = buffer[end] === '\r' && buffer[end + 1] === '\n' ? 2 : 1;
        buffer = buffer.slice(end + delimiter);
        if (!line) {
          if (data.length) yield data.join('\n');
          data = []; size = 0;
        } else if (line.startsWith('data:')) {
          const value = line.slice(5).replace(/^ /, '');
          size += value.length;
          if (size > 1_048_576) throw new ProviderError('invalid_stream', 'The provider sent an oversized stream event.');
          data.push(value);
        }
      }
      // An unterminated event is intentionally discarded. Adapters require a terminal event.
      if (chunk.done) return;
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
