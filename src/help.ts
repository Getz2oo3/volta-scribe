import { betaVersion } from './version.ts';
import sharedNib from './proposal/shared-nib.svg?raw';
import { reporting, reportCategories, reportPayload, technicalDetails, versionInformation, ReportSender } from './bug-report.ts';
import type { AppInfo, ModelInfo, ReportDraft } from './bug-report.ts';
import { diagnosticReport, rendererDiagnostics } from './diagnostics.ts';
import type { EditorDiagnostics } from './diagnostics.ts';

const markup = `
<dialog id="about-studio" class="studio-dialog help-dialog" aria-labelledby="about-title">
  <header><div><p class="eyebrow">HyperDoughnut Labs</p><h2 id="about-title">VoltaScribe</h2><p class="small">${betaVersion} · Public preview</p></div><button type="button" data-help-close aria-label="Close About">×</button></header>
  <div class="dialog-body">
    <div class="about-nib" aria-hidden="true">${sharedNib.replaceAll('shared-nib-cutout','about-nib-cutout')}</div>
    <p class="help-tagline">A collaborative writing studio</p>
    <p>VoltaScribe is a desktop writing application for collaborative storytelling between human writers and AI writing partners. Create, edit, organize, and continue manuscripts with or without an AI connection.</p>
    <section class="help-version" aria-label="Application version"><pre id="help-version">Loading version information…</pre><button type="button" id="help-copy">Copy Version Information</button><span id="help-copy-status" role="status"></span></section>
    <h3>Created by HyperDoughnut Labs</h3>
    <p>Independently developed, with AI-assisted software implementation, to make collaborative storytelling feel like writing a story.</p>
    <p>Developer contact: <span class="help-contact">${reporting.contact}</span></p>
    <details><summary>Privacy · Your Stories, Your Choices</summary>
      <p>Your manuscripts, story references, continuity information, revision history, and preferences are stored on your device. This is local storage, not a cloud backup. Maintain independent backups of important work.</p>
      <p>Writing and editing requests send manuscript excerpts, instructions, and relevant story context to your selected AI provider or endpoint. Story Discovery sends excerpts to its separately selected analysis connection; automatic discovery does this while enabled. Context measurement may also send prepared context to a supported provider's token-counting endpoint.</p>
      <p>A local model running on your computer can process these requests locally. A remote endpoint receives them remotely. Model discovery, account sign-in, and token refresh can make network requests. Providers process information under their own terms and privacy policies. VoltaScribe is independent of those providers.</p>
      <p>Saved credentials are kept separately from stories. On Windows, saved API credentials and account tokens use Windows protection tied to your OS account. Story files and exports are not encrypted by VoltaScribe.</p>
      <p>VoltaScribe does not include automatic usage analytics or crash-report uploads. Bug reporting is voluntary. Reports contain your entered fields and only the technical details you opt to share. Manuscripts, screenshots, writing histories, generation context, logs, account tokens, and API keys are never attached automatically.</p>
      <p>Reports are sent over HTTPS through Web3Forms to ${reporting.contact}. Web3Forms also processes connection information such as IP addresses and browser information, and may use spam-screening providers. Its policy permits submission retention for up to three years. Do not include private story text or credentials in your report. Contact HyperDoughnut Labs about a report at the address above.</p>
      <button type="button" class="help-privacy-link">Web3Forms Privacy Policy ↗</button>
    </details>
    <details><summary>Terms &amp; Support</summary>
      <p>VoltaScribe is provided free of charge as a writing and creative collaboration tool. You retain ownership of your original writing. HyperDoughnut Labs does not claim ownership of manuscripts you write or import. You are responsible for the content you create, import, and distribute.</p>
      <p>AI output can be inaccurate, inconsistent, incomplete, or unsuitable. Review generated material before relying on or publishing it. External AI services remain subject to their own terms, policies, restrictions, and charges.</p>
      <p>Support is strictly best effort. Bug reports are welcomed and considered for possible fixes; responses, fixes, and resolution timelines are not guaranteed.</p>
      <p>The application is provided without warranties to the extent permitted by applicable law. Keep independent backups of important work.</p>
      <p>The source code remains private. Free access does not grant permission to redistribute the installer or source code. Those permissions remain reserved unless explicitly granted by HyperDoughnut Labs.</p>
    </details>
  </div><footer><button type="button" data-help-close class="primary">Done</button></footer>
</dialog>
<dialog id="report-studio" class="studio-dialog help-dialog" aria-labelledby="report-title">
  <header><div><p class="eyebrow">Help improve the studio</p><h2 id="report-title">Submit Bug Report</h2></div><button type="button" data-help-close aria-label="Close Bug Report">×</button></header>
  <form id="report-form">
    <div class="dialog-body">
      <p class="small">Sent to HyperDoughnut Labs through Web3Forms. Reports are welcome; a response or fix is not guaranteed. Your draft is kept while this app session remains open.</p>
      <div class="report-grid"><div><label for="report-issue">Issue title <span class="small">(required)</span></label><input id="report-issue" name="issue" required maxlength="120" autocomplete="off"></div><div><label for="report-category">Category</label><select id="report-category">${reportCategories.map(c => `<option>${c}</option>`).join('')}</select></div></div>
      <label for="report-happened">What happened? <span class="small">(required)</span></label><textarea id="report-happened" required maxlength="8000" rows="4" placeholder="Describe the problem without including private writing or credentials."></textarea>
      <details id="report-extra"><summary>More Detail <span class="small">· optional</span></summary>
        <label for="report-steps">Steps to reproduce</label><textarea id="report-steps" maxlength="4000" rows="3"></textarea>
        <label for="report-expected">What did you expect to happen?</label><textarea id="report-expected" maxlength="2000" rows="2"></textarea>
        <label for="report-email">Contact email <span class="small">· optional, for follow-up</span></label><input id="report-email" type="email" maxlength="254" autocomplete="email">
      </details>
      <section class="report-sharing" aria-labelledby="report-sharing-title"><h3 id="report-sharing-title">What You Share</h3>
        <label class="report-check"><input id="report-technical" type="checkbox">Include application diagnostic report</label>
        <p class="small">Version, runtime, storage/connection status, editor size and display settings, and recent error codes. No raw error messages, private paths, or story content.</p>
        <label class="report-check"><input id="report-model" type="checkbox">Include selected AI provider and model</label>
        <p class="small">Exact technical information to be submitted:</p><pre id="report-preview">None. Only the fields you enter will be submitted.</pre>
        <p class="small">No story text, screenshots, accounts, credentials, or logs are attached automatically. Web3Forms receives your report and connection information, including your IP address. <button type="button" class="help-privacy-link inline-link">Privacy Policy ↗</button></p>
      </section>
      <div class="report-trap" aria-hidden="true"><label for="report-website">Leave blank</label><input id="report-website" tabindex="-1" autocomplete="off"></div>
    </div>
    <footer><p id="report-status" role="status" aria-live="polite"></p><div class="report-footer-actions"><button type="button" data-help-close id="report-cancel">Cancel</button><button type="submit" class="primary" id="report-send">Submit Report</button><button type="button" class="primary" id="report-new" hidden>New Report</button></div></footer>
  </form>
</dialog>`;

