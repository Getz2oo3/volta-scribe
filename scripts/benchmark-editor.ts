import { performance } from 'node:perf_hooks';
import { StudioDocument } from '../src/editor/document.ts';
import { TextSelection } from 'prosemirror-state';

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
console.log(JSON.stringify({ words: 80000, paragraphs: 1000, createMs, medianEditAndStreamMs: times[50], p95EditAndStreamMs: times[95], scope: 'Headless editor transactions only; not browser typing/scrolling/rendering performance.' }, null, 2));
