// Runs only the built design preview in a disposable Electron profile, without a provider or service.
const { app, BrowserWindow, protocol, net } = require('electron');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdtempSync, mkdirSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const root = resolve(__dirname, '..');
const restoreIndex=process.argv.indexOf('--restore-profile');
const profile = restoreIndex>=0?process.argv[restoreIndex+1]:mkdtempSync(join(root, '.local', 'design-check-'));
assert.ok(resolve(profile).startsWith(join(root,'.local','design-check-')),'Only a disposable design-check profile is allowed.');
const evidence = join(root, '.local', 'design-evidence');mkdirSync(evidence,{recursive:true});
app.setPath('userData', profile);
protocol.registerSchemesAsPrivileged([{scheme:'srp',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const timeout=setTimeout(()=>{console.error('Design check timed out');app.exit(1);},60000);
app.whenReady().then(async()=>{
  protocol.handle('srp',request=>net.fetch(pathToFileURL(join(root,'dist',new URL(request.url).pathname)).href));
  const win=new BrowserWindow({show:false,width:1280,height:900,webPreferences:{contextIsolation:true,sandbox:true,offscreen:true,backgroundThrottling:false}});
  const js=code=>win.webContents.executeJavaScript(code);
  const click=async id=>{await js(`document.getElementById(${JSON.stringify(id)}).click()`);await new Promise(r=>setTimeout(r,80));};
  const input=(id,value)=>js(`(()=>{const el=document.getElementById(${JSON.stringify(id)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const value=id=>js(`document.getElementById(${JSON.stringify(id)}).value`);
  const capture=async name=>{await new Promise(r=>setTimeout(r,150));writeFileSync(join(evidence,name+'.png'),(await win.webContents.capturePage()).toPNG());};
  const noOverflow=async()=>{
    const sizes=await js(`({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight})`);
    assert.ok(sizes.scrollWidth<=sizes.width,JSON.stringify(sizes));assert.ok(sizes.scrollHeight<=sizes.height,JSON.stringify(sizes));
  };
  try {
    await win.loadURL('srp://studio/proposal.html');await new Promise(r=>setTimeout(r,150));
    assert.equal(await js(`!!document.querySelector('.ProseMirror')`),true);
    if(restoreIndex>=0){
      const restored=await js(`JSON.parse(localStorage.getItem('srp.final-design-proposal-1.v1'))`);
      const sample=restored.stories.find(s=>s.records.some(r=>r.id==='elias'));
      assert.equal(sample.collaboration,'co-writing');
      assert.equal(sample.records.find(r=>r.id==='elias').control,'ai');
      assert.equal(sample.drafts.secret.value.text,'An independent unfinished memory draft.');
      assert.notEqual(sample.records.find(r=>r.id==='secret').text,sample.drafts.secret.value.text);
      console.log('Draft recovered after a complete Electron process restart.');clearTimeout(timeout);win.destroy();app.exit(0);return;
    }
    assert.equal(await js('document.title'),'VoltaScribe · Final Design Proposal 2.5');
    assert.equal(await js(`document.querySelector('.brand span:last-child').textContent`),'VoltaScribe');
    assert.equal(await js(`document.querySelector('.proposal-caption').textContent`),'Final Design Proposal 2.5');
    assert.equal(await js(`document.body.innerText.includes('HyperDoughnut Labs')`),false);
    assert.equal(await js(`document.body.innerText.includes('A collaborative writing studio')`),false);
    await click('about-proposal');
    assert.equal(await js(`document.getElementById('modal').innerText.includes('HyperDoughnut Labs')`),true);
    assert.equal(await js(`document.getElementById('modal').innerText.includes('A collaborative writing studio')`),true);
    await capture('09-about-voltascribe');await click('proposal-done');
    await capture('01-midnight-studio');await noOverflow();
    await click('settings');await js(`document.querySelector('[data-settings="collaboration"]').click()`);
    assert.equal(await value('setting-collaboration'),'roleplay');
    await js(`(()=>{const select=document.getElementById('setting-collaboration');select.value='co-writing';select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    assert.equal(await js(`document.getElementById('collaboration-summary').textContent`),'Co-Writing');
    await capture('08-collaboration-modes');await click('settings-done');
    await click('reference-open');await js(`document.querySelector('#record-list button').click()`);await new Promise(r=>setTimeout(r,100));
    const original=await value('record-text');
    await input('record-text',original+' Unfinished biography retained while visiting memory.');
    await js(`document.querySelector('#related-memories button').click()`);await new Promise(r=>setTimeout(r,100));
    assert.equal(await value('record-name'),'Elias recognizes the seal');
    await input('record-text','An independent unfinished memory draft.');
    await click('reference-history-back');
    assert.match(await value('record-text'),/Unfinished biography/);
    const persisted=await js(`JSON.parse(localStorage.getItem('srp.final-design-proposal-1.v1'))`);
    assert.equal(persisted.stories[0].records.find(r=>r.id==='elias').text,original);
    assert.match(persisted.stories[0].drafts.secret.value.text,/independent unfinished/);
    await capture('02-midnight-character');
    await win.reload();await new Promise(resolve=>win.webContents.once('did-finish-load',resolve));
    await click('reference-open');await js(`document.querySelector('#record-list button').click()`);await new Promise(r=>setTimeout(r,100));
    assert.match(await value('record-text'),/Unfinished biography/);
    // A quota failure blocks navigation and leaves the current form untouched.
    await js(`window.originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('test quota')};void 0`);
    await input('record-text','Failure-path draft stays in the open form.');
    await click('reference-back');
    assert.equal(await js(`document.getElementById('reference').hidden`),false);
    assert.equal(await value('record-text'),'Failure-path draft stays in the open form.');
    await js(`Storage.prototype.setItem=window.originalSetItem;void 0`);await click('retry-save');await click('record-save');
    const after=await js(`JSON.parse(localStorage.getItem('srp.final-design-proposal-1.v1'))`);
    assert.equal(after.stories[0].records.find(r=>r.id==='elias').text,'Failure-path draft stays in the open form.');
    assert.equal(after.stories[0].drafts.elias,undefined);
    await click('paper');await capture('03-paper-reference');await noOverflow();
    await click('reference-back');await capture('04-paper-studio');
    await click('format-toggle');await click('find-toggle');await input('find-query','Mara');await click('find-next');
    assert.equal(await js(`document.getElementById('selection-tools').hidden`),false);
    const bounds=await js(`(()=>{const editor=document.getElementById('paper-scroll').getBoundingClientRect();const tools=document.getElementById('selection-tools').getBoundingClientRect();return {editorBottom:editor.bottom,toolsTop:tools.top};})()`);
    assert.ok(bounds.toolsTop>=bounds.editorBottom);
    await click('revise-selection');await capture('05-selection-actions');await click('revision-0');await input('replacement','Mara Venn');await click('revision-accept');
    assert.match(await js(`document.querySelector('.ProseMirror').textContent`),/Mara Venn/);
    await click('find-toggle');assert.equal(await js(`document.getElementById('find-bar').hidden`),true);
    await click('format-toggle');
    await click('continue');await new Promise(r=>setTimeout(r,250));await click('stop');
    assert.equal(await js(`document.getElementById('stop').hidden`),true);
    // Fresh document remains directly editable.
    await click('stories-open');await click('library-new');assert.equal(await js(`document.querySelector('.ProseMirror p').textContent`),'');
    assert.equal(await js(`document.getElementById('collaboration-summary').textContent`),'Roleplay');
    await js(`document.querySelector('.ProseMirror').focus()`);await win.webContents.insertText('A new opening, written directly in the manuscript.');
    assert.match(await js(`document.querySelector('.ProseMirror p').textContent`),/A new opening/);
    await click('stories-open');await js(`document.querySelectorAll('[data-open]')[1].click()`);await new Promise(r=>setTimeout(r,100));
    for(const [width,height] of [[1280,720],[800,600],[600,500]]){
      win.setContentSize(width,height);await new Promise(r=>setTimeout(r,100));await noOverflow();
      await click('reference-open');await noOverflow();await click('reference-back');
    }
    await capture('06-small-studio');
    win.setContentSize(1280,835);win.webContents.setZoomFactor(2);await new Promise(r=>setTimeout(r,100));await noOverflow();
    await click('reference-open');await noOverflow();await js(`document.querySelector('#record-list button').click()`);await new Promise(r=>setTimeout(r,100));await capture('07-reference-200-percent');
    const formHeight=await js(`document.getElementById('record-scroll').clientHeight`);assert.ok(formHeight>120,`Reference form too short at 200%: ${formHeight}`);
    writeFileSync(join(evidence,'results.json'),JSON.stringify({passed:true,checks:['editable ProseMirror','reference → memory → character drafts','drafts remain separate from committed records','reload recovery','write failure blocks navigation','save promotes explicit draft','selection revision','selection toolbar outside prose','Find & Replace toggle','stream stop','new story','viewport containment 1280×720 / 800×600 / 600×500 / 200% zoom'],profile},null,2));
    console.log('Design preview checks passed. Evidence: .local/design-evidence');
    win.webContents.session.flushStorageData();await new Promise(r=>setTimeout(r,150));clearTimeout(timeout);win.destroy();app.exit(0);
  }catch(error){console.error(error);clearTimeout(timeout);win.destroy();app.exit(1);}
});
