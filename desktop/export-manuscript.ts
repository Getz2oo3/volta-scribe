import { BrowserWindow, dialog, session } from 'electron';
import { mkdtemp, writeFile, rm, open, rename, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { validateExport, printHTML, textExport, exportFilename } from '../src/manuscript-export.ts';
import type { ExportRequest } from '../src/manuscript-export.ts';
import { createDocx } from './export-docx.ts';

export async function createPDF(request: ExportRequest): Promise<Buffer> {
  const directory = await mkdtemp(join(tmpdir(), 'voltascribe-print-'));
  let printWindow: BrowserWindow | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const file = join(directory, 'manuscript.html'); await writeFile(file, printHTML(request), 'utf8');
    const printSession = session.fromPartition(`voltascribe-print-${randomUUID()}`);
    const url = pathToFileURL(file).href;
    printSession.webRequest.onBeforeRequest((details, callback) => callback({ cancel: details.url !== url }));
    printSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    printWindow = new BrowserWindow({ show: false, webPreferences: { session: printSession, javascript: false, nodeIntegration: false, contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    printWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    return await Promise.race([(async () => { await printWindow!.loadURL(url); return printWindow!.webContents.printToPDF({ preferCSSPageSize: true, printBackground: false, generateTaggedPDF: true, generateDocumentOutline: true }); })(), new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('PDF preparation took too long. Try exporting a smaller manuscript.')), 120000); })]);
  } finally { clearTimeout(timer); printWindow?.destroy(); await rm(directory, { recursive: true, force: true }).catch(() => {}); }
}
let working = false;
let previewWindow: BrowserWindow | undefined;
async function saveCompleteFile(destination: string, bytes: Buffer) {
  const temporary = join(dirname(destination), `.voltascribe-export-${randomUUID()}.tmp`);
  try {
    const file = await open(temporary, 'wx', 0o600);
    try { await file.writeFile(bytes); await file.sync(); } finally { await file.close(); }
    await rename(temporary, destination);
  } finally { await unlink(temporary).catch(() => {}); }
}
export async function exportManuscript(owner: BrowserWindow, value: unknown, preview: boolean) {
  if (working) throw new Error('An export is already being prepared.');
  const request = validateExport(value);
  working = true;
  try {
    if (preview) {
      if (!['pdf','docx'].includes(request.format)) throw new Error('Print preview is available for PDF and DOCX.');
      const pdf = await createPDF(request);
      const directory = await mkdtemp(join(tmpdir(), 'voltascribe-preview-'));
      const file = join(directory, 'manuscript.pdf');
      try {
        await writeFile(file, pdf);
        previewWindow?.close();
        const win = new BrowserWindow({ width: 1000, height: 850, title: request.format === 'docx' ? 'Manuscript Layout Preview · DOCX pagination may vary' : 'Manuscript PDF Preview', show: false, parent: owner, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, partition: `voltascribe-preview-${randomUUID()}` } });
        previewWindow = win; win.removeMenu();
        win.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
        win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
        const url = pathToFileURL(file).href;
        win.webContents.on('will-navigate', (event, target) => { if (target !== url) event.preventDefault(); });
        win.on('closed', () => { if (previewWindow === win) previewWindow = undefined; void rm(directory, { recursive: true, force: true }).catch(() => {}); });
        await win.loadURL(url); win.show();
        return true;
      } catch (error) { previewWindow?.destroy(); await rm(directory, { recursive: true, force: true }).catch(() => {}); throw error; }
    }
    const formatNames = { pdf: 'PDF manuscript', docx: 'Word document', md: 'Markdown manuscript', txt: 'Plain text manuscript' };
    const destination = await dialog.showSaveDialog(owner, { defaultPath: exportFilename(request.options.title, request.format), filters: [{ name: formatNames[request.format], extensions: [request.format] }] });
    if (destination.canceled || !destination.filePath) return false;
    const bytes = request.format === 'pdf' ? await createPDF(request) : request.format === 'docx' ? await createDocx(request) : Buffer.from(textExport(request), 'utf8');
    await saveCompleteFile(destination.filePath, bytes); return true;
  } finally { working = false; }
}
