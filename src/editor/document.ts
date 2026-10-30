import { Schema, Slice, Fragment } from 'prosemirror-model';
import { EditorState, Plugin, PluginKey } from 'prosemirror-state';
import type { Command, Transaction } from 'prosemirror-state';
import { history, closeHistory } from 'prosemirror-history';
import { baseKeymap } from 'prosemirror-commands';
import { keymap } from 'prosemirror-keymap';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { Node } from 'prosemirror-model';
import { passageAttrs, passageIdentity, newPassage } from './passages.ts';
import type { EditorSnapshot } from '../story.ts';
import { mapAnchor } from './ranges.ts';
import type { TextAnchor, RangeRevision, Occurrence } from './ranges.ts';

export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*', attrs: passageAttrs, parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] },
    heading: { group: 'block', content: 'inline*', attrs: { ...passageAttrs, level: { default: 2 } }, parseDOM: [{ tag: 'h1', attrs: { level: 1 } }, { tag: 'h2', attrs: { level: 2 } }], toDOM: node => [node.attrs.level === 1 ? 'h1' : 'h2', 0] },
    horizontal_rule: { group: 'block', attrs: { passageId: { default: null }, name: { default: '' } }, parseDOM: [{ tag: 'hr' }], toDOM: node => ['hr', { 'data-scene-name': node.attrs.name }] },
    hard_break: { inline: true, group: 'inline', selectable: false, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'] },
    text: { group: 'inline' },
  },
  marks: {
    strong: { parseDOM: [{ tag: 'strong' }, { tag: 'b' }], toDOM: () => ['strong', 0] },
    em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
    underline: { parseDOM: [{ tag: 'u' }], toDOM: () => ['u', 0] },
    strike: { parseDOM: [{ tag: 's' }], toDOM: () => ['s', 0] },
  },
});

interface ActiveContribution { id: string; from: number; to: number; sourceChanged: boolean }
export const generationKey = new PluginKey<ActiveContribution | null>('generation');
const origin = 'generation';

export const insertLineBreak: Command = (state, dispatch) => {
  if (dispatch) dispatch(state.tr.replaceSelectionWith(schema.nodes.hard_break.create()).scrollIntoView());
  return true;
};

export function touchesContribution(tr: Transaction, range: ActiveContribution): boolean {
  let { from, to } = range;
  for (const map of tr.mapping.maps) {
    let touches = false;
    map.forEach((start, end) => {
      if (start <= to && end >= from) touches = true;
    });
    if (touches) return true;
    from = map.map(from, 1); to = map.map(to, -1);
  }
  return false;
}

const generation = new Plugin<ActiveContribution | null>({
  key: generationKey,
  state: {
    init: () => null,
    apply(tr, value) {
      const meta = tr.getMeta(generationKey);
      if (meta?.type === 'begin') return meta.range;
      if (meta?.type === 'end') return null;
      if (!value || !tr.docChanged) return value;
      return {
        ...value, from: tr.mapping.map(value.from, -1), to: tr.mapping.map(value.to, 1),
        sourceChanged: value.sourceChanged || tr.getMeta('origin') !== origin,
      };
    },
  },
  props: {
    decorations(state) {
      const active = generationKey.getState(state);
      if (!active) return null;
      const decorations: Decoration[] = [];
      state.doc.nodesBetween(active.from, active.to, (node, pos) => {
        if (node.isTextblock) decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: 'ai-writing' }));
      });
      return DecorationSet.create(state.doc, decorations);
    },
  },
});

/** Structured manuscript with explicit generation ranges and serializable alternatives. */
export interface PassageSnapshot { id: string; node: Node }
export interface PassageVersion { label: string; time: number; node: Node }
export class StudioDocument {
  state: EditorState;
  onChange: (transaction: Transaction) => void = () => {};
  onInterrupt: (id: string) => void = () => {};
  readonly versions = new Map<string, PassageVersion[]>();
  revision = 0;
  anchors: TextAnchor[] = [];
  rangeRevisions: RangeRevision[] = [];
  occurrences: Occurrence[] = [];

