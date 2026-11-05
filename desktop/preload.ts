import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('desktop', {
  exportManuscript: (request: unknown, preview: boolean) => ipcRenderer.invoke('studio:export-manuscript', request, preview),
  onExport: (handler: () => void) => ipcRenderer.on('studio:export-open', () => handler()),
  appInfo: () => ipcRenderer.invoke('studio:app-info'),
  copyVersionInfo: () => ipcRenderer.invoke('studio:copy-version'),
  onHelp: (handler: (action: 'about' | 'report') => void) => {
    ipcRenderer.on('studio:help', (_event, action) => { if (action === 'about' || action === 'report') handler(action); });
  },
  openExternal: (url: string) => ipcRenderer.invoke('studio:external', url),
  saveFile: (name: string, content: string) => ipcRenderer.invoke('studio:save-file', name, content),
  openBackup: () => ipcRenderer.invoke('studio:open-backup'),
  onEdit: (handler: (action: 'undo' | 'redo') => boolean) => {
    ipcRenderer.on('studio:edit', (_event, action) => {
      if (action !== 'undo' && action !== 'redo') return;
      if (!handler(action)) ipcRenderer.send('studio:native-edit', action);
    });
  },
  onClose: (handler: (exportBackup: boolean) => Promise<{ ok: boolean; error?: string; canExport?: boolean }>) => {
    ipcRenderer.on('studio:prepare-close', async (_event, requestId, exportBackup) => {
      try { ipcRenderer.send('studio:close-result', requestId, await handler(exportBackup === true)); }
      catch { ipcRenderer.send('studio:close-result', requestId, { ok: false, error: 'Saving did not complete. Return to the editor to retry or export a backup.' }); }
    });
  },
});
