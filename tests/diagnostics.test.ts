import test from 'node:test';
import assert from 'node:assert/strict';
import { DiagnosticEvents, diagnosticArea, diagnosticReport } from '../src/diagnostics.ts';
import type { RuntimeDiagnostics, EditorDiagnostics, DiagnosticCode } from '../src/diagnostics.ts';
import { reportPayload } from '../src/bug-report.ts';
const runtime: RuntimeDiagnostics = { electron: '45.1.0', chromium: '1.2.3', node: '24.0.0', packaged: true, uptime_seconds: 60, main_memory_mb: 80, local_service: 'running', events: [] };
const editor: EditorDiagnostics = { storage: 'ready', connection_ready: true, model_selected: true, catalog_loading: false, available_models: 2, writing_active: false, automatic_handoff: true, handoff_paused: false, automatic_discovery: false, document_characters: 100, document_blocks: 2, theme: 'midnight', focus_mode: false, viewport_width: 1280, viewport_height: 900, pixel_ratio: 1 };

test('diagnostics rebuild known fields and never serialize extra story/account/log data', () => {
  const data = diagnosticReport({ ...runtime, profile: 'PRIVATE ACCOUNT', token: 'SECRET' } as RuntimeDiagnostics, { ...editor, manuscript: 'PRIVATE PROSE', path: 'PRIVATE PATH' } as EditorDiagnostics, [
    { code: 'http-failure', area: 'storage', time: new Date().toISOString(), count: 1, http_status: 500, message: 'PRIVATE EXCEPTION' } as any,
    { code: 'PRIVATE UNKNOWN CODE', area: 'application', time: new Date().toISOString(), count: 1 } as any,
  ]);
  assert.doesNotMatch(JSON.stringify(data), /PRIVATE|SECRET/);
  assert.equal(data.editor.recent_events.length, 1);
  assert.equal(data.editor.recent_events[0].http_status, 500);
  assert.equal(data.editor.document_characters, 100);
  assert.equal(data.runtime.local_service, 'running');
});

test('diagnostic buffer is bounded and coalesces repeated codes without raw exceptions', () => {
  const buffer = new DiagnosticEvents();
  buffer.record('http-failure', 'storage', 500); buffer.record('http-failure', 'storage', 500);
  assert.equal(buffer.snapshot()[0].count, 2);
  buffer.record('secret error message' as DiagnosticCode); assert.equal(buffer.snapshot().length, 1);
  for (let i = 0; i < 50; i++) buffer.record(i % 2 ? 'save-failed' : 'renderer-error');
  assert.equal(buffer.snapshot().length, 30);
  const copy = buffer.snapshot(); copy[0].count = 1000; assert.notEqual(buffer.snapshot()[0].count, 1000);
});

test('endpoint diagnostics classify operations without retaining paths, IDs or queries', () => {
  assert.equal(diagnosticArea('/api/stories/private-story-id'), 'storage');
  assert.equal(diagnosticArea('/api/auth/private-account-id'), 'connection');
  assert.equal(diagnosticArea('/api/discover'), 'discovery');
  assert.equal(diagnosticArea('/api/continue'), 'writing');
  assert.equal(diagnosticArea('/anything/private'), 'application');
});

test('application diagnostics are excluded until opted in and independent of model identifiers', () => {
  const diagnostics = diagnosticReport(runtime, editor, []);
  const draft = { title: 'Fixture', category: 'Bug', happened: 'Fixture issue', steps: '', expected: '', email: '', technical: false, model: false, website: '' };
  const info = { version: '0.0.0-fixture', build: 'fixture', builtAt: 'fixture', os: 'fixture', runtime };
  const model = { provider: 'PRIVATE PROVIDER', model: 'PRIVATE MODEL' };
  const omitted = reportPayload(draft, info, model, diagnostics);
  assert.equal(omitted.diagnostic_report, undefined); assert.equal(omitted.version, undefined);
  const included = reportPayload({ ...draft, technical: true }, info, model, diagnostics);
  assert.ok(included.diagnostic_report);
  assert.deepEqual(JSON.parse(included.diagnostic_report), diagnostics);
  assert.doesNotMatch(JSON.stringify(included), /PRIVATE PROVIDER|PRIVATE MODEL/);
});
