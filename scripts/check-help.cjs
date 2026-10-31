// Isolated Electron integration check. Web3Forms requests are mocked; no mail is sent.
const { app, Menu, clipboard, session } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
process.env.SRP_DESKTOP_DATA = path.join(root, '.local', `help-check-${Date.now()}`);
delete process.env.SRP_DESKTOP_DEV;
const output = path.join(root, '.local', 'help-check');
let completed = false;
let requests = [];
let testWindow;
app.on('ready', () => {
  // Intercept HTTPS before the renderer exists. Even a captured fetch cannot send mail.
  session.defaultSession.protocol.handle('https', async request => {
    if (request.url !== 'https://api.web3forms.com/submit') return new Response('Blocked by test harness', { status: 403 });
    requests.push(await request.json());
    const mode = await testWindow.webContents.executeJavaScript('window.reportMode');
    return Response.json({ success: mode === 'success' }, { status: mode === 'success' ? 200 : 500 });
  });
});
const timeout = setTimeout(() => { console.error('Help integration check timed out'); app.exit(1); }, 60000);
app.on('browser-window-created', (_event, win) => {
  testWindow = win;
  win.show = () => {}; // Never take focus from the user's installed application.
  win.webContents.setBackgroundThrottling(false);
  win.webContents.once('did-finish-load', async () => {
    const js = code => win.webContents.executeJavaScript(code);
    const capture = async name => {
      await js('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      await fs.writeFile(path.join(output, name), (await win.webContents.capturePage()).toPNG());
    };
    const waitFor = async code => {
      for (let i = 0; i < 100; ++i) {
        if (await js(code)) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw new Error(`Timed out: ${code}`);
    };
    try {
      await fs.mkdir(output, { recursive: true });
      await waitFor('!!document.getElementById("report-form")');
      const help = Menu.getApplicationMenu().items.find(item => item.label === 'Help');
      assert.deepEqual(help.submenu.items.map(item => item.label), ['About Simple RolePlay', 'Submit Bug Report…']);
      const open = async index => { help.submenu.items[index].click(); await waitFor(index ? 'document.getElementById("report-studio").open && !document.getElementById("report-send").disabled' : 'document.getElementById("about-studio").open && document.getElementById("help-version").textContent.includes("Build:")'); };
      await js(`document.querySelector('.ProseMirror').focus()`);
      await win.webContents.insertText('Synthetic manuscript: the lantern remains beside the door.');
      const manuscript = await js(`document.querySelector('.ProseMirror').textContent`);
      await open(0);
      const info = await js('window.desktop.appInfo()');
      assert.equal(info.version, require('../package.json').version);
      assert.ok(info.build && info.builtAt && info.os);
      await js('document.getElementById("help-copy").click()');
      await waitFor('document.getElementById("help-copy-status").textContent === "Copied."');
      assert.match(await clipboard.readText(), new RegExp(info.version.replaceAll('.', '\\.')));
      await capture('about-midnight.png');
      await js(`document.getElementById('about-studio').close()`);
      await waitFor(`document.activeElement.classList.contains('ProseMirror')`);
      await open(1);
      assert.equal(await js('document.getElementById("report-technical").checked || document.getElementById("report-model").checked'), false);
      await js(`
        window.reportMode = 'failure'; window.reportTime = Date.now(); Date.now = () => window.reportTime;
        document.getElementById('report-issue').value = 'Synthetic editor check';
        document.getElementById('report-happened').value = 'A simulated report for the test harness only.';
      `);
      await js(`document.getElementById('report-email').value = 'invalid'; document.getElementById('report-form').requestSubmit()`);
      assert.equal(await js('document.getElementById("report-extra").open'), true);
      assert.equal(requests.length, 0);
      await js(`document.getElementById('report-email').value = ''; document.getElementById('report-extra').open = false`);
      await capture('report-midnight.png');
      await js('document.getElementById("report-form").requestSubmit()');
      await waitFor('document.getElementById("report-status").textContent.includes("did not confirm")');
      assert.equal(await js('document.getElementById("report-happened").value'), 'A simulated report for the test harness only.');
      await js(`document.getElementById('report-cancel').click()`); await open(1);
      assert.equal(await js('document.getElementById("report-issue").value'), 'Synthetic editor check');
      assert.equal(requests.length, 1); assert.equal(requests[0].version, undefined); assert.equal(requests[0].ai_provider, undefined);
      assert.ok(!JSON.stringify(requests).includes('lantern'));
      await js(`
        window.reportTime += 31000; window.reportMode = 'success';
        document.getElementById('report-technical').click(); document.getElementById('report-model').click();
        document.body.dataset.theme = 'paper';
      `);
      const preview = await js('JSON.parse(document.getElementById("report-preview").textContent)');
      await capture('report-paper.png');
      await js('document.getElementById("report-form").requestSubmit()');
      await waitFor('document.getElementById("report-status").textContent.includes("accepted your report")');
      assert.equal(requests.length, 2);
      for (const [key, value] of Object.entries(preview)) {
        if (key === 'diagnostic_report') assert.deepEqual(JSON.parse(requests[1][key]), value);
        else assert.equal(requests[1][key], value);
      }
      assert.equal(preview.diagnostic_report.runtime.local_service, 'running');
      assert.ok(preview.diagnostic_report.editor.document_characters > 0);
      assert.ok(!JSON.stringify(requests).includes('lantern'));
      await js('document.getElementById("report-form").requestSubmit()');
      assert.equal(requests.length, 2);
      await js(`document.getElementById('report-new').click()`);
      assert.equal(await js('document.getElementById("report-issue").value'), '');
      await js(`document.getElementById('report-cancel').click()`);
      assert.equal(await js(`document.querySelector('.ProseMirror').textContent`), manuscript);
      await open(0);
      await js(`document.querySelector('#about-studio details').open = true`);
      await capture('about-paper.png');
      await js(`document.getElementById('about-studio').close()`);
      // The dialog layout must also remain contained on a small supported window.
      win.setSize(600, 500);
      await open(1);
      const bounds = await js(`(() => {const d=document.getElementById('report-studio').getBoundingClientRect(); const f=document.querySelector('#report-form>footer').getBoundingClientRect(); return {top:d.top,bottom:d.bottom,footer:f.bottom,height:innerHeight,width:innerWidth,scrollWidth:document.body.scrollWidth};})()`);
      assert.ok(bounds.top >= 0 && bounds.bottom <= bounds.height + 1 && bounds.footer <= bounds.height && bounds.scrollWidth <= bounds.width);
      await capture('report-small.png');
      await js(`document.getElementById('report-studio').close()`);
      await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ version: info.version, build: info.build, checks: ['native menu', 'runtime version', 'copy version', 'focus restoration', 'opt-in details', 'payload preview', 'failure draft retention', 'success acknowledgement', 'duplicate prevention', 'manuscript preserved', 'themes', 'small window'], liveEmailSent: false }, null, 2));
      completed = true; clearTimeout(timeout); console.log('Help integration checks passed. No live email sent.'); win.close();
    } catch (error) {
      clearTimeout(timeout); console.error(error);
      console.error(await js(`JSON.stringify({status:document.getElementById('report-status')?.textContent,invalid:[...document.querySelectorAll('#report-form :invalid')].map(n=>n.id),disabled:document.getElementById('report-send')?.disabled})`));
      console.error('Intercepted report requests:', requests.length); app.exit(1);
    }
  });
});
app.on('will-quit', () => { if (!completed) process.exitCode = 1; });
require('../desktop-dist/main.cjs');
