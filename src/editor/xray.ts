import type { Node } from 'prosemirror-model';
import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { StoryReference } from '../story.ts';
import type { TextAnchor, Occurrence } from './ranges.ts';

export interface Mention { from: number; to: number; text: string; candidates: string[]; confirmed: boolean; anchorId?: string }
const word = (character: string | undefined) => !!character && /[\p{L}\p{N}_]/u.test(character);
export function findMentions(doc: Node, records: StoryReference[], anchors: TextAnchor[], occurrences: Occurrence[]): Mention[] {
  records = records.filter(r => !r.discovery || !['dismissed','merged'].includes(r.discovery.status) && anchors.some(a => a.id === r.discovery!.sourceAnchorId && a.valid));
  const explicit = occurrences.flatMap(o => { const a = anchors.find(a => a.id === o.anchorId && a.valid); return a ? [{ ...a, entityId: o.entityId }] : []; });
  const result: Mention[] = explicit.filter(a => a.entityId && records.some(r => r.id === a.entityId)).map(a => ({ from: a.from, to: a.to, text: a.quote, candidates: [a.entityId!], confirmed: true, anchorId: a.id }));
  const names = new Map<string, Set<string>>();
  for (const r of records.filter(r => ['character', 'location', 'lore', 'plot'].includes(r.kind))) for (const name of [r.name, ...(r.aliases ?? [])]) {
    const key = name.trim(); if (!key) continue;
    const ids = names.get(key) ?? new Set(); ids.add(r.id); names.set(key, ids);
  }
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    // textBetween uses one character for hard breaks, preserving ProseMirror offsets across marks.
    const text = node.textBetween(0, node.content.size, '', '\n');
    const candidates: Mention[] = [];
    for (const [name, ids] of names) {
      const pattern = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
      for (const match of text.matchAll(pattern)) {
        const start = match.index, end = start + match[0].length;
        if ((!word(name[0]) || !word(text[start - 1])) && (!word(name.at(-1)) || !word(text[end]))) {
          const existing = candidates.find(m => m.from === pos + 1 + start && m.to === pos + 1 + end);
          if (existing) existing.candidates = [...new Set([...existing.candidates, ...ids])];
          else candidates.push({ from: pos + 1 + start, to: pos + 1 + end, text: text.slice(start, end), candidates: [...ids], confirmed: false });
        }
      }
    }
    // Prefer the most specific full phrase; never silently pick between shared aliases.
    candidates.sort((a, b) => (b.to - b.from) - (a.to - a.from) || a.from - b.from);
    for (const m of candidates) if (!explicit.some(a => a.from < m.to && a.to > m.from) && !result.some(a => a.from < m.to && a.to > m.from)) result.push(m);
    return false;
  });
  return result.sort((a, b) => a.from - b.from);
}
export const xrayKey = new PluginKey<DecorationSet>('xray');
export const xrayPlugin = new Plugin<DecorationSet>({ key: xrayKey,
  state: { init: () => DecorationSet.empty, apply(tr, set) { return tr.getMeta(xrayKey) ?? set.map(tr.mapping, tr.doc); } },
  props: { decorations: state => xrayKey.getState(state) },
});
export function xrayDecorations(doc: Node, mentions: Mention[]) {
  return DecorationSet.create(doc, mentions.map((m, i) => Decoration.inline(m.from, m.to, {
    class: `xray-mention ${m.confirmed ? 'confirmed' : m.candidates.length > 1 ? 'ambiguous' : 'suggested'}`,
    'data-mention': String(i), title: m.confirmed ? 'Linked story reference' : m.candidates.length > 1 ? 'Ambiguous name · choose a reference' : 'Possible reference · review link',
  })));
}
