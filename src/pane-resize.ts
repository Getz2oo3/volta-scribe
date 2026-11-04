/** Pointer and keyboard resizing. Pane preferences never enter story/AI data. */
export function paneResize(options: {
  container: HTMLElement; before: HTMLElement; after: HTMLElement;
  property: string; key: string; label: string; initial: number;
  min: number; max: number; remaining: number;
}) {
  const {container, before, after} = options;
  const divider = document.createElement('div');
  divider.className = 'pane-divider'; divider.tabIndex = 0;
  divider.setAttribute('role', 'separator');
  divider.setAttribute('aria-orientation', 'vertical');
  divider.setAttribute('aria-label', options.label);
  divider.title = `${options.label} · drag or use arrow keys · double-click to reset`;
  if (!before.id) before.id = `${options.key}-pane`;
  if (!after.id) after.id = `${options.key}-detail`;
  divider.setAttribute('aria-controls', `${before.id} ${after.id}`);
  before.after(divider);
  const key = `vs.pane-width.v1.${options.key}`;
  let wanted = options.initial;
  try { const saved=Number(localStorage.getItem(key)); if(Number.isFinite(saved)&&saved>=options.min)wanted=saved; } catch { /* Session sizing remains available. */ }
  const bounds = () => ({min:options.min, max:Math.max(options.min,Math.min(options.max,container.clientWidth-options.remaining-8))});
  const width = () => { const {min,max}=bounds();return Math.max(min,Math.min(max,wanted)); };
  function render() {
    if (!container.clientWidth || !divider.getClientRects().length) return;
    const value=width(), {min,max}=bounds();
    container.style.setProperty(options.property,`${value}px`);
    divider.setAttribute('aria-valuemin',String(min));divider.setAttribute('aria-valuemax',String(max));divider.setAttribute('aria-valuenow',String(Math.round(value)));
  }
  function save() { try { localStorage.setItem(key,String(wanted)); } catch { /* Layout changes still apply to this session. */ } }
  let drag: {id:number;x:number;width:number}|undefined;
  divider.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();divider.focus({preventScroll:true});
    drag={id:e.pointerId,x:e.clientX,width:before.getBoundingClientRect().width};
    divider.setPointerCapture(e.pointerId);divider.classList.add('dragging');
  });
  divider.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const {min,max}=bounds();wanted=Math.max(min,Math.min(max,drag.width+e.clientX-drag.x));render();
  });
  const finish=()=>{if(!drag)return;drag=undefined;divider.classList.remove('dragging');save();};
  divider.addEventListener('pointerup',finish);divider.addEventListener('pointercancel',finish);divider.addEventListener('lostpointercapture',finish);
  divider.addEventListener('keydown',e=>{
    const {min,max}=bounds(),step=e.shiftKey?40:10;
    const next=e.key==='ArrowLeft'?width()-step:e.key==='ArrowRight'?width()+step:e.key==='Home'?min:e.key==='End'?max:undefined;
    if(next===undefined)return;e.preventDefault();wanted=Math.max(min,Math.min(max,next));render();save();
  });
  divider.addEventListener('dblclick',()=>{wanted=options.initial;render();save();});
  new ResizeObserver(render).observe(container);
  render();
  return divider;
}
