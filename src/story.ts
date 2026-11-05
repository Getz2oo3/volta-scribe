import { schema } from './editor/document.ts';
import { readCollaboration } from './providers/collaboration.ts';
import { readWriting } from './providers/writing.ts';
import type { Collaboration } from './providers/collaboration.ts';
import type { WritingPreferences } from './providers/writing.ts';
import type { ContributionLength } from './providers/types.ts';
import { Slice } from 'prosemirror-model';
import type { TextAnchor, RangeRevision, Occurrence } from './editor/ranges.ts';
import type { DiscoveryEvidence, DiscoveryScan } from './discovery.ts';
import { readDiscoveryFailure } from './discovery.ts';
import { validateMemory } from './continuity.ts';
import type { MemoryRecord } from './continuity.ts';
import { validateContextReport } from './retrieval.ts';
import type { ContextReport } from './retrieval.ts';

export interface EditorSnapshot { doc: any; versions: { id: string; entries: { label: string; time: number; node: any }[] }[]; revision?: number; anchors?: TextAnchor[]; rangeRevisions?: RangeRevision[]; occurrences?: Occurrence[] }
export interface StoryReference { id: string; kind: 'character' | 'location' | 'lore' | 'plot' | 'note' | 'bookmark' | 'annotation' | 'instruction'; name: string; text: string; passageId: string; quote: string; aliases?: string[]; enabled?: boolean; scope?: 'story' | 'passage'; anchorId?: string; createdAt?: number; updatedAt?: number; discovery?: DiscoveryEvidence }
export interface GenerationRecord { id: string; time: number; sourceRevision: number; provider: string; model: string; action: string; status: 'running' | 'completed' | 'interrupted' | 'failed'; output: string; settings: string; sourceChanged: boolean; context?:ContextReport }
export interface StorySnapshot {
  format: 1; title: string; editor: EditorSnapshot; notes: string; collaboration: Collaboration;
  writing: WritingPreferences; length: ContributionLength; direction: string;
  mode: 'automatic' | 'manual'; paused: boolean; references: StoryReference[];
  generations?: GenerationRecord[];
  discoveryScans?: DiscoveryScan[];
  memory?: MemoryRecord[];
  appearance: { theme: 'midnight' | 'paper'; size: number; leading: number; margin: number; paragraph: number; font: 'literary' | 'georgia'; typewriter: boolean; width?: 'comfortable' | 'wide' | 'full'; authorship?: boolean };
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
        for (const key of ['name', 'revised', 'generationId']) if (n.attrs[key] !== undefined) text(n.attrs[key], 200);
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
  const list = (v: any) => { if (v === undefined) return []; if (!Array.isArray(v) || v.length > 20000) throw new Error('Invalid range history.'); return v; };
  const parsedDoc = schema.nodeFromJSON(doc), size = parsedDoc.content.size;
  const anchorIds = new Set<string>();
  const anchors = list(value.anchors).map((a: any): TextAnchor => {
    const id = text(a.id, 100); if (!id || anchorIds.has(id)) throw new Error('Duplicate text anchor.'); anchorIds.add(id);
    const from = number(a.from, 0, size), to = number(a.to, from, size);
    if (!Number.isInteger(from) || !Number.isInteger(to)) throw new Error('Invalid text range.');
    const quote = text(a.quote, 1000000);
    return { id, from, to, quote, revision: number(a.revision, 0, Number.MAX_SAFE_INTEGER), valid: a.valid === true && from < to && parsedDoc.textBetween(from, to, '\n\n', '\n') === quote };
  });
  const slice = (json: any) => {
    const visit = (n: any, depth: number) => { if (!object(n) || depth > 3 || (n.content !== undefined && !Array.isArray(n.content))) throw new Error('Invalid revision content.'); for (const child of n.content ?? []) visit(child, depth + 1); };
    if (!object(json) || !Array.isArray(json.content) || ![0, 1].includes(json.openStart ?? 0) || ![0, 1].includes(json.openEnd ?? 0)) throw new Error('Invalid revision slice.');
    for (const n of json.content) visit(n, 0);
    if (JSON.stringify(json).length > 2000000) throw new Error('Oversized revision.');
    const s = Slice.fromJSON(schema, json); s.content.forEach(n => n.check()); return s.toJSON();
  };
  const revisionIds = new Set<string>();
  const rangeRevisions = list(value.rangeRevisions).map((r: any): RangeRevision => {
    if (!anchorIds.has(r.anchorId)) throw new Error('Missing revision anchor.');
    const id = text(r.id, 100); if (!id || revisionIds.has(id)) throw new Error('Duplicate range revision.'); revisionIds.add(id);
    return { id, anchorId: r.anchorId, label: text(r.label, 200), time: number(r.time, 0, Number.MAX_SAFE_INTEGER), before: slice(r.before), after: slice(r.after), restored: r.restored === true, generationId: text(r.generationId ?? '', 100) };
  });
  const linkedAnchors = new Set<string>();
  const occurrences = list(value.occurrences).map((o: any): Occurrence => { if (!anchorIds.has(o.anchorId) || linkedAnchors.has(o.anchorId)) throw new Error('Missing or duplicate occurrence anchor.'); linkedAnchors.add(o.anchorId); return { anchorId: o.anchorId, entityId: o.entityId === null ? null : text(o.entityId, 100) }; });
  return { doc, versions, revision: number(value.revision ?? 0, 0, Number.MAX_SAFE_INTEGER), anchors, rangeRevisions, occurrences };
}
export function validateStory(v: any): StorySnapshot {
  if (!object(v) || v.format !== 1 || !object(v.appearance) || !Array.isArray(v.references) || v.references.length > 10000) throw new Error('Unsupported or invalid story format.');
  if (!['brief', 'balanced', 'detailed'].includes(v.length) || !['automatic', 'manual'].includes(v.mode)) throw new Error('Invalid writing settings.');
  const a = v.appearance;
  if (!['midnight', 'paper'].includes(a.theme) || !['literary', 'georgia'].includes(a.font)) throw new Error('Invalid appearance.');
  const referenceIds = new Set<string>();
  const editor = validateEditor(v.editor), anchorIds = new Set(editor.anchors?.map(a => a.id));
  const references = v.references.map((r: any): StoryReference => {
    if (!object(r) || !['character', 'location', 'lore', 'plot', 'note', 'bookmark', 'annotation', 'instruction'].includes(r.kind)) throw new Error('Invalid story reference.');
    const id = text(r.id, 100); if (!id || referenceIds.has(id)) throw new Error('Duplicate reference.'); referenceIds.add(id);
    if (r.aliases !== undefined && (!Array.isArray(r.aliases) || r.aliases.length > 100)) throw new Error('Invalid aliases.');
    const metadata: Pick<StoryReference, 'anchorId' | 'createdAt' | 'updatedAt' | 'discovery'> = {};
    if (r.anchorId !== undefined) { metadata.anchorId = text(r.anchorId, 100); if (!anchorIds.has(metadata.anchorId)) throw new Error('Missing reference anchor.'); }
    for (const field of ['createdAt', 'updatedAt'] as const) if (r[field] !== undefined) { metadata[field] = number(r[field], 0, 8640000000000000); if (!Number.isInteger(metadata[field])) throw new Error('Invalid reference timestamp.'); }
    if (r.discovery !== undefined) {
      const d = r.discovery;
      if (!object(d) || !['character','location','lore','plot'].includes(r.kind) || !['suggested','confirmed','dismissed','merged'].includes(d.status) || !anchorIds.has(d.sourceAnchorId)) throw new Error('Invalid discovery evidence.');
      metadata.discovery = { status: d.status, sourceAnchorId: text(d.sourceAnchorId, 100), provider: text(d.provider, 200), model: text(d.model, 200), time: number(d.time, 0, 8640000000000000), edited: d.edited === true, ...(d.mergedInto === undefined ? {} : { mergedInto: text(d.mergedInto, 100) }) };
    }
    return { id, kind: r.kind, name: text(r.name, 120), text: text(r.text, 10000), passageId: text(r.passageId, 100), quote: text(r.quote, 2000), aliases: (r.aliases ?? []).map((a: any) => text(a, 120)), enabled: r.enabled === true, scope: r.scope === 'story' ? 'story' : 'passage', ...metadata };
  });
  if (v.generations !== undefined && (!Array.isArray(v.generations) || v.generations.length > 20000)) throw new Error('Invalid generation history.');
  const generationIds = new Set<string>();
  const generations = (v.generations ?? []).map((g: any): GenerationRecord => {
    if (!['running', 'completed', 'interrupted', 'failed'].includes(g.status)) throw new Error('Invalid generation status.');
    const id = text(g.id, 100); if (!id || generationIds.has(id)) throw new Error('Duplicate generation record.'); generationIds.add(id);
    return { id, time: number(g.time, 0, Number.MAX_SAFE_INTEGER), sourceRevision: number(g.sourceRevision, 0, Number.MAX_SAFE_INTEGER), provider: text(g.provider, 100), model: text(g.model, 200), action: text(g.action, 200), status: g.status, output: text(g.output, 1000000), settings: text(g.settings, 20000), sourceChanged: g.sourceChanged === true, context:validateContextReport(g.context) };
  });
  if (v.discoveryScans !== undefined && (!Array.isArray(v.discoveryScans) || v.discoveryScans.length > 20000)) throw new Error('Invalid discovery scan history.');
  const scans = new Set<string>();
  const discoveryScans = (v.discoveryScans ?? []).map((s: any): DiscoveryScan => { if (!object(s) || typeof s.hash !== 'string' || !/^[a-f0-9]{64}$/.test(s.hash)) throw new Error('Invalid discovery scan.'); const key = text(s.key, 150); if (scans.has(key)) throw new Error('Duplicate discovery scan.'); scans.add(key); if(s.rejected!==undefined&&(!Number.isInteger(s.rejected)||s.rejected<0||s.rejected>24))throw new Error('Invalid discarded-item count.'); return { key, hash: s.hash, ...(s.rejected?{rejected:s.rejected}:{}), ...(s.failure?{failure:readDiscoveryFailure(s.failure)}:{}) }; });
  return { format: 1, title: text(v.title, 120), editor, notes: text(v.notes, 4000), collaboration: readCollaboration(v.collaboration),
    writing: readWriting(v.writing), length: v.length, direction: text(v.direction, 1000), mode: v.mode, paused: v.paused === true, references, generations, discoveryScans, memory: validateMemory(v.memory,anchorIds),
    appearance: { theme: a.theme, size: number(a.size, 16, 26), leading: number(a.leading, 1.5, 2.2), margin: number(a.margin, 24, 96), paragraph: number(a.paragraph, .4, 2), font: a.font, typewriter: a.typewriter === true,
      ...(a.width !== undefined ? { width: ['comfortable','wide','full'].includes(a.width) ? a.width : 'comfortable' } : {}),
      ...(typeof a.authorship === 'boolean' ? { authorship:a.authorship } : {}) } };
}
