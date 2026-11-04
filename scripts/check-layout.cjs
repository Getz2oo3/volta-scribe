// Regression checks for the actual reference/settings layout, not the design preview.
const assert=require('node:assert/strict');
module.exports=async({win,js,click,capture})=>{
  const frame=()=>js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const box=selector=>js(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};})()`);
  for(const [w,h]of [[1920,1080],[1280,900]]){
    win.setSize(w,h);await frame();
    assert.equal(await js(`getComputedStyle(document.querySelector('.reference-category-picker')).display`),'none');
    const nav=await box('#references>.reference-tabs'),body=await box('#reference-panel'),list=await box('#reference-list'),detail=await box('#references .reference-detail');
    assert.ok(body.x>=nav.right&&body.w>500,JSON.stringify({nav,body}));assert.ok(detail.x>=list.right&&detail.w>=280,JSON.stringify({list,detail}));
    assert.ok((await box('#references-dismiss')).w>=32);
    const before=await box('#references>.reference-tabs');
    await js(`document.querySelector('#references>.pane-divider').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))`);await frame();
    assert.ok((await box('#references>.reference-tabs')).w>before.w);
    const divider=await box('#references .reference-workspace>.pane-divider'),old=await box('#reference-list');
    const x=Math.round(divider.x+divider.w/2),y=Math.round(divider.y+40);
    win.webContents.sendInputEvent({type:'mouseMove',x,y});win.webContents.sendInputEvent({type:'mouseDown',x,y,button:'left',clickCount:1});
    win.webContents.sendInputEvent({type:'mouseMove',x:x+50,y,button:'left'});win.webContents.sendInputEvent({type:'mouseUp',x:x+50,y,button:'left',clickCount:1});await frame();
    assert.ok((await box('#reference-list')).w>old.w+20,'Dragging the record divider must resize the list.');
    await capture(`layout-reference-${w}`);
  }
  assert.ok(await js(`Number(localStorage.getItem('vs.pane-width.v1.reference-records'))>300`));
  await click('references-dismiss');assert.equal(await js(`document.getElementById('references').open`),false);
  for(const theme of ['midnight','paper']){
    await js(`document.querySelector('button[data-theme="${theme}"]').click()`);
    for(const [w,h]of [[1920,1080],[1280,900],[800,600],[600,500]]){
      win.setSize(w,h);await frame();await click('settings-open');await js('document.fonts.ready');await frame();
      const baseline=await box('#settings');
      for(const section of ['collaboration','writing','discovery','connection','appearance']){
        await click(`tab-${section}`);await frame();const actual=await box('#settings');
        for(const key of ['x','y','w','h'])assert.ok(Math.abs(actual[key]-baseline[key])<1,`${theme} ${w} ${section}: ${key} changed`);
        const close=await box('#settings-close'),done=await box('#settings-done');
        assert.ok(close.y>=0&&done.bottom<=h,'Settings close/Done must remain within the window');
      }
      await click('tab-collaboration');await capture(`layout-settings-${theme}-${w}`);
      if(w===1920){await click('tab-writing');await capture(`layout-settings-${theme}-${w}-writing`);}
      await click('settings-done');
    }
  }
  win.setSize(1280,900);await frame();await click('reference-workspace-open');await js(`document.querySelector('#reference-list button').click()`);await frame();
  assert.equal(await js(`document.getElementById('reference-text').value`),'Unfinished biography: the blue key belongs to Mara.');
  console.log('Reference placement, pointer/keyboard pane resizing, close control, and fixed Settings geometry passed across both themes and four window sizes.');
};
