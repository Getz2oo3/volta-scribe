// Structured diagnostic codes only. Never accept exception messages, stack traces,
// URLs, paths, request bodies, story identifiers, or account details here.
const codes = ['http-failure', 'service-unavailable', 'renderer-error', 'unhandled-rejection', 'model-list-failed', 'continuation-failed', 'revision-failed', 'save-failed'] as const;
const areas = ['storage', 'connection', 'writing', 'discovery', 'context', 'application'] as const;
export type DiagnosticCode = typeof codes[number];
export type DiagnosticArea = typeof areas[number];
export interface DiagnosticEvent { code: DiagnosticCode; area: DiagnosticArea; time: string; count: number; http_status?: number }
export class DiagnosticEvents {
  private events: DiagnosticEvent[] = [];
  record(code: DiagnosticCode, area: DiagnosticArea = 'application', httpStatus?: number) {
    if (!codes.includes(code) || !areas.includes(area)) return;
    const status = Number.isInteger(httpStatus) && httpStatus! >= 400 && httpStatus! <= 599 ? httpStatus : undefined;
    const last = this.events.at(-1);
    if (last?.code === code && last.area === area && last.http_status === status) { last.count++; last.time = new Date().toISOString(); return; }
    this.events.push({ code, area, time: new Date().toISOString(), count: 1, ...(status ? { http_status: status } : {}) });
    this.events = this.events.slice(-30);
  }
  snapshot() { return this.events.map(event => ({ ...event })); }
}
export const rendererDiagnostics = new DiagnosticEvents();
export function diagnosticArea(path: string): DiagnosticArea {
  if (path.startsWith('/api/stories')) return 'storage';
  if (path.startsWith('/api/auth') || path.startsWith('/api/connections') || path === '/api/models') return 'connection';
  if (path.includes('discover')) return 'discovery';
  if (path.includes('context') || path.includes('token')) return 'context';
  if (path.includes('continue') || path.includes('revise')) return 'writing';
  return 'application';
}
export interface RuntimeDiagnostics {
  electron: string; chromium: string; node: string; packaged: boolean;
  uptime_seconds: number; main_memory_mb: number; local_service: 'running' | 'stopped';
  events: DiagnosticEvent[];
}
export interface EditorDiagnostics {
  storage: 'initializing' | 'save-error' | 'unsaved-changes' | 'ready';
  connection_ready: boolean; model_selected: boolean; catalog_loading: boolean; available_models: number;
  writing_active: boolean; automatic_handoff: boolean; handoff_paused: boolean; automatic_discovery: boolean;
  document_characters: number; document_blocks: number;
  theme: 'midnight' | 'paper'; focus_mode: boolean;
  viewport_width: number; viewport_height: number; pixel_ratio: number;
}
const count = (value: number) => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
const version = (value: string) => /^[\w.+-]{1,80}$/.test(value) ? value : 'unavailable';
function events(source: DiagnosticEvent[] = []) {
  return source.slice(-30).filter(e => codes.includes(e.code) && areas.includes(e.area)).map(e => ({
    code: e.code, area: e.area, time: /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(e.time) ? e.time : 'unavailable', count: count(e.count),
    ...(Number.isInteger(e.http_status) && e.http_status! >= 400 && e.http_status! <= 599 ? { http_status: e.http_status } : {}),
  }));
}
export function diagnosticReport(runtime: RuntimeDiagnostics | undefined, editor: EditorDiagnostics, recent: DiagnosticEvent[]) {
  // Rebuild both sections instead of serializing objects supplied by the application.
  return {
    schema: 1,
    runtime: runtime ? {
      electron: version(runtime.electron), chromium: version(runtime.chromium), node: version(runtime.node), packaged: runtime.packaged === true,
      uptime_seconds: count(runtime.uptime_seconds), main_memory_mb: count(runtime.main_memory_mb),
      local_service: runtime.local_service === 'running' ? 'running' : 'stopped', recent_events: events(runtime.events),
    } : { status: 'unavailable' },
    editor: {
      storage: ['initializing', 'save-error', 'unsaved-changes', 'ready'].includes(editor.storage) ? editor.storage : 'initializing',
      connection_ready: editor.connection_ready === true, model_selected: editor.model_selected === true, catalog_loading: editor.catalog_loading === true, available_models: count(editor.available_models),
      writing_active: editor.writing_active === true, automatic_handoff: editor.automatic_handoff === true, handoff_paused: editor.handoff_paused === true, automatic_discovery: editor.automatic_discovery === true,
      document_characters: count(editor.document_characters), document_blocks: count(editor.document_blocks),
      theme: editor.theme === 'paper' ? 'paper' : 'midnight', focus_mode: editor.focus_mode === true,
      viewport_width: count(editor.viewport_width), viewport_height: count(editor.viewport_height), pixel_ratio: Number.isFinite(editor.pixel_ratio) ? Math.round(editor.pixel_ratio * 100) / 100 : 1,
      recent_events: events(recent),
    },
  };
}
