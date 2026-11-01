// Real PDF/DOCX exports through the desktop IPC, in a disposable profile.
const {app,dialog,BrowserWindow,Menu}=require('electron');
const fs=require('node:fs/promises'); const path=require('node:path'); const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), output=path.join(root,'.local','export-check');
process.env.SRP_DESKTOP_DATA=path.join(root,'.local',`export-profile-${Date.now()}`);delete process.env.SRP_DESKTOP_DEV;
let owner;let cancel=false;let previewSeen=false;
dialog.showSaveDialog=async (_win,options)=>cancel?{canceled:true}:{canceled:false,filePath:path.join(output,`sample.${options.filters[0].extensions[0]}`)};
const timer=setTimeout(()=>{console.error('Export check timed out');app.exit(1)},120000);
app.on('browser-window-created',(_e,win)=>{
 win.show=()=>{};win.webContents.setBackgroundThrottling(false);
 if(owner){if(win.getTitle().includes('Preview'))previewSeen=true;return;}owner=win;
 win.webContents.once('did-finish-load',async()=>{
 const js=s=>win.webContents.executeJavaScript(s);
 const wait=async s=>{for(let i=0;i<100;i++){if(await js(s))return;await new Promise(r=>setTimeout(r,50))}throw new Error('Timed out: '+s)};
 const capture=async name=>{await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await new Promise(r=>setTimeout(r,250));await fs.writeFile(path.join(output,name),(await win.webContents.capturePage()).toPNG())};
 try{
  await fs.mkdir(output,{recursive:true});await wait('!!document.getElementById("export-form")');
  await js(`document.querySelector('.ProseMirror').focus()`);await win.webContents.insertText('Private editor fixture remains unchanged.');
  const before=await js(`document.querySelector('.ProseMirror').textContent`);
  Menu.getApplicationMenu().items.find(i=>i.label==='File').submenu.items.find(i=>i.label==='Export Manuscript…').click();
  await wait(`document.getElementById('manuscript-export').open`);
  assert.equal(await js(`document.getElementById('manuscript-export').open`),true);
  await capture('midnight.png');
  await js(`document.body.dataset.theme='paper';document.getElementById('export-preset').value='manuscript';document.getElementById('export-preset').dispatchEvent(new Event('change'));document.querySelectorAll('#export-layout details')[1].open=true;`);
  assert.equal(await js(`document.getElementById('export-line').value`),'2');await capture('paper.png');
  await js(`document.getElementById('export-format').value='md';document.getElementById('export-format').dispatchEvent(new Event('change'))`);
  assert.equal(await js(`document.getElementById('export-layout').hidden`),true);
  assert.equal(await js(`document.getElementById('export-size').disabled`),true);
  cancel=true;await js(`document.getElementById('export-form').requestSubmit()`);await wait(`document.getElementById('export-status').textContent.startsWith('Export canceled')`);cancel=false;
  await js(`document.getElementById('export-close').click()`);assert.equal(await js(`document.querySelector('.ProseMirror').textContent`),before);
  const options={title:'The Lantern at Grey Harbour',author:'Test Writer',font:'Georgia',size:12,page:'Letter',margin:1,line:1.5,paragraph:6,indent:0,titlePage:true,chapterBreaks:true,pageNumbers:true,header:'author-title'};
  const prose='Mara waited beside the harbour steps as the last light left the water. The bell had sounded twice, exactly as the keeper had promised. She unfolded the letter, careful to keep its brittle edges away from the rain. Beyond the locked gate, a lantern moved slowly between the boats. It stopped at the blue-painted hull, then vanished. No one on the quay spoke. The tide continued its patient work beneath their feet.';
  const blocks=[{kind:'chapter',runs:[{text:'Chapter One — The Letter'}]},...Array.from({length:5},()=>({kind:'paragraph',runs:[{text:prose}]})),{kind:'divider',runs:[{text:'At the Gate'}]},{kind:'scene',runs:[{text:'A Quiet Exchange'}]},{kind:'paragraph',runs:[{text:'“Wait,” ',bold:true},{text:'she whispered. ',italic:true},{text:'A marked phrase',underline:true},{text:' and '},{text:'a crossed-out word',strike:true},{text:' remain readable.'},{text:'',break:true},{text:'This is a deliberate line break.'}]},{kind:'chapter',runs:[{text:'Chapter Two — The Keeper'}]},...Array.from({length:4},()=>({kind:'paragraph',runs:[{text:prose}]}))];
  for(const format of ['pdf','docx','md','txt'])assert.equal(await js(`window.desktop.exportManuscript(${JSON.stringify({format,options,blocks})},false)`),true);
  const pdf=await fs.readFile(path.join(output,'sample.pdf'));assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  const docx=await fs.readFile(path.join(output,'sample.docx'));assert.equal(docx.subarray(0,2).toString(),'PK');
  const md=await fs.readFile(path.join(output,'sample.md'),'utf8');assert.ok(md.includes('## Chapter One'));assert.ok(!md.includes('Private editor fixture'));
  assert.equal(await js(`window.desktop.exportManuscript(${JSON.stringify({format:'pdf',options,blocks})},true)`),true);
  assert.ok(previewSeen);for(const other of BrowserWindow.getAllWindows())if(other!==owner)other.close();
  win.setSize(600,500); await js(`document.getElementById('export').click()`);
  const fits=await js(`(()=>{const r=document.getElementById('manuscript-export').getBoundingClientRect();const f=document.querySelector('#export-form>footer').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&f.bottom<=innerHeight+1&&document.body.scrollWidth<=innerWidth})()`);assert.equal(fits,true);
  await js(`document.getElementById('export-close').click()`);
  await fs.writeFile(path.join(output,'results.json'),JSON.stringify({formats:['pdf','docx','md','txt'],preview:true,cancel:true,manuscriptUnchanged:true,options},null,2));
  console.log('Export integration checks passed.');clearTimeout(timer);win.close();
 }catch(error){console.error(error);clearTimeout(timer);app.exit(1)}
 });
});
require('../desktop-dist/main.cjs');
