/** Keep the disclosure outside the scroller, and follow output only at its tail. */
export function setupThinkingPane(details: HTMLDetailsElement, scroller: HTMLElement, field: HTMLElement, kind: HTMLElement) {
  let following = true;
  let frame = 0;
  const summary = details.querySelector('summary')!;
  function followTail() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (details.open && following) scroller.scrollTop = scroller.scrollHeight;
    });
  }
  scroller.addEventListener('scroll', () => {
    following = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 12;
  });
  details.addEventListener('toggle', () => {
    summary.textContent = details.open ? 'Hide thinking details' : 'Show thinking details';
    if (details.open) { following = true; followTail(); }
  });
  return {
    reset() {
      cancelAnimationFrame(frame); frame = 0;
      field.textContent = ''; kind.textContent = '';
      details.hidden = true; details.open = false;
      summary.textContent = 'Show thinking details';
      scroller.scrollTop = 0; following = true;
    },
    append(event: { text: string; kind: string }) {
      details.hidden = false;
      kind.textContent = event.kind === 'summary' ? 'Provider-supplied summary · separate from your story' : 'Model-supplied thinking output · separate from your story';
      const remaining = 16000 - (field.textContent?.length ?? 0);
      if (remaining > 0) field.append(document.createTextNode(event.text.slice(0, remaining)));
      followTail();
    },
  };
}
