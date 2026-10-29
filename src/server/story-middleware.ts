import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { StoryStore, StoryError } from './story-store.ts';
import { allowedRequest, developmentAccess } from './access.ts';
import type { LocalAccess } from './access.ts';

export function createStoryMiddleware(file = resolve('.local/stories/stories.sqlite'), access: LocalAccess = developmentAccess) {
  let store: StoryStore | undefined;
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split('?')[0] ?? '';
    if (!path.startsWith('/api/stories')) { next(); return; }
    res.setHeader('Cache-Control', 'no-store');
    if (!allowedRequest(req, access)) { res.writeHead(403).end(); return; }
    const json = (code: number, value: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)); };
    try {
      store ??= new StoryStore(file);
      if (req.method === 'GET' && path === '/api/stories/deleted') { json(200, store.deleted()); return; }
      const route = /^\/api\/stories(?:\/([a-f0-9-]{36})(?:\/(history|export|restore|revision|delete|undelete|copy)(?:\/(\d+))?)?)?$/.exec(path);
      if (req.method === 'GET' && route) {
        const [, id, action, version] = route;
        if (!id) json(200, store.list());
        else if (action === 'history') json(200, store.history(id));
        else if (action === 'export') json(200, store.export(id));
        else if (action === 'revision' && version) json(200, store.revision(id, Number(version)));
        else if (!action) json(200, store.get(id));
        else json(404, { error: 'Unknown story operation.' });
        return;
      }
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) { json(405, { error: 'Expected a JSON POST.' }); return; }
      const chunks: Buffer[] = []; let size = 0;
      const limit = path === '/api/stories/import' ? 128 : 32;
      for await (const chunk of req) { size += chunk.length; if (size > limit * 1024 * 1024) { json(413, { error: `Story data exceeds the ${limit} MB request limit.` }); return; } chunks.push(Buffer.from(chunk)); }
      let data: any;
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new StoryError(400, 'Invalid story data.'); }
      if (path === '/api/stories/import') { json(201, store.import(data)); return; }
      if (!route) { json(404, { error: 'Unknown story operation.' }); return; }
      const [, id, action] = route;
      if (!id) { json(201, store.create(data)); return; }
      if (!Number.isSafeInteger(data?.revision) || data.revision < 1) throw new StoryError(400, 'Invalid saved revision.');
      if (action === 'restore' && Number.isSafeInteger(data.target)) json(200, store.restore(id, data.revision, data.target));
      else if (action === 'delete') json(200, store.delete(id, data.revision));
      else if (action === 'undelete') json(200, store.undelete(id, data.revision));
      else if (action === 'copy') json(201, store.copy(id, data.revision));
      else if (!action) json(200, store.save(id, data.revision, data.snapshot));
      else json(404, { error: 'Unknown story operation.' });
    } catch (error) {
      const databaseFailure = error instanceof Error && /SQLITE|database|disk|readonly/i.test(error.message);
      json(error instanceof StoryError ? error.status : databaseFailure ? 503 : 400, { error: error instanceof StoryError ? error.message : databaseFailure ? 'Local storage is unavailable. Your open writing is still here; retry saving or download a backup.' : 'This story could not be read or saved. Its format may be invalid or newer than this app.' });
    }
  };
  middleware.dispose = () => store?.close();
  return middleware;
}
