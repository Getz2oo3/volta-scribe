import test from 'node:test';
import assert from 'node:assert/strict';
import { exportBlocks, validateExport, printHTML, textExport, readingLayout } from '../src/manuscript-export.ts';
import type { ExportRequest } from '../src/manuscript-export.ts';
import { createDocx } from '../desktop/export-docx.ts';
import { unzipSync, strFromU8 } from 'fflate';
const fixture: ExportRequest = { format: 'pdf', options: { ...readingLayout, title: 'A Quiet Harbour', author: 'Test Writer' }, blocks: [
  { kind: 'chapter', runs: [{ text: 'Chapter One' }] },
  { kind: 'paragraph', runs: [{ text: 'Rain. ', bold: true }, { text: 'A lantern', italic: true }, { text: '', break: true }, { text: 'Keep this.', underline: true, strike: true }] },
  { kind: 'divider', runs: [{ text: 'The Quay' }] },
  { kind: 'scene', runs: [{ text: 'Before Dawn' }] },
  { kind: 'paragraph', runs: [{ text: 'The tide returned.' }] }, { kind: 'paragraph', runs: [] },
] };
test('exports discard metadata while preserving paragraphs, headings, scenes and marks', () => {
  const blocks = exportBlocks({ type: 'doc', content: [{ type: 'heading', attrs: { level: 1, author: 'PRIVATE' }, content: [{ type: 'text', text: 'Chapter', marks: [{ type: 'em' }] }] }, { type: 'horizontal_rule', attrs: { name: 'Scene', passageId: 'PRIVATE' } }, { type: 'paragraph', content: [{ type: 'hard_break' }] }] });
  assert.equal(blocks[0].kind, 'chapter'); assert.equal(blocks[0].runs[0].italic, true); assert.equal(blocks[1].runs[0].text, 'Scene'); assert.equal(blocks[2].runs[0].break, true);
  assert.doesNotMatch(JSON.stringify(blocks), /PRIVATE/);
  const safe = validateExport({ ...fixture, secrets: 'PRIVATE', blocks: fixture.blocks.map(b => ({ ...b, privateNote: 'PRIVATE' })) });
  assert.equal(safe.blocks.length, 5); assert.doesNotMatch(JSON.stringify(safe), /PRIVATE/);
});
test('export validation and print HTML prevent active content and invalid dimensions', () => {
  for (const options of [{ font: 'evil' }, { margin: -1 }, { size: NaN }, { line: Infinity }, { page: 'bad' }]) assert.throws(() => validateExport({ ...fixture, options: { ...fixture.options, ...options } }));
  const html = printHTML({ ...fixture, options: { ...fixture.options, title: '</style><script>alert(1)</script>', header: 'title' }, blocks: [{ kind: 'paragraph', runs: [{ text: '<img src="https://evil.invalid">' }] }] });
  assert.doesNotMatch(html, /<script>|<img /); assert.match(html, /&lt;img/); assert.match(html, /default-src 'none'/);
  assert.match(printHTML(fixture), /@page:first/); assert.match(printHTML(fixture), /<u>/); assert.match(printHTML(fixture), /<s>/);
});
test('Markdown escapes literal markup and retains styles, hard breaks and scene names', () => {
  const md = textExport({ ...fixture, format: 'md' });
  assert.match(md, /^# A Quiet Harbour/); assert.match(md, /## Chapter One/); assert.match(md, /\*\*Rain\\\.\*\* /); assert.match(md, /\*A lantern\*  \n/); assert.match(md, /<u>~~Keep this\\\.~~<\/u>/); assert.match(md, /---\n\n### The Quay/);
  const literal = textExport({ ...fixture, format: 'md', blocks: [{ kind: 'paragraph', runs: [{ text: '# Not a heading &copy; <script>' }] }] });
  assert.match(literal, /\\# Not a heading &amp;copy; \\<script\\>/);
  assert.doesNotMatch(textExport({ ...fixture, format: 'txt' }), /<u>|<s>/);
});
test('DOCX is valid OOXML with editable styles, real formatting, page geometry and no story metadata', async () => {
  const data = await createDocx(fixture); assert.equal(data.subarray(0,2).toString(), 'PK');
  const zip = unzipSync(data);
  const xml = strFromU8(zip['word/document.xml']); const styles = strFromU8(zip['word/styles.xml']);
  assert.match(xml, /w:pStyle w:val="Heading1"/); assert.match(xml, /w:b/); assert.match(xml, /w:i/); assert.match(xml, /w:u/); assert.match(xml, /w:strike/); assert.match(xml, /w:br/); assert.match(xml, /w:pgSz w:w="12240" w:h="15840"/); assert.match(xml, /w:pageBreakBefore/);
  assert.match(styles, /w:styleId="Normal"/); assert.match(styles, /Georgia/);
  const footer = strFromU8(zip['word/footer1.xml']); assert.match(footer, /PAGE/);
});
test('A4 and custom spacing apply without title page, headers, or page numbers', async () => {
  const custom = { ...fixture, options: { ...fixture.options, titlePage: false, pageNumbers: false, header: 'none' as const, chapterBreaks: false, page: 'A4' as const, margin: 0.65, indent: 0.5, line: 2, paragraph: 0 } };
  const zip = unzipSync(await createDocx(custom)); const xml = strFromU8(zip['word/document.xml']); const styles = strFromU8(zip['word/styles.xml']);
  assert.match(xml,/w:w="11906" w:h="16838"/); assert.match(xml,/w:top="936"/); assert.match(styles,/w:firstLine="720"/); assert.match(styles,/w:line="480"/);
  assert.doesNotMatch(strFromU8(zip['word/footer1.xml']),/PAGE/);
  assert.doesNotMatch(printHTML(custom),/@page:first/);
});
test('90,000 words export without truncation or the former context limit', async () => {
  const large = { ...fixture, blocks: Array.from({length:900}, () => ({kind:'paragraph' as const, runs:[{text:('lantern '.repeat(99)+'harbour')}]})) };
  assert.equal(textExport({...large,format:'txt'}).match(/\blantern\b/g)?.length,89100);
  const xml = strFromU8(unzipSync(await createDocx(large))['word/document.xml']);
  assert.equal(xml.match(/\bharbour\b/g)?.length,900);
});
