import type { RuntimeDiagnostics, diagnosticReport } from './diagnostics.ts';
export type DiagnosticReport = ReturnType<typeof diagnosticReport>;
// The key identifies a public submission form. It is not an email credential.
export const reporting = {
  endpoint: 'https://api.web3forms.com/submit',
  publicKey: '6a87a5ae-b292-4070-ae8d-8d3851a2e284',
  contact: 'hyperdoughnutlabs@protonmail.com',
  privacy: 'https://web3forms.com/privacy',
} as const;
export interface AppInfo { version: string; build: string; builtAt: string; os: string; runtime?: RuntimeDiagnostics }
export const reportCategories = ['Bug', 'Performance', 'AI Connection', 'Editor', 'Continuity/Discovery', 'Other'] as const;
export interface ReportDraft {
  title: string; category: string; happened: string; steps: string; expected: string; email: string;
  technical: boolean; model: boolean; website: string;
}
export interface ModelInfo { provider: string; model: string }
type TechnicalDetails = Partial<Record<'version' | 'build' | 'build_date' | 'os' | 'ai_provider' | 'ai_model' | 'diagnostic_report', string>>;
function field(value: unknown, maximum: number, name: string, required = false) {
  if (typeof value !== 'string' || value.length > maximum) throw new Error(`${name} is too long or invalid.`);
  const text = value.trim();
  if (required && !text) throw new Error(`Please enter ${name.toLowerCase()}.`);
  return text;
}
export function technicalDetails(draft: Pick<ReportDraft, 'technical' | 'model'>, info: AppInfo, model: ModelInfo, diagnostics?: DiagnosticReport) {
  const result: TechnicalDetails = {};
  if (draft.technical) {
    result.version = field(info.version, 80, 'Version');
    result.build = field(info.build, 160, 'Build');
    result.build_date = field(info.builtAt, 80, 'Build date');
    result.os = field(info.os, 160, 'Operating system');
    if (diagnostics) result.diagnostic_report = JSON.stringify(diagnostics, null, 2);
  }
  if (draft.model) {
    result.ai_provider = field(model.provider, 80, 'Provider');
    result.ai_model = field(model.model, 300, 'Model');
  }
  return result;
}
export function reportPayload(draft: ReportDraft, info: AppInfo, model: ModelInfo, diagnostics?: DiagnosticReport) {
  if (draft.website) throw new Error('The report could not be submitted.');
  const title = field(draft.title, 120, 'Issue title', true);
  if (!reportCategories.some(category => category === draft.category)) throw new Error('Please choose a category.');
  const email = field(draft.email, 254, 'Contact email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please check your contact email.');
  // Deliberately enumerate fields. Never spread editor state, account profiles or logs.
  return {
    access_key: reporting.publicKey, subject: `Simple RolePlay · ${title}`,
    from_name: 'Simple RolePlay Bug Reports', botcheck: false,
    issue_title: title, category: draft.category,
    what_happened: field(draft.happened, 8000, 'What happened', true),
    steps_to_reproduce: field(draft.steps, 4000, 'Steps to reproduce'),
    expected_behavior: field(draft.expected, 2000, 'Expected behavior'),
    ...(email ? { email } : {}), ...technicalDetails(draft, info, model, diagnostics),
  };
}
export type ReportPayload = ReturnType<typeof reportPayload>;
export class ReportSender {
  private busy = false;
  private lastAttempt = -Infinity;
  private request: typeof fetch;
  private now: () => number;
  private timeoutMs: number;
  constructor(request: typeof fetch = globalThis.fetch.bind(globalThis), now = () => Date.now(), timeoutMs = 20000) {
    this.request = request; this.now = now; this.timeoutMs = timeoutMs;
  }
  async send(payload: ReportPayload) {
    if (this.busy) throw new Error('A report is already being submitted.');
    if (this.now() - this.lastAttempt < 30000) throw new Error('Please wait 30 seconds between submission attempts. Your draft is still here.');
    this.busy = true; this.lastAttempt = this.now();
    try {
      const response = await this.request(reporting.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload), credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (response.status === 429) throw new Error('The reporting service is busy or its submission allowance has been reached. Please try later. Your draft is still here.');
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok || !result || typeof result !== 'object' || !('success' in result) || result.success !== true) {
        throw new Error('The reporting service did not confirm receipt. Your draft is still here; retrying could send a duplicate.');
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('The reporting service')) throw error;
      throw new Error('Could not confirm delivery. Check your connection and try later. Your draft is still here; retrying could send a duplicate.');
    } finally { this.busy = false; }
  }
}
export function versionInformation(info: AppInfo) {
  return `Simple RolePlay ${info.version}\nBuild: ${info.build}\nBuild date (UTC): ${info.builtAt}\nOS: ${info.os}`;
}
