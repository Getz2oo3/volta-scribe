// Synthetic native Ollama server and isolated Electron profile; no real model or user data.
const { app } = require('electron');
const { createServer } = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.resolve(__dirname, '../.local/ollama-check');
process.env.SRP_DESKTOP_DATA = path.join(output, `profile-${Date.now()}`);
delete process.env.SRP_DESKTOP_DEV;
const requests = [];
const server = createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined;
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/api/tags') res.end(JSON.stringify({ models: [{ model: 'fixture:local' }] }));
  else if (req.url === '/api/ps') res.end(JSON.stringify({ models: [{ model: 'fixture:local', context_length: 32768 }] }));
  else if (req.url === '/api/show') res.end(JSON.stringify({ capabilities: ['completion', 'thinking'], thinking: { values: [false, true] } }));
  else if (req.url === '/api/chat') {
    requests.push(body);
    res.end(JSON.stringify({ message: { content: body.format === 'json' ? '{"candidates":[],"memory":[]}' : 'The keeper set a brass lantern on the table.' }, done: true, done_reason: 'stop' }) + '\n');
  } else res.writeHead(404).end();
});
const timer = setTimeout(() => { console.error('Ollama UI check timed out'); app.exit(1); }, 60000);
app.on('browser-window-created', (_event, win) => {
  win.show = () => {}; win.webContents.setBackgroundThrottling(false);
  win.webContents.once('did-finish-load', async () => {
    const js = s => win.webContents.executeJavaScript(s);
    const wait = async s => { for (let i = 0; i < 100; i++) { if (await js(s)) return; await new Promise(r => setTimeout(r, 50)); } throw new Error(`Timed out: ${s}`); };
    try {
      await fs.mkdir(output, { recursive: true });
      await win.webContents.insertCSS('* { transition: none !important; animation: none !important; }');
      await wait(`!!document.getElementById('provider') && !document.getElementById('connect').disabled`);
      await js(`document.getElementById('settings-open').click();document.getElementById('tab-connection').click();document.getElementById('provider').value='ollama';document.getElementById('provider').dispatchEvent(new Event('change'));`);
      await wait(`Array.from(document.getElementById('model').options).some(o=>o.value==='fixture:local')`);
      await js(`document.getElementById('model').value='fixture:local';document.getElementById('model').dispatchEvent(new Event('change'));`);
      assert.equal(await js(`document.getElementById('ollama-help').hidden`), false);
      assert.equal(await js(`document.getElementById('thinking').value`), 'off');
      await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      await fs.writeFile(path.join(output, 'midnight.png'), (await win.webContents.capturePage()).toPNG());
      await js(`document.querySelector('button[data-theme=paper]').click()`);
      await new Promise(r=>setTimeout(r,300));
      assert.equal(await js(`document.body.dataset.theme`),'paper');
      assert.equal(await js(`getComputedStyle(document.getElementById('tab-connection')).backgroundColor`),'rgb(230, 224, 211)');
      await fs.writeFile(path.join(output, 'paper.png'), (await win.webContents.capturePage()).toPNG());
      await js(`document.querySelector('#ollama-help details').open=true;document.getElementById('ollama-context').click()`);
      assert.equal(await js(`document.querySelector('#context-settings details').open`), true);
      assert.equal(await js(`document.getElementById('context-capacity').value`), '32768');
      await js(`document.getElementById('discovery-bind').click()`);
      assert.match(await js(`document.getElementById('discovery-binding').textContent`), /Ollama/);
      await js(`document.getElementById('settings-done').click();document.querySelector('.ProseMirror').focus()`);
      await js(`(()=>{const editor=document.querySelector('.ProseMirror'),range=document.createRange();editor.focus();range.selectNodeContents(editor.querySelector('p'));range.collapse(false);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);document.execCommand('insertText',false,'Mara waited at the harbour gate.');})()`);
      await wait(`document.querySelector('.ProseMirror').textContent.includes('Mara waited')`);
      await js(`document.getElementById('continue').click()`);
      await wait(`document.querySelector('.ProseMirror').textContent.includes('The keeper set a brass lantern') && !document.getElementById('continue').disabled`);
      assert.equal(requests[0].options.num_ctx, 32768); assert.equal(requests[0].think, false);
      assert.match(await js(`document.getElementById('activity').textContent`), /^Your turn/);
      await js(`document.getElementById('settings-open').click();document.getElementById('tab-discovery').click();document.getElementById('discovery-scan').click()`);
      await wait(`document.getElementById('discovery-status').textContent.includes('Scan complete') || document.getElementById('discovery-status').textContent.includes('no new')`);
      assert.ok(requests.some(r => r.format === 'json'));
      assert.doesNotMatch(await js(`document.getElementById('activity').textContent`), /AI writing/);
      await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ writing: true, discovery: true, contextShortcut: true, themes: ['midnight', 'paper'], requests: requests.length }, null, 2));
      console.log('Ollama desktop checks passed.'); clearTimeout(timer); server.close(); app.exit(0);
    } catch (error) { console.error(error); console.error(await js(`JSON.stringify({activity:document.getElementById('activity')?.textContent,prose:document.querySelector('.ProseMirror')?.textContent,discovery:document.getElementById('discovery-status')?.textContent})`)); console.error('Fixture generation requests:',requests.length); clearTimeout(timer); server.close(); app.exit(1); }
  });
});
server.listen(0, '127.0.0.1', () => {
  process.env.SRP_OLLAMA_URL = `http://127.0.0.1:${server.address().port}`;
  require('../desktop-dist/main.cjs');
});
