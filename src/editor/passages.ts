import { Plugin } from 'prosemirror-state';
import { isHistoryTransaction } from 'prosemirror-history';
import type { Node } from 'prosemirror-model';
import type { NodeView } from 'prosemirror-view';
import { Mapping } from 'prosemirror-transform';

export const passageAttrs = {
  passageId: { default: null }, author: { default: 'human' }, createdAt: { default: 0 },
  revised: { default: '' }, humanEdited: { default: false }, mixed: { default: false }, generationId: { default: '' },
};
export const newPassage = (author = 'human') => ({ passageId: crypto.randomUUID(), author, createdAt: Date.now() });

/** Splits and pasted blocks must never share an action/history identity. */
export const passageIdentity = new Plugin({
  appendTransaction(transactions, oldState, state) {
    if (!transactions.some(tr => tr.docChanged)) return null;
    const old = new Map<string, Node>();
    oldState.doc.forEach(node => { if (node.attrs.passageId) old.set(node.attrs.passageId, node); });
    const human = transactions.some(tr => tr.docChanged && !tr.getMeta('origin') && !isHistoryTransaction(tr));
    const mapping = new Mapping(); for (const transaction of transactions) mapping.appendMapping(transaction.mapping);
    const sources: { from: number; to: number; author: string; mixed: boolean }[] = [];
    if (human) oldState.doc.forEach((node, pos) => {
      if (!node.isTextblock || !node.content.size) return;
      const from = mapping.map(pos + 1, 1), to = mapping.map(pos + node.nodeSize - 1, -1);
      if (from < to) sources.push({ from, to, author: node.attrs.author, mixed: node.attrs.mixed });
    });
    const seen = new Set<string>(); const tr = state.tr;
    state.doc.forEach((node, pos) => {
      if (!node.isTextblock && node.type.name !== 'horizontal_rule') return;
      let attrs = node.attrs;
      if (!attrs.passageId || seen.has(attrs.passageId)) {
        attrs = { ...attrs, ...newPassage(node.content.size ? attrs.author : 'human'), revised: '', humanEdited: !!node.content.size && attrs.author === 'ai' };
      } else if (node.isTextblock && human && old.has(attrs.passageId) && !old.get(attrs.passageId)!.content.eq(node.content)) {
        attrs = { ...attrs, humanEdited: true };
      }
      seen.add(attrs.passageId);
      const origins = sources.filter(s => s.from < pos + node.nodeSize - 1 && s.to > pos + 1);
      if (origins.some(s => s.mixed) || new Set(origins.map(s => s.author)).size > 1) attrs = { ...attrs, mixed: true };
      if (attrs !== node.attrs) tr.setNodeMarkup(pos, undefined, attrs);
    });
    return tr.docChanged ? tr.setMeta('addToHistory', false).setMeta('origin', 'metadata') : null;
  },
});

export function passageView(node: Node, open: (id: string, button: HTMLButtonElement) => void): NodeView {
  const dom = document.createElement('div'); dom.className = 'passage';
  const button = document.createElement('button'); button.className = 'passage-action'; button.contentEditable = 'false'; button.type = 'button'; button.textContent = '⋮';
  button.setAttribute('aria-haspopup', 'dialog');
  const contentDOM = document.createElement(node.type.name === 'heading' ? node.attrs.level === 1 ? 'h1' : 'h2' : 'p');
  const badge = document.createElement('span'); badge.className = 'passage-revised'; badge.contentEditable = 'false';
  dom.append(button, contentDOM, badge);
  let current = node;
  function render() {
    dom.dataset.author = current.attrs.mixed ? 'mixed' : current.attrs.author;
    dom.dataset.passageId = current.attrs.passageId;
    dom.classList.toggle('empty-passage', !current.content.size);
    const author = current.attrs.mixed ? 'Human + AI (mixed)' : current.attrs.author === 'ai' ? 'AI' : 'Human';
    const edited = current.attrs.humanEdited ? ' · edited by you' : '';
    const revised = current.attrs.revised ? ` · Revised: ${current.attrs.revised}` : '';
    button.setAttribute('aria-label', `${author} paragraph actions${revised}${edited}`);
    button.title = `${author} origin · ${new Date(current.attrs.createdAt).toLocaleString()}${revised}${edited}`;
    button.disabled = !current.content.size;
    badge.textContent = current.attrs.revised ? `Revised · ${current.attrs.revised}${edited}` : '';
    badge.hidden = !current.attrs.revised;
  }
  button.onmousedown = event => event.preventDefault();
  button.onclick = () => open(current.attrs.passageId, button);
  render();
  return { dom, contentDOM, update(next) { if (next.type !== node.type || next.attrs.level !== node.attrs.level) return false; current = next; render(); return true; },
    stopEvent: event => button.contains(event.target as globalThis.Node),
    ignoreMutation: mutation => mutation.type !== 'selection' && !contentDOM.contains(mutation.target),
  };
}
