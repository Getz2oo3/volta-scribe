import { TextSelection } from 'prosemirror-state';
import { DecorationSet } from 'prosemirror-view';
import { findMentions, xrayDecorations, xrayKey } from './editor/xray.ts';
import type { Mention } from './editor/xray.ts';
import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';
import { discoveryLabel, discoveryStale, visibleReference } from './discovery.ts';

export const xrayMarkup = `<section id="xray-tools" class="floating-tools" hidden aria-label="X-Ray references">
 <header><strong>X-Ray</strong><button id="xray-close" aria-label="Close X-Ray details">×</button></header>
 <p id="xray-description" class="small"></p><blockquote id="xray-quote"></blockquote>
 <label for="xray-record">Story reference</label><select id="xray-record"></select><p id="xray-summary"></p>
 <div class="dialog-actions"><button id="xray-open-record">Open sheet / edit</button><button id="xray-confirm">Link this occurrence</button><button id="xray-ignore">Unlink / ignore occurrence</button><button id="xray-find">Find mentions</button></div>
 <details><summary>Create a new sheet</summary><label for="xray-kind">Create a reference from this selection</label><select id="xray-kind"><option value="character">Character</option><option value="location">Location</option><option value="lore">Lore</option><option value="plot">Plot thread</option></select><button id="xray-create">Create sheet</button></details>
 <div id="xray-results"></div><details><summary id="xray-unresolved-title">Unresolved links</summary><div id="xray-unresolved"></div></details>
</section>`;

