import type { AppInfo } from './bug-report.ts';
import type { ExportRequest } from './manuscript-export.ts';
export interface DesktopBridge {
  exportManuscript(request: ExportRequest, preview: boolean): Promise<boolean>;
  onExport(handler: () => void): void;
  appInfo(): Promise<AppInfo>;
  copyVersionInfo(): Promise<void>;
  onHelp(handler: (action: 'about' | 'report') => void): void;
  openExternal(url: string): Promise<void>;
  saveFile(name: string, content: string): Promise<boolean>;
  openBackup(): Promise<string | null>;
  onEdit(handler: (action: 'undo' | 'redo') => boolean): void;
  onClose(handler: (exportBackup: boolean) => Promise<{ ok: boolean; error?: string; canExport?: boolean }>): void;
}
declare global { interface Window { desktop?: DesktopBridge } }
export async function saveDownload(content: string, filename: string, type = 'application/json') {
  if (window.desktop) return window.desktop.saveFile(filename, content);
  const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement('a');
  link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); return true;
}