export function setupHelp(selectedModel: () => ModelInfo, editorState: () => EditorDiagnostics) {
  if (!window.desktop) return;
  document.body.insertAdjacentHTML('beforeend', markup);
  const node = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const about = node<HTMLDialogElement>('about-studio'); const report = node<HTMLDialogElement>('report-studio');
  const form = node<HTMLFormElement>('report-form'); const send = node<HTMLButtonElement>('report-send');
  const sender = new ReportSender(); let info: AppInfo | undefined; let sending = false; let sent = false;
  let diagnostics: ReturnType<typeof diagnosticReport> | undefined;
  let model: ModelInfo = { provider: 'Not selected', model: 'Not selected' };
  let focusBefore: HTMLElement | null = null;
  window.addEventListener('error', () => rendererDiagnostics.record('renderer-error'));
  window.addEventListener('unhandledrejection', () => rendererDiagnostics.record('unhandled-rejection'));
  function draft(): ReportDraft {
    const value = (id: string) => node<HTMLInputElement>(`report-${id}`).value;
    return { title: value('issue'), category: value('category'), happened: value('happened'), steps: value('steps'), expected: value('expected'), email: value('email'), website: value('website'), technical: node<HTMLInputElement>('report-technical').checked, model: node<HTMLInputElement>('report-model').checked };
  }
  function preview() {
    if (sent || sending) return;
    model = node<HTMLInputElement>('report-model').checked ? selectedModel() : { provider: '', model: '' };
    diagnostics = info && node<HTMLInputElement>('report-technical').checked ? diagnosticReport(info.runtime, editorState(), rendererDiagnostics.snapshot()) : undefined;
    const details = info ? technicalDetails(draft(), info, model, diagnostics) : {};
    node('report-preview').textContent = Object.keys(details).length ? JSON.stringify({ ...details, ...(diagnostics ? { diagnostic_report: diagnostics } : {}) }, null, 2) : 'None. Only the fields you enter will be submitted.';
  }
  for (const dialog of [about, report]) {
    dialog.querySelectorAll<HTMLButtonElement>('[data-help-close]').forEach(button => button.onclick = () => { if (!sending) dialog.close(); });
    dialog.addEventListener('cancel', event => { if (sending) event.preventDefault(); });
    dialog.addEventListener('close', () => { focusBefore?.focus({ preventScroll: true }); });
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('.help-privacy-link')) button.onclick = () => {
    void window.desktop!.openExternal(reporting.privacy).catch(() => {
      const status = report.open ? node('report-status') : node('help-copy-status');
      status.textContent = `Could not open your browser. Privacy policy: ${reporting.privacy}`;
    });
  };
  window.desktop.onHelp(async action => {
    if (sending) { report.focus(); return; }
    // Keep a single Help surface open, preserving the previously focused editor/dialog.
    if (!about.open && !report.open) focusBefore = document.activeElement as HTMLElement;
    if (about.open) about.close(); if (report.open) report.close();
    const target = action === 'about' ? about : report;
    target.showModal();
    send.disabled = true;
    try {
      info = await window.desktop!.appInfo();
      node('help-version').textContent = versionInformation(info);
      preview(); send.disabled = sent;
    } catch {
      node('help-version').textContent = 'Version information is unavailable. Please reopen Help to retry.';
      node('report-status').textContent = 'Application information is unavailable. Please reopen this dialog to retry.';
    }
  });
  node('help-copy').onclick = async () => {
    if (!info) return;
    try { await window.desktop!.copyVersionInfo(); node('help-copy-status').textContent = 'Copied.'; }
    catch { node('help-copy-status').textContent = 'Could not copy. You can select the version information above.'; }
  };
  node('report-technical').onchange = preview; node('report-model').onchange = preview;
  form.addEventListener('invalid', event => {
    if (node('report-extra').contains(event.target as Node)) node<HTMLDetailsElement>('report-extra').open = true;
  }, true);
  const lock = (disabled: boolean) => {
    for (const control of report.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>('input,textarea,select,button')) control.disabled = disabled;
  };
  form.onsubmit = async event => {
    event.preventDefault(); if (sending || sent || !info || !form.reportValidity()) return;
    try {
      const payload = reportPayload(draft(), info, model, diagnostics);
      sending = true; lock(true); node('report-status').textContent = 'Submitting report…';
      await sender.send(payload);
      sent = true;
      node('report-status').textContent = 'Web3Forms accepted your report for delivery to HyperDoughnut Labs. Thank you.';
    } catch (error) { node('report-status').textContent = error instanceof Error ? error.message : 'Could not confirm delivery. Your draft is still here.'; }
    finally {
      sending = false; lock(sent);
      for (const close of report.querySelectorAll<HTMLButtonElement>('[data-help-close]')) close.disabled = false;
      send.hidden = sent; node('report-new').hidden = !sent; node<HTMLButtonElement>('report-new').disabled = false;
      node('report-cancel').textContent = sent ? 'Done' : 'Cancel';
    }
  };
  node('report-new').onclick = () => {
    form.reset(); sent = false; lock(false); send.hidden = false; node('report-new').hidden = true;
    node('report-cancel').textContent = 'Cancel'; node('report-status').textContent = ''; preview(); node('report-issue').focus();
  };
}