  constructor(paragraphs: string[] = [''], extraPlugins: Plugin[] = []) {
    this.state = EditorState.create({
      schema,
      doc: schema.nodes.doc.create(null, paragraphs.map(text => schema.nodes.paragraph.create(newPassage(), text ? schema.text(text) : undefined))),
      plugins: [generation, passageIdentity, history(), ...extraPlugins, keymap(baseKeymap)],
    });
  }

  get active() { return generationKey.getState(this.state) ?? null; }
  get text() { return this.state.doc.textBetween(0, this.state.doc.content.size, '\n\n', '\n'); }

  serialize(referenceAnchors: Iterable<string> = []): EditorSnapshot {
    const retained = new Set([...this.rangeRevisions.map(r => r.anchorId), ...this.occurrences.map(o => o.anchorId), ...referenceAnchors]);
    return { doc: this.state.doc.toJSON(), revision: this.revision, anchors: structuredClone(this.anchors.filter(a => retained.has(a.id))), rangeRevisions: structuredClone(this.rangeRevisions), occurrences: structuredClone(this.occurrences), versions: Array.from(this.versions, ([id, entries]) => ({ id, entries: entries.map(v => ({ label: v.label, time: v.time, node: v.node.toJSON() })) })) };
  }
  static load(snapshot: EditorSnapshot, extraPlugins: Plugin[] = []) {
    const document = new StudioDocument([''], extraPlugins);
    document.state = EditorState.create({ schema, doc: schema.nodeFromJSON(snapshot.doc), plugins: document.state.plugins });
    for (const group of snapshot.versions) document.versions.set(group.id, group.entries.map(v => ({ ...v, node: schema.nodeFromJSON(v.node) })));
    document.revision = snapshot.revision ?? 0;
    document.anchors = structuredClone(snapshot.anchors ?? []);
    document.rangeRevisions = structuredClone(snapshot.rangeRevisions ?? []);
    document.occurrences = structuredClone(snapshot.occurrences ?? []);
    // No pending generation or transport is restored from disk.
    return document;
  }

  dispatch = (tr: Transaction) => {
    const active = this.active;
    if (active && tr.docChanged && tr.getMeta('origin') !== origin && touchesContribution(tr, active)) {
      // Abort the transport before applying the human change; late chunks lose their anchor.
      this.onInterrupt(active.id);
      tr.setMeta(generationKey, { type: 'end' });
    }
    const result = this.state.applyTransaction(tr);
    for (const transaction of result.transactions) if (transaction.docChanged) {
      this.anchors = this.anchors.map(a => mapAnchor(a, transaction));
      this.revision++;
    }
    this.state = result.state;
    this.onChange(tr);
  };

  begin(id: string, generationId = ''): void {
    if (this.active) throw new Error('A contribution is already active.');
    const doc = this.state.doc;
    const trailingBlank = doc.lastChild?.type === schema.nodes.paragraph && !doc.lastChild.content.size;
    const from = trailingBlank ? doc.content.size - doc.lastChild!.nodeSize : doc.content.size;
    const nodes = [schema.nodes.paragraph.create({ ...newPassage('ai'), generationId })];
    if (!trailingBlank) nodes.push(schema.nodes.paragraph.create(newPassage()));
    const tr = closeHistory(this.state.tr.insert(from, nodes));
    tr.setMeta('origin', origin).setMeta('addToHistory', false);
    tr.setMeta(generationKey, { type: 'begin', range: { id, from, to: from + 2, sourceChanged: false } });
    this.dispatch(tr);
  }

  append(id: string, text: string): boolean {
    const active = this.active;
    if (!active || active.id !== id || !text) return false;
    // Keep one stable range while streaming; finish splits blank-line paragraph boundaries.
    const tr = this.state.tr.insertText(text, active.to - 1);
    tr.setMeta('origin', origin).setMeta('addToHistory', false);
    this.dispatch(tr);
    return true;
  }

