import { schema } from './editor/document.ts';
import { readCollaboration } from './providers/collaboration.ts';
import { readWriting } from './providers/writing.ts';
import type { Collaboration } from './providers/collaboration.ts';
import type { WritingPreferences } from './providers/writing.ts';
import type { ContributionLength } from './providers/types.ts';

export interface EditorSnapshot { doc: any; versions: { id: string; entries: { label: string; time: number; node: any }[] }[] }
export interface StoryReference { id: string; kind: 'character' | 'location' | 'plot' | 'note' | 'bookmark' | 'annotation'; name: string; text: string; passageId: string; quote: string }
export interface StorySnapshot {
  format: 1; title: string; editor: EditorSnapshot; notes: string; collaboration: Collaboration;
  writing: WritingPreferences; length: ContributionLength; direction: string;
  mode: 'automatic' | 'manual'; paused: boolean; references: StoryReference[];
  appearance: { theme: 'midnight' | 'paper'; size: number; leading: number; margin: number; paragraph: number; font: 'literary' | 'georgia'; typewriter: boolean };
}
export interface SavedStory { id: string; revision: number; updated: number; snapshot: StorySnapshot }
export interface StorySummary { id: string; title: string; revision: number; updated: number; words: number }
const object = (v: any) => v && typeof v === 'object' && !Array.isArray(v);
function text(v: unknown, max: number) { if (typeof v !== 'string' || v.length > max) throw new Error('Invalid or oversized story field.'); return v; }
function number(v: unknown, min: number, max: number) { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('Invalid story setting.'); return v; }
export function validateEditor(value: any): EditorSnapshot {
  if (!object(value) || !Array.isArray(value.versions) || value.versions.length > 20000) throw new Error('Invalid document history.');
  const checkNode = (json: any, root: boolean) => {
    // The schema is shallow; reject deeply nested input before ProseMirror recursion.
    const visit = (n: any, depth: number) => {
      if (!object(n) || depth > 3 || (n.content && !Array.isArray(n.content))) throw new Error('Invalid document structure.');
      if (n.attrs) {
        if (!object(n.attrs)) throw new Error('Invalid document attributes.');
        if (n.attrs.passageId !== undefined && n.attrs.passageId !== null) text(n.attrs.passageId, 100);
        if (n.attrs.author !== undefined && !['human', 'ai'].includes(n.attrs.author)) throw new Error('Invalid authorship.');
        for (const key of ['name', 'revised']) if (n.attrs[key] !== undefined) text(n.attrs[key], 200);
        if (n.attrs.level !== undefined && ![1, 2].includes(n.attrs.level)) throw new Error('Invalid heading.');
      }
      for (const child of n.content ?? []) visit(child, depth + 1);
    };
    visit(json, 0); const node = schema.nodeFromJSON(json); node.check();
    if (root ? node.type !== schema.nodes.doc : !node.isTextblock) throw new Error('Invalid document node.');
    return node.toJSON();
  };
  const doc = checkNode(value.doc, true);
  const ids = new Set<string>();
  for (const n of doc.content ?? []) if (n.attrs?.passageId) { if (ids.has(n.attrs.passageId)) throw new Error('Duplicate passage identity.'); ids.add(n.attrs.passageId); }
  const versions = value.versions.map((v: any) => {
    if (!object(v) || !Array.isArray(v.entries) || v.entries.length > 5000) throw new Error('Invalid passage history.');
    return { id: text(v.id, 100), entries: v.entries.map((e: any) => ({ label: text(e.label, 200), time: number(e.time, 0, Number.MAX_SAFE_INTEGER), node: checkNode(e.node, false) })) };
  });
  return { doc, versions };
}
export function validateStory(v: any): StorySnapshot {
  if (!object(v) || v.format !== 1 || !object(v.appearance) || !Array.isArray(v.references) || v.references.length > 10000) throw new Error('Unsupported or invalid story format.');
  if (!['brief', 'balanced', 'detailed'].includes(v.length) || !['automatic', 'manual'].includes(v.mode)) throw new Error('Invalid writing settings.');
  const a = v.appearance;
  if (!['midnight', 'paper'].includes(a.theme) || !['literary', 'georgia'].includes(a.font)) throw new Error('Invalid appearance.');
  const referenceIds = new Set<string>();
  const references = v.references.map((r: any): StoryReference => {
    if (!object(r) || !['character', 'location', 'plot', 'note', 'bookmark', 'annotation'].includes(r.kind)) throw new Error('Invalid story reference.');
    const id = text(r.id, 100); if (!id || referenceIds.has(id)) throw new Error('Duplicate reference.'); referenceIds.add(id);
    return { id, kind: r.kind, name: text(r.name, 120), text: text(r.text, 10000), passageId: text(r.passageId, 100), quote: text(r.quote, 2000) };
  });
  return { format: 1, title: text(v.title, 120), editor: validateEditor(v.editor), notes: text(v.notes, 4000), collaboration: readCollaboration(v.collaboration),
    writing: readWriting(v.writing), length: v.length, direction: text(v.direction, 1000), mode: v.mode, paused: v.paused === true, references,
    appearance: { theme: a.theme, size: number(a.size, 16, 26), leading: number(a.leading, 1.5, 2.2), margin: number(a.margin, 24, 96), paragraph: number(a.paragraph, .4, 2), font: a.font, typewriter: a.typewriter === true } };
}
