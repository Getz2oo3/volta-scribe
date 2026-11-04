/** Local form drafts are deliberately outside saved story records and AI context. */
export interface RecordDraft<T> { value: T; base: T | null; scroll: number; field: string; start: number | null; end: number | null; extra?: Record<string,string> }
export class RecordDrafts<T extends { id: string }> {
  private scope = '';
  private entries: Record<string, RecordDraft<T>> = {};
  private pending = false;
  private readError = '';
  private area: string;
  private story: () => string;
  private storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  private onError: (message: string) => void;
  constructor(area: string, story: () => string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, onError: (message: string) => void = () => {}) {
    this.area=area; this.story=story; this.storage=storage; this.onError=onError;
  }
  private key(scope = this.scope) { return `vs.form-drafts.v1.${this.area}.${scope}`; }
  private sync() {
    try { this.read(); this.readError = ''; }
    catch {
      this.readError = 'Saved form drafts could not be read. They remain on this device. Reload to retry before editing references.';
      if (!this.pending) { this.scope = this.story() || 'new'; this.entries = {}; }
      this.onError(this.readError);
    }
  }
  private read() {
    const scope = this.story() || 'new';
    if (scope === this.scope) { if (this.readError) throw new Error(this.readError); return; }
    if (this.scope === 'new' && scope !== 'new') {
      const existing = this.storage.getItem(this.key(scope));
      const saved = existing ? JSON.parse(existing) : {};
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Saved drafts could not be read.');
      const next = this.pending ? { ...saved, ...this.entries } : saved;
      if (this.pending && Object.keys(this.entries).length) {
        this.storage.setItem(this.key(scope), JSON.stringify(next));
        this.storage.removeItem(this.key());
      }
      this.entries = next; this.scope = scope; this.pending = false; return;
    }
    const raw = this.storage.getItem(this.key(scope));
    const entries = raw ? JSON.parse(raw) : {};
    if (!entries || typeof entries !== 'object' || Array.isArray(entries) || Object.values(entries).some((v: any) => !v?.value?.id || !('base' in v))) throw new Error('Saved form drafts could not be read. They have been retained on this device.');
    this.entries = entries; this.scope = scope; this.pending = false;
  }
  reset() { this.scope = ''; this.entries = {}; this.pending = false; this.readError = ''; }
  all() { this.sync(); return structuredClone(Object.values(this.entries)); }
  get(id: string) { this.sync(); return this.entries[id] ? structuredClone(this.entries[id]) : undefined; }
  put(entry: RecordDraft<T>) {
    this.sync();
    if (this.readError) throw new Error(this.readError);
    const previous = this.entries[entry.value.id];
    const next = structuredClone(entry);
    // Clicking navigation must not replace the last text cursor with a button.
    if (!next.field && previous) { next.field = previous.field; next.start = previous.start; next.end = previous.end; }
    this.entries[next.value.id] = next;
    this.pending = true;
    this.storage.setItem(this.key(), JSON.stringify(this.entries));
  }
  remove(id: string) { this.sync(); if (this.readError) throw new Error(this.readError); const next = { ...this.entries }; delete next[id]; this.storage.setItem(this.key(), JSON.stringify(next)); this.entries = next; }
  conflicts(id: string, saved?: T) { const draft = this.get(id); return !!draft && JSON.stringify(draft.base) !== JSON.stringify(saved ?? null); }
}

export function draftPosition(form: HTMLElement) {
  const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  const text = active && form.contains(active) && ['text', 'search', 'textarea'].includes(active.type);
  return { scroll: form.scrollTop, field: text ? active.id : '', start: text ? active.selectionStart : null, end: text ? active.selectionEnd : null };
}
export function restoreDraftPosition(form: HTMLElement, state: RecordDraft<unknown>) {
  requestAnimationFrame(() => {
    form.scrollTop = state.scroll;
    const field = document.getElementById(state.field) as HTMLInputElement | HTMLTextAreaElement | null;
    if (!field || !form.contains(field)) return;
    field.focus({ preventScroll: true });
    if (state.start !== null && state.end !== null && ['text', 'search', 'textarea'].includes(field.type)) field.setSelectionRange(state.start, state.end);
  });
}
