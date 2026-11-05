// Actual desktop close/IPC/export flow, synthetic failure, disposable profile.
const { app, dialog } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const output = fs.mkdtempSync(path.join(root, '.local', 'recovery-check-'));
process.env.SRP_DESKTOP_DATA = path.join(output, 'profile');
delete process.env.SRP_DESKTOP_DEV; delete process.env.SRP_DESIGN_PROPOSAL;
let chooseExport = false, exportMode = 'cancel', win, completed = false;
const messages = [];
dialog.showMessageBox = async (_window, options) => {
  messages.push(options);
  const response = chooseExport ? 1 : 0; chooseExport = false;
  if (response) assert.equal(options.buttons[1], 'Export Backup and Quit');
  return { response };
};
dialog.showSaveDialog = async () => {
  if (exportMode === 'cancel') return { canceled: true };
  if (exportMode === 'fail') return { canceled: false, filePath: path.join(output, 'missing-folder', 'backup.json') };
  if (exportMode === 'change') await win.webContents.executeJavaScript(`document.getElementById('title').value='Changed during export';document.getElementById('title').dispatchEvent(new Event('input',{bubbles:true}));`);
  return { canceled: false, filePath: path.join(output, 'backup.vs.json') };
};
const timeout = setTimeout(() => { console.error('Recovery check timed out'); app.exit(1); }, 45000);
app.on('browser-window-created', (_event, window) => {
  win = window; win.show = () => {}; win.webContents.setBackgroundThrottling(false);
  win.webContents.once('did-finish-load', async () => {
    const js = code => win.webContents.executeJavaScript(code);
    const wait = async condition => { for (let i = 0; i < 200; i++) { if (await condition()) return; await new Promise(r => setTimeout(r, 50)); } throw new Error('Recovery condition timed out'); };
    try {
      await wait(() => js(`!!document.querySelector('.ProseMirror')&&!document.getElementById('app').inert`));
      await js(`window.originalFetch=window.fetch;window.fetch=(url,options)=>String(url).startsWith('/api/stories')&&options?.method==='POST'?Promise.resolve(new Response(JSON.stringify({error:'Synthetic storage failure'}),{status:503,headers:{'Content-Type':'application/json'}})):window.originalFetch(url,options);document.querySelector('.ProseMirror').focus()`);
      await win.webContents.insertText('The latest unsaved manuscript must survive recovery.');
      await wait(() => js(`document.getElementById('save-status').textContent.includes('Synthetic storage failure')`));
      win.close(); await wait(() => messages.length === 1);
      assert.equal(win.isDestroyed(), false);
      for (const mode of ['cancel', 'fail', 'change']) {
        const before = messages.length;
        exportMode = mode; chooseExport = true; win.close();
        await wait(() => messages.length === before + 2);
        await wait(() => js(`!document.getElementById('app').inert`));
        assert.equal(win.isDestroyed(), false, `${mode} must leave writing open`);
        assert.match(messages.at(-1).message, mode === 'cancel' ? /canceled/ : mode === 'fail' ? /export failed/ : /changed during export/);
      }
      // New edits after a prior export require a fresh backup on the next close.
      await js(`document.querySelector('.ProseMirror').focus()`);
      await win.webContents.insertText(' A further edit after the earlier backup.');
      exportMode = 'success'; chooseExport = true;
      win.once('closed', () => {
        try {
          const backup = JSON.parse(fs.readFileSync(path.join(output, 'backup.vs.json'), 'utf8'));
          assert.equal(backup.snapshot.title, 'Changed during export');
          assert.ok(JSON.stringify(backup).includes('A further edit after the earlier backup.'));
          assert.equal(backup.format, 'simple-roleplay-story');
          completed = true; clearTimeout(timeout);
          console.log('Close recovery passed: return, canceled export, failed export, concurrent edit rejection, latest backup and successful quit.');
        } catch (error) { console.error(error); app.exit(1); }
      });
      win.close();
    } catch (error) { console.error(error); clearTimeout(timeout); app.exit(1); }
  });
});
app.on('will-quit', () => { if (!completed) app.exit(1); });
require('../desktop-dist/beta-check.cjs');
