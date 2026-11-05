const assert = require('node:assert/strict');

module.exports = async ({win,js,click,capture}) => {
  const original = await js(`Array.from(document.querySelectorAll('.ProseMirror p')).map(p=>p.textContent).join('\\n\\n')`);
  const replace = async text => {
    await js(`(()=>{const e=document.querySelector('.ProseMirror');e.focus();const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r);})()`);
    await js(`(()=>{const data=new DataTransfer();data.setData('text/plain',${JSON.stringify(text)});document.querySelector('.ProseMirror').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));})()`);
  };
  await replace(Array.from({length:100},(_,i)=>`Passage ${i+1}. Mara set the blue key beside the window. Elias waited by the door, listening to the rain. The lamp cast a warm circle across the table.`).join('\n\n'));
  await js(`document.getElementById('editor').scrollTop=700`);
  assert.ok(await js(`(()=>{const e=document.getElementById('editor').getBoundingClientRect(),h=document.querySelector('.manuscript-heading').getBoundingClientRect(),m=document.querySelector('.manuscript').getBoundingClientRect();return h.bottom<e.top&&e.top-m.top<40})()`),'Title must scroll away without reserving a fixed block above the editor');
  assert.equal(await js(`document.querySelector('.ProseMirror #title')`),null,'Story metadata stays outside editable prose');
  await capture('manuscript-title-scrolled');
  await click('nav-toggle');await click('notes-toggle');await click('format-toggle');await click('find-open');
  const prepare = async () => {
    const point=await js(`(()=>{document.querySelector('.ProseMirror').focus();const e=document.getElementById('editor');e.scrollTop=1200;const b=e.getBoundingClientRect(),t=document.querySelector('.ProseMirror').getBoundingClientRect();return {x:Math.round(Math.max(b.left+35,t.left+5)),y:Math.round(b.top+16)}})()`);
    win.webContents.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,...point});win.webContents.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...point});
    await new Promise(r=>setTimeout(r,100));
    return js(`(()=>{
    document.querySelector('.ProseMirror').focus();
    const e=document.getElementById('editor');e.scrollTop=1200;
    const b=e.getBoundingClientRect(),t=document.querySelector('.ProseMirror').getBoundingClientRect();const r=document.caretRangeFromPoint(Math.max(b.left+35,t.left+5),b.top+16);
    const s=getSelection();
    window.focusCheck={node:s.anchorNode,offset:s.anchorOffset,range:r.cloneRange(),height:b.height,top:r.getBoundingClientRect().top-b.top};
  })()`);
  };
  const verify = () => js(`(()=>{const s=getSelection(),v=window.focusCheck,e=document.getElementById('editor');return {
    same:s.anchorNode===v.node&&s.anchorOffset===v.offset,
    selected:[s.anchorNode?.textContent?.slice(0,90),s.anchorOffset,v.node?.textContent?.slice(0,90),v.offset],scroll:e.scrollTop,rangeTop:v.range.getBoundingClientRect().top-e.getBoundingClientRect().top,oldTop:v.top,
    delta:Math.abs(v.range.getBoundingClientRect().top-e.getBoundingClientRect().top-v.top),
    height:e.clientHeight,previous:v.height,
    hidden:['navigator','notes','find-panel','title'].every(id=>!document.getElementById(id).getClientRects().length),
    exit:document.getElementById('focus-exit').getClientRects().length>0,
    continueVisible:document.getElementById('continue').getClientRects().length>0
  }})()`);
  for (const theme of ['midnight','paper']) {
    await js(`document.querySelector('button[data-theme="${theme}"]').click()`);
    await prepare();await new Promise(r=>setTimeout(r,100));await click('focus');
    const result=await verify();assert.equal(result.same,true,'Caret retained: '+JSON.stringify(result));assert.ok(result.delta<45,JSON.stringify(result));assert.ok(result.height>result.previous+150,JSON.stringify(result));assert.ok(result.hidden&&result.exit&&result.continueVisible);
    await capture('focus-'+theme);
    assert.ok(await js(`document.getElementById('formatting').getClientRects().length`),'Formatting available within Focus');
    assert.notEqual(await js(`getComputedStyle(document.querySelector('.passage'),'::before').display`),'none','Authorship markers retained');
    await click('focus-format');assert.equal(await js(`document.getElementById('formatting').hidden`),true);
    await capture('focus-reading-'+theme);await click('focus-format');
    // These are the existing controls, not a duplicate generation state.
    await js(`document.getElementById('stop').hidden=false;document.getElementById('save-retry').hidden=false;`);
    assert.ok(await js(`['stop','save-retry'].every(id=>document.getElementById(id).getClientRects().length)`));
    await js(`document.getElementById('stop').hidden=true;document.getElementById('save-retry').hidden=true;`);
    await click('focus-exit');
    assert.ok(await js(`['navigator','notes','formatting','find-panel'].every(id=>document.getElementById(id).getClientRects().length)`),'Previous panels restored');
    assert.equal((await verify()).same,true);
    assert.ok((await verify()).delta<45,'Reading position restored on exit');
  }
  await require('./check-reading.cjs')({win,js,click,capture});
  await click('focus');await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
  assert.equal(await js(`document.body.classList.contains('focus-mode')`),false);
  await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'F',ctrlKey:true,shiftKey:true,bubbles:true}))`);
  assert.equal(await js(`document.body.classList.contains('focus-mode')`),true);
  await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true}))`);
  assert.equal(await js(`document.body.classList.contains('focus-mode')`),false,'Find reveals its controls');
  await click('find-open');await click('format-toggle');await click('nav-toggle');await click('notes-toggle');
  win.setSize(800,600);await click('focus');await capture('focus-small');
  assert.ok(await js(`(()=>{const r=document.getElementById('focus-exit').getBoundingClientRect();return r.top>=0&&r.right<=innerWidth&&document.getElementById('editor').clientHeight>350})()`));
  await click('focus-exit');win.setSize(1280,900);
  await replace(original);await js(`document.getElementById('editor').scrollTop=0;document.querySelector('button[data-theme="midnight"]').click()`);
  console.log('Focus: expanded manuscript, preserved caret/reading anchor and panels, visible exit/stop/save recovery, both themes and compact window.');
};
