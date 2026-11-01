import type { StorySnapshot, SavedStory } from './story.ts';

export class SaveError extends Error { status: number; constructor(message: string, status: number) { super(message); this.status = status; } }
export async function storyRequest(path: string, body?: unknown) {
  // Explicit archival operations may validate/compact up to 100 large revisions.
  // Ordinary autosaves retain their short deadline and recovery behavior.
  const timeout=path==='/import'||path.endsWith('/export')?120000:20000;
  const response = await fetch(`/api/stories${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-SRP-Request': 'studio', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
  const data = await response.json();
  if (!response.ok) throw new SaveError(data.error || 'Local story storage is unavailable.', response.status);
  return data;
}
/** One in-flight save, monotonic revisions, and no stale response can clear newer edits. */
export class Autosave {
  id = ''; revision = 0;
  private edited = 0; private saved = 0; private busy?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>; private firstEdit = 0;
  error = '';
  private read: () => StorySnapshot;
  private status: (text: string, failed: boolean) => void;
  private request: typeof storyRequest;
  private opened: (id: string) => void;
  constructor(read: () => StorySnapshot, status: (text: string, failed: boolean) => void,
    request: typeof storyRequest = storyRequest, opened: (id: string) => void = () => {}) {
    this.read = read; this.status = status; this.request = request; this.opened = opened;
  }
  get dirty() { return this.edited !== this.saved; }
  adopt(story: SavedStory) {
    if (this.busy) throw new Error('Wait for the pending save before switching stories.');
    clearTimeout(this.timer); this.id = story.id; this.revision = story.revision; this.edited = this.saved = 0; this.firstEdit = 0; this.error = '';
    this.opened(this.id); this.status('Saved on this device', false);
  }
  blank() {
    if (this.busy) throw new Error('Wait for the pending save before creating a story.');
    clearTimeout(this.timer); this.id = ''; this.revision = 0; this.edited = this.saved = 0; this.firstEdit = 0; this.error = '';
    this.status('Ready · saves as you write', false);
  }
  changed() {
    this.edited++; if (!this.firstEdit) this.firstEdit = Date.now();
    if (this.error) return;
    this.status('Unsaved changes…', false); clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.flush().catch(() => {}); }, Math.min(700, Math.max(0, 2000 - (Date.now() - this.firstEdit))));
  }
  async flush() {
    clearTimeout(this.timer);
    if (this.busy) return this.busy;
    this.busy = (async () => {
      while (this.dirty) {
        try {
          if (this.error) throw new Error(this.error);
          const version = this.edited; const snapshot = this.read(); this.status('Saving…', false);
          const result: SavedStory = await this.request(this.id ? `/${this.id}` : '', this.id ? { revision: this.revision, snapshot } : snapshot);
          this.id = result.id; this.revision = result.revision; this.saved = version; this.firstEdit = 0;
          this.opened(this.id); this.status(this.dirty ? 'Unsaved changes…' : 'Saved on this device', false);
        } catch (error) {
          this.error = error instanceof Error ? error.message : 'Saving failed. Your open writing is still here.';
          this.status(this.error, true); throw error;
        }
      }
    })();
    try { await this.busy; } finally { this.busy = undefined; }
  }
  async retry() { this.error = ''; await this.flush(); }
  async copy() {
    if (this.busy) { try { await this.busy; } catch { /* Preserve a failed save as a new story. */ } }
    this.id = ''; this.revision = 0; this.error = ''; this.edited++; await this.flush();
  }
}
