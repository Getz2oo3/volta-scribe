import { Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { closeHistory } from 'prosemirror-history';
import type { Node } from 'prosemirror-model';
import type { StudioDocument } from './document.ts';
type Match = { from: number; to: number };
type Search = { query: string; sensitive: boolean; matches: Match[] };
export function findMatches(doc: Node, query: string, sensitive = false): Match[] {
  const matches: Match[] = []; if (!query) return matches;
  // Escape literal punctuation. Regex indices preserve Unicode positions when case folding changes length.
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), sensitive ? 'gu' : 'giu');
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const text = node.textBetween(0, node.content.size, '', '\n');
    for (const match of text.matchAll(pattern)) matches.push({ from: pos + 1 + match.index!, to: pos + 1 + match.index! + match[0].length });
    return false;
  });
  return matches;
}
export const searchKey = new PluginKey<Search>('manuscript-search');
export const searchPlugin = new Plugin<Search>({
  key: searchKey,
  state: {
    init: () => ({ query: '', sensitive: false, matches: [] }),
    apply(tr, previous) {
      const options = tr.getMeta(searchKey) ?? previous;
      return tr.docChanged || tr.getMeta(searchKey) ? { ...options, matches: findMatches(tr.doc, options.query, options.sensitive) } : previous;
    },
  },
  props: { decorations: state => DecorationSet.create(state.doc, (searchKey.getState(state)?.matches ?? []).map(m => Decoration.inline(m.from, m.to, { class: 'search-match' }))) },
});
export function replaceMatches(document: StudioDocument, replacement: string, all: boolean): number {
  const matches = searchKey.getState(document.state)?.matches ?? [];
  const selection = document.state.selection;
  const selected = all ? matches : matches.filter(m => m.from === selection.from && m.to === selection.to);
  if (!selected.length) return 0;
  const tr = closeHistory(document.state.tr);
  for (const m of [...selected].reverse()) replacement ? tr.insertText(replacement, m.from, m.to) : tr.delete(m.from, m.to);
  document.dispatch(tr); document.dispatch(closeHistory(document.state.tr)); return selected.length;
}
export const findMarkup = `<section id="find-panel" hidden aria-label="Find and replace"><input id="find-text" aria-label="Find in manuscript" placeholder="Find in manuscript"><input id="replace-text" aria-label="Replacement text" placeholder="Replace with"><label><input id="find-case" type="checkbox"> Match case</label><button id="find-prev">Previous</button><button id="find-next">Next</button><button id="replace-one">Replace</button><button id="replace-all">Replace all</button><span id="find-count" role="status"></span><button id="find-close" aria-label="Close find and replace">×</button></section>`;
export function setupSearch(document: () => StudioDocument, focus: () => void) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => window.document.getElementById(id) as T;
  function refresh() { const count = searchKey.getState(document().state)?.matches.length ?? 0; get('find-count').textContent = `${count} ${count === 1 ? 'match' : 'matches'}`; }
  function query() { const d = document(); d.dispatch(d.state.tr.setMeta(searchKey, { query: get<HTMLInputElement>('find-text').value, sensitive: get<HTMLInputElement>('find-case').checked }).setMeta('addToHistory', false)); refresh(); }
  function next(back = false) {
    const d = document(); const matches = searchKey.getState(d.state)?.matches ?? []; if (!matches.length) return;
    const pos = d.state.selection.from;
    const m = back ? matches.findLast(m => m.from < pos) ?? matches.at(-1)! : matches.find(m => m.from > pos) ?? matches[0];
    d.dispatch(d.state.tr.setSelection(TextSelection.create(d.state.doc, m.from, m.to)).scrollIntoView());
  }
  get('find-text').oninput = query; get('find-case').onchange = query;
  get('find-next').onclick = () => next(); get('find-prev').onclick = () => next(true);
  get('find-text').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); next(e.shiftKey); } };
  get('replace-one').onclick = () => { replaceMatches(document(), get<HTMLInputElement>('replace-text').value, false); next(); refresh(); };
  get('replace-all').onclick = () => { replaceMatches(document(), get<HTMLInputElement>('replace-text').value, true); refresh(); };
  const close = () => { get('find-panel').hidden = true; get<HTMLInputElement>('find-text').value = ''; query(); focus(); };
  get('find-close').onclick = close;
  return { open() { get('find-panel').hidden = false; get('find-text').focus(); query(); }, close, refresh, reset: query };
}