  finish(id: string): void {
    if (this.active?.id !== id) return;
    const { from, to } = this.active;
    const node = this.state.doc.nodeAt(from);
    const parts = node?.textContent.split(/\n\s*\n/);
    if (node && parts && parts.length > 1) {
      const nodes = parts.map((text, i) => schema.nodes.paragraph.create(i ? { ...newPassage('ai'), generationId: node.attrs.generationId } : node.attrs, text ? schema.text(text) : undefined));
      this.dispatch(this.state.tr.replaceWith(from, to, nodes).setMeta('origin', origin).setMeta('addToHistory', false).setMeta(generationKey, { type: 'end' }));
      return;
    }
    this.dispatch(this.state.tr.setMeta(generationKey, { type: 'end' }).setMeta('addToHistory', false));
  }

  passage(id: string): { node: Node; pos: number } | undefined {
    let found: { node: Node; pos: number } | undefined;
    this.state.doc.forEach((node, pos) => { if (node.attrs.passageId === id) found = { node, pos }; });
    return found;
  }
  anchor(from = this.state.selection.from, to = this.state.selection.to): TextAnchor | undefined {
    const quote = this.state.doc.textBetween(from, to, '\n\n', '\n');
    if (from >= to || !quote.trim()) return;
    const anchor = { id: crypto.randomUUID(), from, to, quote, revision: this.revision, valid: true };
    this.anchors.push(anchor); return anchor;
  }
  range(id: string) { return this.anchors.find(a => a.id === id && a.valid); }
  /** Preview acceptance is an atomic, undoable edit; unselected content is never rebuilt. */
  reviseRange(id: string, text: string, label: string, generationId = ''): boolean {
    const anchor = this.range(id); if (!anchor || this.active || !text.trim()) return false;
    const { from, to } = anchor; const before = this.state.doc.slice(from, to);
    const original = this.state.doc.textBetween(from, to, '\n\n', '\n');
    const replacement = (original.match(/^\s*/)?.[0] ?? '') + text.trim() + (original.match(/\s*$/)?.[0] ?? '');
    if (replacement === original) return false;
    const tr = closeHistory(this.state.tr).setMeta('origin', 'revision');
    if (this.state.doc.resolve(from).sameParent(this.state.doc.resolve(to)) && !/[\r\n]/.test(original + replacement)) {
      let prefix = 0, suffix = 0;
      while (prefix < original.length && prefix < replacement.length && original[prefix] === replacement[prefix]) prefix++;
      while (suffix < original.length - prefix && suffix < replacement.length - prefix && original[original.length - 1 - suffix] === replacement[replacement.length - 1 - suffix]) suffix++;
      const middle = replacement.slice(prefix, replacement.length - suffix);
      const marks = this.state.doc.resolve(from + prefix).marks();
      tr.replaceWith(from + prefix, to - suffix, middle ? schema.text(middle, marks) : Fragment.empty);
    } else {
      const marks = this.state.doc.resolve(from).marks();
      const author = this.state.doc.resolve(from).parent.attrs.author ?? 'human';
      const blocks = replacement.split(/\n\s*\n/).map(part => schema.nodes.paragraph.create(newPassage(author), part.split('\n').flatMap((line, i) => [...(i ? [schema.nodes.hard_break.create()] : []), ...(line ? [schema.text(line, marks)] : [])])));
      tr.replaceRange(from, to, new Slice(Fragment.from(blocks), 1, 1));
    }
    const end = tr.mapping.map(to, 1);
    if (before.eq(tr.doc.slice(from, end))) return false;
    tr.doc.nodesBetween(from, end, (node, pos) => { if (node.isTextblock) tr.setNodeMarkup(pos, undefined, { ...node.attrs, revised: `Selection · ${label}`, generationId }); });
    this.dispatch(tr);
    const after = this.state.doc.slice(from, end);
    const updated = this.anchors.find(a => a.id === id)!;
    Object.assign(updated, { from, to: end, valid: true, quote: this.state.doc.textBetween(from, end, '\n\n', '\n') });
    this.rangeRevisions.push({ id: crypto.randomUUID(), anchorId: id, label, time: Date.now(), before: before.toJSON(), after: after.toJSON(), restored: false, generationId });
    this.dispatch(closeHistory(this.state.tr).setMeta('addToHistory', false));
    return true;
  }
  restoreRange(id: string): boolean {
    const version = this.rangeRevisions.find(v => v.id === id); if (!version || this.active) return false;
    const anchor = this.range(version.anchorId); if (!anchor) return false;
    const expected = Slice.fromJSON(schema, version.restored ? version.before : version.after);
    const content = (slice: Slice) => JSON.stringify(slice.toJSON(), (key, value) => key === 'attrs' && value?.passageId ? { level: value.level } : value);
    if (content(this.state.doc.slice(anchor.from, anchor.to)) !== content(expected)) return false;
    const replacement = Slice.fromJSON(schema, version.restored ? version.after : version.before);
    const tr = closeHistory(this.state.tr.replace(anchor.from, anchor.to, replacement)).setMeta('origin', 'revision');
    const from = anchor.from, to = tr.mapping.map(anchor.to, 1);
    this.dispatch(tr);
    Object.assign(this.anchors.find(a => a.id === anchor.id)!, { from, to, valid: true, quote: this.state.doc.textBetween(from, to, '\n\n', '\n') });
    version.restored = !version.restored;
    this.dispatch(closeHistory(this.state.tr).setMeta('addToHistory', false)); return true;
  }
  snapshot(id: string): PassageSnapshot | undefined {
    const found = this.passage(id); return found ? { id, node: found.node } : undefined;
  }
  unchanged(snapshot: PassageSnapshot): boolean { return this.passage(snapshot.id)?.node.eq(snapshot.node) ?? false; }
  private remember(id: string, node: Node, label: string) {
    const versions = this.versions.get(id) ?? [];
    if (!versions.at(-1)?.node.eq(node)) versions.push({ node, label, time: Date.now() });
    this.versions.set(id, versions);
  }
  revise(snapshot: PassageSnapshot, text: string, action: string, generationId = ''): boolean {
    if (this.active || !this.unchanged(snapshot) || !text.trim()) return false;
    const found = this.passage(snapshot.id)!;
    // An action replaces one passage. Keep line breaks inside it so its identity/history stays intact.
    const content = text.trim().split('\n').flatMap((line, i) => [...(i ? [schema.nodes.hard_break.create()] : []), ...(line ? [schema.text(line)] : [])]);
    const node = found.node.type.create({ ...found.node.attrs, revised: action, humanEdited: false, generationId }, content);
    if (node.content.eq(found.node.content)) return false;
    this.remember(snapshot.id, found.node, found.node.attrs.humanEdited && found.node.attrs.revised ? 'Your edits' : found.node.attrs.revised || 'Original');
    this.dispatch(closeHistory(this.state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, node)).setMeta('origin', 'revision'));
    this.remember(snapshot.id, node, action);
    this.dispatch(closeHistory(this.state.tr).setMeta('addToHistory', false));
    return true;
  }
  restore(snapshot: PassageSnapshot, index: number): boolean {
    if (this.active || !this.unchanged(snapshot)) return false;
    const version = this.versions.get(snapshot.id)?.[index]; const found = this.passage(snapshot.id);
    if (!version || !found) return false;
    this.remember(snapshot.id, found.node, found.node.attrs.humanEdited ? 'Your edits' : found.node.attrs.revised || 'Original');
    const node = version.node.type.create({ ...version.node.attrs, revised: `Restored ${version.label}`, passageId: snapshot.id }, version.node.content);
    this.dispatch(closeHistory(this.state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, node)).setMeta('origin', 'revision'));
    this.remember(snapshot.id, node, `Restored ${version.label}`);
    this.dispatch(closeHistory(this.state.tr).setMeta('addToHistory', false));
    return true;
  }
}
