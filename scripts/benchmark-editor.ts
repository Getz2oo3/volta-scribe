import { performance } from 'node:perf_hooks';
import { StudioDocument } from '../src/editor/document.ts';
import { TextSelection } from 'prosemirror-state';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StoryStore } from '../src/server/story-store.ts';
import { writingDefaults } from '../src/providers/writing.ts';
import { findMatches } from '../src/editor/search.ts';

const paragraph = Array.from({ length: 80 }, (_, i) => ['The', 'lantern', 'cast', 'warm', 'light', 'across', 'the', 'quiet', 'room', 'tonight.'][i % 10]).join(' ');
const start = performance.now();
const doc = new StudioDocument(Array(1000).fill(paragraph));
const createMs = performance.now() - start;
doc.dispatch(doc.state.tr.setSelection(TextSelection.create(doc.state.doc, 1)));
doc.begin('benchmark');
const times: number[] = [];
for (let i = 0; i < 100; i++) {
  const t = performance.now();
  doc.dispatch(doc.state.tr.insertText('x', 1));
  doc.append('benchmark', ' word');
  times.push(performance.now() - t);
}
times.sort((a, b) => a - b);
doc.finish('benchmark');
const dir = mkdtempSync(join(tmpdir(), 'srp-benchmark-'));
let store: StoryStore | undefined;
try {
  store = new StoryStore(join(dir, 'stories.sqlite'));
  const saveStart = performance.now();
  const saved = store.create({ format: 1, title: 'Synthetic 80,000-word benchmark', editor: doc.serialize(), notes: '', collaboration: { mode: 'roleplay', humanCharacters: '', aiCharacters: '' }, writing: writingDefaults, length: 'brief', direction: '', mode: 'manual', paused: false, references: [], appearance: { theme: 'midnight', size: 20, leading: 1.85, margin: 40, paragraph: 1.05, font: 'literary', typewriter: false } });
  const saveMs = performance.now() - saveStart;
  const reopenStart = performance.now(); const reopened = StudioDocument.load(store.get(saved.id).snapshot.editor); const reopenMs = performance.now() - reopenStart;
  const searchStart = performance.now(); const matches = findMatches(reopened.state.doc, 'lantern').length; const searchMs = performance.now() - searchStart;
  console.log(JSON.stringify({ words: 80000, paragraphs: 1000, createMs, medianEditAndStreamMs: times[50], p95EditAndStreamMs: times[95], saveMs, reopenMs, searchMs, matches, scope: 'Headless editor transactions, local SQLite save/reopen and search; excludes browser typing, scrolling and rendering.' }, null, 2));
} finally { store?.close(); rmSync(dir, { recursive: true, force: true }); }
