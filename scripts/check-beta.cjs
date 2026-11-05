// Connected production UI, isolated local service/data, no model generation or report submission.
const { app } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const version = require('../package.json').version;
const restore = process.argv.indexOf('--restore');
const profile = restore >= 0 ? process.argv[restore + 1] : fs.mkdtempSync(path.join(root, '.local', 'beta-profile-'));
assert.ok(path.resolve(profile).startsWith(path.join(root,'.local','beta-profile-')));
process.env.SRP_DESKTOP_DATA = profile;
delete process.env.SRP_DESKTOP_DEV; delete process.env.SRP_DESIGN_PROPOSAL;
const evidence = path.join(root,'.local','beta-evidence');fs.mkdirSync(evidence,{recursive:true});
const timeout = setTimeout(()=>{console.error('Beta check timed out');app.exit(1);},60000);
app.on('browser-window-created',(_event,win)=>{
  win.show=()=>{};win.webContents.setBackgroundThrottling(false);
  win.webContents.once('did-finish-load',async()=>{
    const js=code=>win.webContents.executeJavaScript(code);
    const wait=async code=>{for(let i=0;i<150;i++){if(await js(code))return;await new Promise(r=>setTimeout(r,50));}throw new Error('Timed out: '+code);};
    const click=async id=>{await js(`document.getElementById(${JSON.stringify(id)}).click()`);await new Promise(r=>setTimeout(r,70));};
    const input=(id,value)=>js(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    const capture=async name=>{await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');await new Promise(r=>setTimeout(r,100));fs.writeFileSync(path.join(evidence,name+'.png'),(await win.webContents.capturePage()).toPNG());};
    const snapshots=()=>js(`fetch('/api/stories',{headers:{'X-SRP-Request':'studio'}}).then(r=>r.json()).then(async list=>Promise.all(list.map(s=>fetch('/api/stories/'+s.id,{headers:{'X-SRP-Request':'studio'}}).then(r=>r.json()))))`);
    try {
      await wait(`!!document.querySelector('.ProseMirror')&&!document.getElementById('app').inert`);
      assert.match(await js('document.title'),/VoltaScribe.*Beta/);
      if(restore>=0){
        await wait(`document.title==='VoltaScribe ${version} Beta - VoltaScribe Beta acceptance check'`);
        assert.equal(win.getTitle(),`VoltaScribe ${version} Beta - VoltaScribe Beta acceptance check`);
        await click('reference-workspace-open');await click('reference-tab-character');
        await js(`document.querySelector('#reference-list button').click()`);
        assert.equal(await js(`document.getElementById('reference-text').value`),'Unfinished biography: the blue key belongs to Mara.');
        assert.ok(await js(`document.getElementById('reference-list').getBoundingClientRect().width>300`),'Resized panes must recover after restart');
        await js(`document.querySelector('#character-memory button').click()`);await click('memory-new');
        await js(`document.querySelector('#memory-list button').click()`);
        assert.equal(await js(`document.getElementById('memory-text').value`),'Unfinished secret: Elias has seen the seal before.');
        console.log('Production reference and memory drafts recovered after a complete process restart.');
      }else{
        // A form draft made before prose must acquire its own story, not follow a later switch.
        await click('reference-workspace-open');await click('reference-new');await input('reference-name','First blank-story draft');await input('reference-text','Belongs only to the first story.');
        await wait(`document.getElementById('save-status').textContent==='Saved on this device'`);
        const firstId=(await snapshots())[0].id;await click('references-close');await click('new-story');
        assert.equal(win.getTitle(),`VoltaScribe ${version} Beta - Untitled story`);
        await input('title','Temporary renamed story');await new Promise(r=>setTimeout(r,70));
        assert.equal(win.getTitle(),`VoltaScribe ${version} Beta - Temporary renamed story`);
        await input('title','   ');await new Promise(r=>setTimeout(r,70));assert.equal(win.getTitle(),`VoltaScribe ${version} Beta - Untitled story`);
        await input('title','VoltaScribe Beta acceptance check');
        await js(`document.querySelector('.ProseMirror').focus()`);await win.webContents.insertText('Mara left the blue key on the table. Elias waited beside the door.');
        await wait(`document.getElementById('save-status').textContent==='Saved on this device'`);
        assert.equal(win.getTitle(),`VoltaScribe ${version} Beta - VoltaScribe Beta acceptance check`);
        await capture('01-midnight');
        await require('./check-focus.cjs')({win,js,click,capture});
        await js(`(()=>{const t=document.querySelector('.ProseMirror p').firstChild;const r=document.createRange();r.setStart(t,0);r.setEnd(t,4);const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new Event('selectionchange'));})()`);
        await wait(`!document.querySelector('.selection-quick').hidden`);
        assert.ok(await js(`document.querySelector('.selection-quick').getBoundingClientRect().top>=document.getElementById('editor').getBoundingClientRect().bottom`));
        await capture('07-selection-tools');
        await js(`getSelection().collapseToEnd();document.dispatchEvent(new Event('selectionchange'))`);
        await click('reference-workspace-open');await click('reference-new');await input('reference-name','Elias');await input('reference-text','Saved biography.');assert.equal(await js(`document.getElementById('reference-owner').value`),'unassigned');await input('reference-owner','human');
        await js(`document.getElementById('reference-form').requestSubmit()`);await wait(`document.getElementById('reference-status').textContent==='Saved with your story'`);
        await input('reference-text','Unfinished biography: the blue key belongs to Mara.');
        await js(`document.querySelector('#character-memory button').click()`);await click('memory-new');await input('memory-name','The seal');await input('memory-text','Unfinished secret: Elias has seen the seal before.');
        const memoryWidth=await js(`document.getElementById('memory-list').getBoundingClientRect().width`);
        await js(`document.querySelector('#memory-dialog .pane-divider').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))`);
        assert.ok(await js(`document.getElementById('memory-list').getBoundingClientRect().width`)>memoryWidth);
        await click('memory-close');assert.equal(await js(`document.getElementById('reference-text').value`),'Unfinished biography: the blue key belongs to Mara.');await capture('02-reference-draft');
        await require('./check-layout.cjs')({win,js,click,capture});
        await click('references-close');await wait(`document.getElementById('save-status').textContent==='Saved on this device'`);
        const stories=await snapshots();const currentStory=stories.find(s=>s.snapshot.title==='VoltaScribe Beta acceptance check');assert.equal(currentStory.snapshot.references[0].text,'Saved biography.');assert.equal(currentStory.snapshot.memory.length,0);assert.notEqual(currentStory.id,firstId);assert.ok(await js(`localStorage.getItem('vs.form-drafts.v1.reference.'+${JSON.stringify(firstId)}).includes('Belongs only to the first story.')`));
        await click('format-toggle');await click('find-open');assert.equal(await js(`document.getElementById('find-panel').hidden`),false);await click('find-open');assert.equal(await js(`document.getElementById('find-panel').hidden`),true);await click('format-toggle');
        await js(`document.querySelector('button[data-theme="paper"]').click()`);assert.equal(await js(`document.body.dataset.theme`),'paper');await capture('03-paper');
        await click('settings-open');assert.equal(await js(`document.getElementById('settings').open`),true);await capture('04-settings');await input('collaboration-mode','co-writing');await js(`document.getElementById('collaboration-mode').dispatchEvent(new Event('change'))`);assert.equal(await js(`document.getElementById('human-characters').value`),'Elias');await input('collaboration-mode','roleplay');await js(`document.getElementById('collaboration-mode').dispatchEvent(new Event('change'))`);await click('settings-done');
        await click('open-library');await wait(`!!document.querySelector('.story-menu button')`);
        await js(`Array.from(document.querySelectorAll('.story-menu button')).find(b=>b.textContent==='Export Manuscript').click()`);
        await wait(`document.getElementById('manuscript-export').open`);assert.equal(await js(`document.getElementById('export-story-title').value`),'VoltaScribe Beta acceptance check');await click('export-close');await click('library-close');
        await click('reference-workspace-open');await js(`document.querySelector('#reference-list button').click()`);
        // A failed draft write must block navigation without destroying the open edit.
        await js(`window.originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('quota')};void 0`);
        await input('reference-text','Temporary unsaved edit');await click('reference-tab-location');
        assert.equal(await js(`document.getElementById('reference-text').value`),'Temporary unsaved edit');
        assert.equal(await js(`document.getElementById('reference-tab-character').getAttribute('aria-selected')`),'true');
        await js(`Storage.prototype.setItem=window.originalSetItem;void 0`);await input('reference-text','Unfinished biography: the blue key belongs to Mara.');await click('references-close');
        win.setSize(800,600);await capture('05-small-window');
        await click('reference-workspace-open');await js(`document.querySelector('#reference-list button').click()`);await capture('06-small-reference');
        assert.equal(await js(`getComputedStyle(document.getElementById('reference-list')).display`),'none');
        assert.ok(await js(`(()=>{const r=document.querySelector('#reference-actions button').getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0;})()`));
        await js(`document.querySelector('.back-to-records').click()`);await click('references-close');
        const bounds=await js(`({w:innerWidth,h:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight})`);assert.ok(bounds.sw<=bounds.w&&bounds.sh<=bounds.h,JSON.stringify(bounds));
        fs.writeFileSync(path.join(evidence,'result.json'),JSON.stringify({profile,passed:true},null,2));
        console.log('Production Beta UI checks passed; drafts remain separate from saved records.');
      }
      clearTimeout(timeout);win.destroy();app.quit();
    }catch(error){console.error(error);await capture('failure');clearTimeout(timeout);win.destroy();app.exit(1);}
  });
});
require('../desktop-dist/beta-check.cjs');
