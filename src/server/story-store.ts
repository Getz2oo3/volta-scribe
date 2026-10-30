import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { validateStory } from '../story.ts';
import type { StorySnapshot, SavedStory, StorySummary } from '../story.ts';
import { schema } from '../editor/document.ts';
export class StoryError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
export class StoryStore {
  private db: DatabaseSync;
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000;');
    const version = (this.db.prepare('PRAGMA user_version').get() as any).user_version;
    if (version > 3) { this.db.close(); throw new Error('This story database needs a newer version of Simple RolePlay.'); }
    if (version < 1) this.transaction(() => this.db.exec(`
      CREATE TABLE stories(id TEXT PRIMARY KEY, title TEXT NOT NULL, revision INTEGER NOT NULL, updated INTEGER NOT NULL, words INTEGER NOT NULL, payload TEXT NOT NULL);
      CREATE TABLE revisions(story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE, revision INTEGER NOT NULL, updated INTEGER NOT NULL, label TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(story_id,revision));
      CREATE TABLE story_entities(story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE, id TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(story_id,id));
      CREATE TABLE source_references(story_id TEXT NOT NULL, entity_id TEXT NOT NULL, passage_id TEXT NOT NULL, quote TEXT NOT NULL, source_revision INTEGER NOT NULL, PRIMARY KEY(story_id,entity_id), FOREIGN KEY(story_id,entity_id) REFERENCES story_entities(story_id,id) ON DELETE CASCADE);
      PRAGMA user_version=1;
    `));
    if (version < 2) this.transaction(() => this.db.exec('ALTER TABLE stories ADD COLUMN deleted_at INTEGER; PRAGMA user_version=2;'));
    if (version < 3) this.transaction(() => {
      this.db.exec(`CREATE TABLE entity_aliases(story_id TEXT NOT NULL,entity_id TEXT NOT NULL,alias TEXT NOT NULL,FOREIGN KEY(story_id,entity_id) REFERENCES story_entities(story_id,id) ON DELETE CASCADE);
        CREATE INDEX aliases_by_name ON entity_aliases(story_id,alias COLLATE NOCASE);
        CREATE TABLE text_ranges(story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,id TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(story_id,id));
        CREATE TABLE occurrence_links(story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,anchor_id TEXT NOT NULL,entity_id TEXT,PRIMARY KEY(story_id,anchor_id));
        CREATE TABLE generation_records(story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,id TEXT NOT NULL,source_revision INTEGER NOT NULL,status TEXT NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(story_id,id));
        PRAGMA user_version=3;`);
      for (const row of this.db.prepare('SELECT id,revision,payload FROM stories').all() as any[]) this.writeIndexes(row.id, row.revision, validateStory(JSON.parse(row.payload)));
    });
  }
  private writeIndexes(id: string, revision: number, snapshot: StorySnapshot) {
    this.db.prepare('DELETE FROM story_entities WHERE story_id=?').run(id);
    for (const r of snapshot.references) {
      this.db.prepare('INSERT INTO story_entities VALUES(?,?,?,?,?)').run(id, r.id, r.kind, r.name, r.text);
      if (r.passageId) this.db.prepare('INSERT INTO source_references VALUES(?,?,?,?,?)').run(id, r.id, r.passageId, r.quote, revision);
      for (const alias of r.aliases ?? []) this.db.prepare('INSERT INTO entity_aliases VALUES(?,?,?)').run(id, r.id, alias);
    }
    this.db.prepare('DELETE FROM text_ranges WHERE story_id=?').run(id);
    for (const a of snapshot.editor.anchors ?? []) this.db.prepare('INSERT INTO text_ranges VALUES(?,?,?)').run(id, a.id, JSON.stringify(a));
    this.db.prepare('DELETE FROM occurrence_links WHERE story_id=?').run(id);
    for (const o of snapshot.editor.occurrences ?? []) this.db.prepare('INSERT INTO occurrence_links VALUES(?,?,?)').run(id, o.anchorId, o.entityId);
    this.db.prepare('DELETE FROM generation_records WHERE story_id=?').run(id);
    for (const g of snapshot.generations ?? []) this.db.prepare('INSERT INTO generation_records VALUES(?,?,?,?,?)').run(id, g.id, g.sourceRevision, g.status, JSON.stringify(g));
  }
  private transaction<T>(run: () => T): T { this.db.exec('BEGIN IMMEDIATE'); try { const result = run(); this.db.exec('COMMIT'); return result; } catch (error) { this.db.exec('ROLLBACK'); throw error; } }
  list(): StorySummary[] { return this.db.prepare('SELECT id,title,revision,updated,words FROM stories WHERE deleted_at IS NULL ORDER BY updated DESC').all() as unknown as StorySummary[]; }
  deleted(): StorySummary[] { return this.db.prepare('SELECT id,title,revision,updated,words FROM stories WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC').all() as unknown as StorySummary[]; }
  get(id: string): SavedStory {
    const row = this.db.prepare('SELECT id,revision,updated,payload,deleted_at FROM stories WHERE id=?').get(id) as any;
    if (!row) throw new StoryError(404, 'Story not found.');
    if (row.deleted_at !== null) throw new StoryError(410, 'This story was deleted. Restore it from Recently deleted in Stories, or save your open draft as a copy.');
    return { id: row.id, revision: row.revision, updated: row.updated, snapshot: validateStory(JSON.parse(row.payload)) };
  }
  history(id: string) { this.get(id); return this.db.prepare('SELECT revision,updated,label FROM revisions WHERE story_id=? ORDER BY revision DESC LIMIT 100').all(id); }
  revision(id: string, revision: number): StorySnapshot {
    this.get(id);
    const row = this.db.prepare('SELECT payload FROM revisions WHERE story_id=? AND revision=?').get(id, revision) as any;
    if (!row) throw new StoryError(404, 'That saved revision is unavailable.');
    return validateStory(JSON.parse(row.payload));
  }
  create(snapshot: unknown): SavedStory { return this.save(randomUUID(), 0, snapshot, 'Created'); }
  save(id: string, expected: number, input: unknown, label = 'Autosave'): SavedStory {
    const snapshot = validateStory(input); const payload = JSON.stringify(snapshot); const updated = Date.now();
    const document = schema.nodeFromJSON(snapshot.editor.doc); const prose = document.textBetween(0, document.content.size, ' ', '\n').trim(); const words = prose ? prose.split(/\s+/u).length : 0;
    return this.transaction(() => {
      const old = this.db.prepare('SELECT revision,payload,deleted_at FROM stories WHERE id=?').get(id) as any;
      if (old?.deleted_at != null) throw new StoryError(410, 'This story was deleted. Restore it from Recently deleted in Stories, or save your open draft as a copy.');
      if ((old?.revision ?? 0) !== expected || (!old && expected !== 0)) throw new StoryError(409, 'This story changed in another tab. Save your work as a copy, or reopen the saved story.');
      if (old?.payload === payload) return this.get(id);
      const revision = expected + 1;
      this.db.prepare('INSERT INTO stories(id,title,revision,updated,words,payload) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,revision=excluded.revision,updated=excluded.updated,words=excluded.words,payload=excluded.payload').run(id, snapshot.title, revision, updated, words, payload);
      this.db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?)').run(id, revision, updated, label, payload);
      this.db.prepare('DELETE FROM revisions WHERE story_id=? AND revision NOT IN (SELECT revision FROM revisions WHERE story_id=? ORDER BY revision DESC LIMIT 100)').run(id, id);
      this.writeIndexes(id, revision, snapshot);
      return { id, revision, updated, snapshot };
    });
  }
  restore(id: string, expected: number, revision: number) { return this.save(id, expected, this.revision(id, revision), `Restored revision ${revision}`); }
  delete(id: string, expected: number) {
    return this.transaction(() => {
      const story = this.get(id);
      if (story.revision !== expected) throw new StoryError(409, 'This story changed since you selected it. Select it again before deleting.');
      this.db.prepare('UPDATE stories SET deleted_at=? WHERE id=?').run(Date.now(), id);
      return { id };
    });
  }
  undelete(id: string, expected: number) {
    return this.transaction(() => {
      const row = this.db.prepare('SELECT revision,deleted_at FROM stories WHERE id=?').get(id) as any;
      if (!row || row.deleted_at == null) throw new StoryError(404, 'That deleted story is no longer available.');
      if (row.revision !== expected) throw new StoryError(409, 'This story changed. Refresh Stories and try again.');
      // Advance the version so a tab opened before deletion cannot overwrite the restored story.
      this.db.prepare('UPDATE stories SET deleted_at=NULL WHERE id=?').run(id);
      const snapshot = this.get(id).snapshot;
      const revision = expected + 1; const now = Date.now();
      this.db.prepare('UPDATE stories SET revision=?,updated=? WHERE id=?').run(revision, now, id);
      this.db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?)').run(id, revision, now, 'Restored deleted story', JSON.stringify(snapshot));
      this.db.prepare('DELETE FROM revisions WHERE story_id=? AND revision NOT IN (SELECT revision FROM revisions WHERE story_id=? ORDER BY revision DESC LIMIT 100)').run(id, id);
      return this.get(id);
    });
  }
  copy(id: string, expected: number) {
    const source = this.get(id);
    if (source.revision !== expected) throw new StoryError(409, 'This story changed. Select it again before copying.');
    return this.create({ ...source.snapshot, title: `${source.snapshot.title || 'Untitled story'} — copy`.slice(0, 120) });
  }
  export(id: string) {
    const snapshot = this.get(id).snapshot;
    const rows = this.db.prepare('SELECT updated,label,payload FROM revisions WHERE story_id=? ORDER BY revision DESC').all(id);
    const history: { updated: number; label: string; snapshot: StorySnapshot }[] = [];
    let bytes = Buffer.byteLength(JSON.stringify(snapshot)) + 1024;
    for (const row of rows as any[]) {
      const entry = { updated: row.updated, label: row.label, snapshot: JSON.parse(row.payload) };
      const size = Buffer.byteLength(JSON.stringify(entry)) + 1;
      if (bytes + size > 128 * 1024 * 1024) break;
      bytes += size; history.unshift(entry);
    }
    return { format: 'simple-roleplay-story', version: 1, snapshot, history, historyOmitted: rows.length - history.length };
  }
  import(bundle: any) {
    if (!bundle || bundle.format !== 'simple-roleplay-story' || bundle.version !== 1 || !Array.isArray(bundle.history) || bundle.history.length > 100) throw new StoryError(400, 'Choose a Simple RolePlay story backup.');
    const snapshot = validateStory(bundle.snapshot);
    const entries = bundle.history.map((r: any) => {
      if (!r || typeof r.label !== 'string' || r.label.length > 200 || !Number.isSafeInteger(r.updated) || r.updated < 0) throw new StoryError(400, 'Invalid backup history.');
      return { snapshot: validateStory(r.snapshot), label: r.label, updated: r.updated };
    });
    // Validate everything first; import is one atomic transaction and never overwrites a story.
    const id = randomUUID(); const now = Date.now(); const revision = entries.length + 1;
    return this.transaction(() => {
      const document = schema.nodeFromJSON(snapshot.editor.doc); const prose = document.textBetween(0, document.content.size, ' ', '\n').trim();
      this.db.prepare('INSERT INTO stories(id,title,revision,updated,words,payload) VALUES(?,?,?,?,?,?)').run(id, snapshot.title, revision, now, prose ? prose.split(/\s+/u).length : 0, JSON.stringify(snapshot));
      const insert = this.db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?)');
      entries.forEach((r: any, i: number) => insert.run(id, i + 1, r.updated, r.label, JSON.stringify(r.snapshot)));
      insert.run(id, revision, now, 'Imported backup', JSON.stringify(snapshot));
      this.db.prepare('DELETE FROM revisions WHERE story_id=? AND revision NOT IN (SELECT revision FROM revisions WHERE story_id=? ORDER BY revision DESC LIMIT 100)').run(id, id);
      this.writeIndexes(id, revision, snapshot);
      return { id, revision, updated: now, snapshot };
    });
  }
  close() { this.db.close(); }
}
