export function confirmAction(title: string, message: string, action = 'Delete', danger = true): Promise<boolean> {
  const previous = document.activeElement as HTMLElement | null;
  const dialog = document.createElement('dialog'); dialog.className = 'studio-dialog confirm-dialog';
  const heading = document.createElement('h2'); heading.id = `confirm-${crypto.randomUUID()}`; heading.textContent = title;
  dialog.setAttribute('aria-labelledby', heading.id);
  const header = document.createElement('header'); header.append(heading);
  const body = document.createElement('p'); body.className = 'dialog-body'; body.textContent = message;
  const footer = document.createElement('footer');
  const cancel = document.createElement('button'); cancel.textContent = 'Cancel';
  const accept = document.createElement('button'); accept.textContent = action; accept.className = danger ? 'danger-button' : 'primary';
  footer.append(cancel, accept); dialog.append(header, body, footer); document.body.append(dialog);
  return new Promise(resolve => {
    let accepted = false;
    cancel.onclick = () => dialog.close(); accept.onclick = () => { accepted = true; dialog.close(); };
    dialog.onclose = () => { dialog.remove(); if (previous?.isConnected) previous.focus({ preventScroll: true }); resolve(accepted); };
    dialog.showModal(); cancel.focus();
  });
}