export function setupXray(options: { document: () => StudioDocument; records: () => StoryReference[]; openRecord: (id: string) => void; create: (kind: 'character' | 'location' | 'lore' | 'plot', name: string) => void; changed: () => void; focus: () => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  let enabled = false, mentions: Mention[] = [], selectedAnchor = '', source: StudioDocument | undefined;
  let lastDoc: unknown, lastRecords = '', lastOccurrences = '', lastEnabled: boolean | undefined;
  const records = () => options.records().filter(r => ['character', 'location', 'lore', 'plot'].includes(r.kind) && visibleReference(r) && !discoveryStale(r, options.document()));
  function refresh() {
    const doc = options.document(), refs = records();
    const signature = JSON.stringify(refs), links = JSON.stringify(doc.occurrences.map(o => [o, doc.anchors.find(a => a.id === o.anchorId)]));
    if (doc.state.doc === lastDoc && signature === lastRecords && links === lastOccurrences && enabled === lastEnabled) return;
    lastDoc = doc.state.doc; lastRecords = signature; lastOccurrences = links; lastEnabled = enabled;
    mentions = findMentions(doc.state.doc, refs, doc.anchors, doc.occurrences);
    doc.dispatch(doc.state.tr.setMeta(xrayKey, enabled ? xrayDecorations(doc.state.doc, mentions) : DecorationSet.empty).setMeta('addToHistory', false));
    const unresolved = doc.occurrences.filter(o => o.entityId && (!doc.range(o.anchorId) || !refs.some(r => r.id === o.entityId)));
    get('xray-unresolved-title').textContent = `Unresolved links · ${unresolved.length}`; get('xray-unresolved').replaceChildren();
    for (const link of unresolved) {
      const row = document.createElement('p'); row.textContent = `${refs.find(r => r.id === link.entityId)?.name ?? 'Deleted reference'} · “${doc.anchors.find(a => a.id === link.anchorId)?.quote ?? ''}” — source changed or removed. Select its new location and link it again.`;
      const button = document.createElement('button'); button.textContent = 'Remove stale link'; button.onclick = () => { doc.occurrences = doc.occurrences.filter(o => o !== link); options.changed(); refresh(); }; row.append(button); get('xray-unresolved').append(row);
    }
  }
  function summary() {
    const r = records().find(r => r.id === get<HTMLSelectElement>('xray-record').value); get('xray-summary').textContent = r ? [discoveryLabel(r, options.document()), r.text || 'No notes yet.'].filter(Boolean).join(' · ') : 'No notes yet.';
    for (const id of ['xray-open-record', 'xray-find']) get(id).toggleAttribute('disabled', !r);
    get('xray-confirm').toggleAttribute('disabled', !r || !selectedAnchor);
    for (const id of ['xray-ignore', 'xray-create']) get(id).toggleAttribute('disabled', !selectedAnchor);
  }
  function open(mention?: Mention) {
    const doc = options.document(); source = doc;
    if (!mention && doc.state.selection.empty) mention = mentions.find(m => m.from <= doc.state.selection.from && m.to >= doc.state.selection.from);
    const anchor = mention?.anchorId ? doc.range(mention.anchorId) : mention ? doc.anchor(mention.from, mention.to) : doc.anchor(); selectedAnchor = anchor?.id ?? '';
    get('xray-quote').textContent = anchor?.quote ?? 'Select text in the manuscript to link it, or click a highlighted name.';
    get('xray-description').textContent = mention?.confirmed ? 'Confirmed occurrence · linked by you.' : mention && mention.candidates.length > 1 ? 'This name matches multiple records. Choose the correct identity.' : 'Suggested matches are based on known names and aliases. Confirm an occurrence to establish its identity.';
    const select = get<HTMLSelectElement>('xray-record'); select.replaceChildren(new Option('Choose a reference', ''));
    for (const r of records()) select.add(new Option(`${r.name} · ${r.kind}${r.discovery?.status === 'suggested' ? ' · suggested' : ''}`, r.id));
    if (mention?.candidates.length === 1) select.value = mention.candidates[0];
    get('xray-results').replaceChildren(); get('xray-tools').hidden = false; summary(); refresh();
  }
  function link(entityId: string | null) {
    const doc = options.document(); if (doc !== source || !doc.range(selectedAnchor)) { get('xray-description').textContent = 'Source changed. Select the text again.'; return; }
    if (entityId !== null && !records().some(r => r.id === entityId)) return;
    const a = doc.range(selectedAnchor)!;
    doc.occurrences = doc.occurrences.filter(o => { const other = doc.range(o.anchorId); return !other || other.from >= a.to || other.to <= a.from; });
    doc.occurrences.push({ anchorId: a.id, entityId }); options.changed(); refresh();
    get('xray-description').textContent = entityId ? 'Occurrence linked. Open its sheet to view or edit details.' : 'Occurrence ignored. It will no longer be suggested until this text changes.';
  }
  get('xray-record').onchange = summary;
  get('xray-confirm').onclick = () => { const id = get<HTMLSelectElement>('xray-record').value; if (id) link(id); };
  get('xray-ignore').onclick = () => link(null);
  get('xray-open-record').onclick = () => { const id = get<HTMLSelectElement>('xray-record').value; if (id) options.openRecord(id); };
  get('xray-create').onclick = () => {
    const doc = options.document(), a = source === doc && doc.range(selectedAnchor); if (!a) return;
    doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, a.from, a.to)));
    options.create(get<HTMLSelectElement>('xray-kind').value as 'character', a.quote);
  };
  get('xray-find').onclick = () => {
    const id = get<HTMLSelectElement>('xray-record').value; refresh(); get('xray-results').replaceChildren();
    const matches = mentions.filter(m => m.candidates.includes(id));
    for (const [i, m] of matches.entries()) {
      const button = document.createElement('button'); button.textContent = `${i + 1}. ${m.text} · ${m.confirmed ? 'linked' : m.candidates.length > 1 ? 'ambiguous' : 'suggested'}`;
      button.onclick = () => { const doc = options.document(); doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, m.from, m.to)).scrollIntoView()); options.focus(); }; get('xray-results').append(button);
    }
    if (!matches.length) get('xray-results').textContent = 'No current mentions.';
  };
  get('xray-close').onclick = () => { get('xray-tools').hidden = true; };
  return { refresh, open, reset() { selectedAnchor = ''; source = undefined; get('xray-tools').hidden = true; lastDoc = undefined; refresh(); },
    toggle() { enabled = !enabled; get('xray-toggle').setAttribute('aria-pressed', String(enabled)); refresh(); get('xray-tools').hidden = true; get('activity').textContent = enabled ? 'X-Ray · click a highlighted name, or select text to link a reference.' : 'X-Ray hidden.'; },
    click(target: EventTarget | null) { const span = target instanceof Element ? target.closest<HTMLElement>('[data-mention]') : null; if (!enabled || !span || document.body.classList.contains('focus-mode')) return false; const m = mentions[Number(span.dataset.mention)]; if (m) open(m); return !!m; },
  };
}
