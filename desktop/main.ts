import { app, BrowserWindow, protocol, net, ipcMain, dialog, shell, utilityProcess, Menu, clipboard } from 'electron';
import type { IpcMainInvokeEvent, IpcMainEvent, UtilityProcess, MenuItemConstructorOptions } from 'electron';
import { join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { release, platform, arch } from 'node:os';
import { versionInformation } from '../src/bug-report.ts';
import { DiagnosticEvents, diagnosticArea } from '../src/diagnostics.ts';
import type { AppInfo } from '../src/bug-report.ts';
import { trustedPage, externalLink, assetPath, studioOrigin } from './policy.ts';
import { exportManuscript } from './export-manuscript.ts';
import { workspaceProfile } from './workspace.ts';

declare const __SRP_BUILD__: { id: string; date: string };
const diagnosticEvents = new DiagnosticEvents();
let serviceRunning = false;
const appInfo = (): AppInfo => ({ version: app.getVersion(), build: __SRP_BUILD__.id, builtAt: __SRP_BUILD__.date, os: `${platform()} ${release()} (${arch()})`, runtime: {
  electron: process.versions.electron, chromium: process.versions.chrome, node: process.versions.node, packaged: app.isPackaged,
  uptime_seconds: Math.round(process.uptime()), main_memory_mb: Math.round(process.memoryUsage().rss / 1048576),
  local_service: serviceRunning ? 'running' : 'stopped', events: diagnosticEvents.snapshot(),
} });

app.setName('VoltaScribe');
const development = !app.isPackaged && process.env.SRP_DESKTOP_DEV === '1';
const workspace = app.isPackaged ? undefined : workspaceProfile(app.getAppPath());
const proposal = !!workspace && !app.isPackaged && process.env.SRP_DESIGN_PROPOSAL === '1';
const displayName = 'VoltaScribe';
const developmentPort = workspace?.devPort ?? 5174;
const dataRoot = workspace?.dataRoot ?? (!app.isPackaged && process.env.SRP_DESKTOP_DATA ? process.env.SRP_DESKTOP_DATA : join(app.getPath('appData'), development ? 'Simple RolePlay Development' : 'Simple RolePlay'));
app.setPath('userData', dataRoot);
protocol.registerSchemesAsPrivileged([{ scheme: 'srp', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
let window: BrowserWindow | undefined; let service: UtilityProcess | undefined; let readyToClose = false; let closing = false; let stopping = false; let closeTimer: ReturnType<typeof setTimeout> | undefined;
const token = randomBytes(32).toString('hex');
function validSender(event: IpcMainInvokeEvent | IpcMainEvent) { return event.sender === window?.webContents && event.senderFrame === window.webContents.mainFrame && trustedPage(event.senderFrame.url); }
function requireSender(event: IpcMainInvokeEvent) { if (!validSender(event)) throw new Error('Untrusted application request.'); }
async function bootService() {
  return new Promise<string>((resolve, reject) => {
    service = utilityProcess.fork(join(__dirname, 'service.mjs'), [], { serviceName: 'VoltaScribe local service', env: { ...process.env, SRP_DESKTOP_DATA: dataRoot, SRP_DESKTOP_TOKEN: token }, stdio: 'pipe' });
    // Consume output without forwarding possible provider diagnostics or credentials to application logs.
    service.stdout?.resume(); service.stderr?.resume();
    const timer = setTimeout(() => reject(new Error('The local service took too long to start.')), 15000);
    service.once('message', message => { clearTimeout(timer); message.ready ? resolve(message.ready) : reject(new Error(message.error || 'Local service failed.')); });
    service.on('exit', () => {
      serviceRunning = false; if (!stopping) diagnosticEvents.record('service-unavailable');
      clearTimeout(timer); reject(new Error('Local service exited before startup.'));
      if (!stopping && window && !window.isDestroyed()) void dialog.showMessageBox(window, { type: 'error', title: 'Local service stopped', message: 'Your open writing is still in the window.', detail: `Export a backup of the open draft before closing. Restart ${displayName} to reconnect local storage.`, buttons: ['Return to writing'] });
    });
  });
}
let closeRequestId = 0;
async function closeFailed(message: string, canExport = false) {
  clearTimeout(closeTimer);
  // Keep duplicate close requests out while the recovery choice is open.
  if (window && !window.isDestroyed()) {
    const choice = await dialog.showMessageBox(window, { type: 'warning', title: 'Writing has not been saved', message,
      detail: canExport ? 'Return to writing to retry saving, or export a backup of the latest open draft and quit. The backup includes story notes and paragraph alternatives; older saved history is not included. Unfinished reference and memory forms remain on this device.' : 'The application will stay open. Return to the editor to resolve this before closing.',
      buttons: canExport ? ['Return to writing', 'Export Backup and Quit'] : ['Return to writing'], defaultId: 0, cancelId: 0 });
    closing = false;
    if (canExport && choice.response === 1) requestClose(true);
  } else closing = false;
}
function requestClose(exportBackup = false) {
  if (closing || !window) return; closing = true;
  const requestId = ++closeRequestId;
  // The native export dialog can remain open as long as the user needs.
  if (!exportBackup) closeTimer = setTimeout(() => { ++closeRequestId; void closeFailed('The editor did not finish saving.'); }, 25000);
  window.webContents.send('studio:prepare-close', requestId, exportBackup);
}
async function run() {
  await app.whenReady(); await mkdir(dataRoot, { recursive: true });
  const backend = await bootService();
  serviceRunning = true;
  protocol.handle('srp', async request => {
    if (!trustedPage(request.url)) return new Response('Not found', { status: 404 });
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        const headers = new Headers(request.headers); headers.delete('host'); headers.set('X-SRP-Desktop-Token', token); headers.set('Origin', studioOrigin);
        const body = ['GET', 'HEAD'].includes(request.method) ? undefined : Buffer.from(await request.arrayBuffer());
        const response = await fetch(backend + url.pathname + url.search, { method: request.method, headers, body, signal: request.signal, redirect: 'error' });
        if (response.status >= 400) diagnosticEvents.record('http-failure', diagnosticArea(url.pathname), response.status);
        return new Response(response.body, { status: response.status, headers: response.headers });
      } catch { if (!request.signal.aborted) diagnosticEvents.record('service-unavailable', diagnosticArea(url.pathname)); return Response.json({ error: 'The local service is unavailable. Your open draft can still be exported.' }, { status: 503 }); }
    }
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    try {
      let response: Response;
      if (development) response = await net.fetch(`http://127.0.0.1:${developmentPort}${url.pathname}${url.search}`);
      else response = await net.fetch(pathToFileURL(assetPath(join(__dirname, '../dist'), url.pathname)).href);
      const headers = new Headers(response.headers);
      headers.set('Content-Security-Policy', `default-src 'self'; script-src 'self'${development ? " 'unsafe-inline'" : ''}; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://api.web3forms.com${development ? ` ws://127.0.0.1:${developmentPort}` : ''}; object-src 'none'; base-uri 'none'; frame-src 'none'`);
      return new Response(response.body, { status: response.status, headers });
    } catch { return new Response('Not found', { status: 404 }); }
  });
  window = new BrowserWindow({ width: 1280, height: 900, minWidth: 600, minHeight: 500, title: displayName, backgroundColor: '#181d23', show: false, icon: app.isPackaged ? join(process.resourcesPath, 'icon.ico') : join(__dirname, '../desktop/assets/proposal/shared-nib.ico'),
    webPreferences: { preload: join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true, spellcheck: true } });
  window.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  window.webContents.session.setPermissionCheckHandler(() => false);
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => { if (!trustedPage(url)) event.preventDefault(); });
  window.webContents.on('will-attach-webview', event => event.preventDefault());
  const edit = (action: 'undo' | 'redo') => window?.webContents.send('studio:edit', action);
  ipcMain.on('studio:native-edit', (event, action) => {
    if (!validSender(event)) return;
    if (action === 'undo') window!.webContents.undo();
    if (action === 'redo') window!.webContents.redo();
  });
  window.webContents.on('context-menu', (_event, params) => {
    const items: MenuItemConstructorOptions[] = [];
    if (params.misspelledWord) {
      for (const word of params.dictionarySuggestions.slice(0, 6)) items.push({ label: word, click: () => window?.webContents.replaceMisspelling(word) });
      if (!params.dictionarySuggestions.length) items.push({ label: 'No spelling suggestions', enabled: false });
      items.push({ label: 'Remember this spelling', click: () => window?.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord) }, { type: 'separator' });
    }
    if (params.isEditable) items.push({ label: 'Undo', click: () => edit('undo') }, { label: 'Redo', click: () => edit('redo') }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' });
    else if (params.selectionText) items.push({ role: 'copy' });
    if (items.length) Menu.buildFromTemplate(items).popup({ window });
  });
  window.on('close', event => { if (!readyToClose) { event.preventDefault(); requestClose(); } });
  // The renderer's browser reload guard still sees a dirty autosave after an
  // emergency export. Only our completed save/export handshake may bypass it.
  window.webContents.on('will-prevent-unload', event => { if (readyToClose) event.preventDefault(); });
  window.on('closed', () => { window = undefined; app.quit(); });
  window.webContents.on('render-process-gone', () => { closing = false; clearTimeout(closeTimer); readyToClose = true; dialog.showErrorBox('Editor stopped', `Restart ${displayName} to reopen the last saved version. Changes not yet saved may be unavailable.`); });
  ipcMain.on('studio:close-result', (event, requestId, result) => {
    if (!validSender(event) || !closing || requestId !== closeRequestId) return;
    clearTimeout(closeTimer);
    if (result?.ok === true) { readyToClose = true; window!.close(); }
    else void closeFailed(typeof result?.error === 'string' ? result.error.slice(0, 500) : 'Finish or discard the open reference edits before closing.', result?.canExport === true);
  });
  ipcMain.handle('studio:external', async (event, url) => { requireSender(event); if (typeof url !== 'string' || !externalLink(url)) throw new Error('Unsupported external link.'); await shell.openExternal(url); });
  ipcMain.handle('studio:app-info', event => { requireSender(event); return appInfo(); });
  ipcMain.handle('studio:export-manuscript', (event, value, preview) => { requireSender(event); if (typeof preview !== 'boolean') throw new Error('Invalid export action.'); return exportManuscript(window!, value, preview); });
  ipcMain.handle('studio:copy-version', async event => { requireSender(event); await clipboard.writeText(versionInformation(appInfo())); });
  ipcMain.handle('studio:save-file', async (event, name, content) => {
    requireSender(event); if (typeof name !== 'string' || typeof content !== 'string' || content.length > 140 * 1024 * 1024) throw new Error('Invalid export.');
    const result = await dialog.showSaveDialog(window!, { defaultPath: basename(name), filters: [{ name: name.endsWith('.txt') ? 'Text manuscript' : 'Story backup', extensions: name.endsWith('.txt') ? ['txt'] : ['json'] }] });
    if (result.canceled || !result.filePath) return false; await writeFile(result.filePath, content, 'utf8'); return true;
  });
  ipcMain.handle('studio:open-backup', async event => {
    requireSender(event); const result = await dialog.showOpenDialog(window!, { properties: ['openFile'], filters: [{ name: 'Story backup', extensions: ['json', 'srp'] }] });
    if (result.canceled || !result.filePaths[0]) return null;
    if ((await stat(result.filePaths[0])).size > 128 * 1024 * 1024) throw new Error('Backup exceeds the 128 MB import limit.');
    return readFile(result.filePaths[0], 'utf8');
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [{ label: 'Export Manuscript…', accelerator: 'CommandOrControl+Shift+S', click: () => window?.webContents.send('studio:export-open') }, { type: 'separator' }, { label: 'Close', accelerator: 'Alt+F4', click: () => window?.close() }] },
    { label: 'Edit', submenu: [{ label: 'Undo', accelerator: 'CommandOrControl+Z', click: () => edit('undo') }, { label: 'Redo', accelerator: 'CommandOrControl+Y', click: () => edit('redo') }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, ...(!app.isPackaged ? [{ role: 'reload' as const }, { role: 'toggleDevTools' as const }] : [])] },
    { label: 'Help', submenu: [
      { label: `About ${displayName}`, click: () => window?.webContents.send('studio:help', 'about') },
      { label: 'Submit Bug Report…', click: () => window?.webContents.send('studio:help', 'report') },
    ] },
  ]));
  await window.loadURL(`${studioOrigin}/${proposal ? 'proposal.html' : ''}`); window.show();
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.focus(); } });
  app.on('before-quit', event => {
    if (window && !readyToClose) { event.preventDefault(); requestClose(); return; }
    if (service && !stopping) { event.preventDefault(); stopping = true; service.once('exit', () => app.quit()); service.postMessage('shutdown'); setTimeout(() => { service?.kill(); app.exit(); }, 30000).unref(); }
  });
  void run().catch(error => { stopping = true; service?.kill(); dialog.showErrorBox(`${displayName} could not start`, error instanceof Error ? error.message : 'Startup failed.'); app.exit(1); });
}
