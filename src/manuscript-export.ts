export type ExportFormat = 'pdf' | 'docx' | 'md' | 'txt';
export interface ExportRun { text: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; break?: boolean }
export interface ExportBlock { kind: 'paragraph' | 'chapter' | 'scene' | 'divider'; runs: ExportRun[] }
export interface ExportOptions {
  title: string; author: string; font: 'Georgia' | 'Times New Roman' | 'Arial' | 'Cambria'; size: number;
  page: 'A4' | 'Letter'; margin: number; line: number; paragraph: number; indent: number;
  titlePage: boolean; chapterBreaks: boolean; pageNumbers: boolean; header: 'none' | 'title' | 'author-title';
}
export interface ExportRequest { format: ExportFormat; options: ExportOptions; blocks: ExportBlock[] }
export const readingLayout: Omit<ExportOptions, 'title' | 'author'> = { font: 'Georgia', size: 12, page: 'Letter', margin: 1, line: 1.5, paragraph: 6, indent: 0, titlePage: true, chapterBreaks: true, pageNumbers: true, header: 'none' };
export const manuscriptLayout = { ...readingLayout, font: 'Times New Roman' as const, line: 2, paragraph: 0, indent: 0.5, header: 'author-title' as const };
export const escapeHTML = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const cleanText = (value: unknown, max: number) => {
  if (typeof value !== 'string' || value.length > max) throw new Error('The export contains invalid or oversized text.');
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
};
function choice<T extends string>(value: unknown, choices: readonly T[]): T { if (!choices.includes(value as T)) throw new Error('Invalid export option.'); return value as T; }
function number(value: unknown, min: number, max: number) { if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error('Export dimensions are outside the supported range.'); return value; }
export function validateExport(value: unknown): ExportRequest {
  const v = value as ExportRequest; if (!v || !v.options || !Array.isArray(v.blocks) || v.blocks.length > 100000) throw new Error('Invalid manuscript export.');
  const o = v.options;
  const options: ExportOptions = { title: cleanText(o.title, 300), author: cleanText(o.author, 200), font: choice(o.font, ['Georgia','Times New Roman','Arial','Cambria']), size: number(o.size, 10, 18), page: choice(o.page, ['A4','Letter']), margin: number(o.margin, 0.5, 1.5), line: number(o.line, 1, 2.5), paragraph: number(o.paragraph, 0, 18), indent: number(o.indent, 0, 0.75), titlePage: o.titlePage === true, chapterBreaks: o.chapterBreaks === true, pageNumbers: o.pageNumbers === true, header: choice(o.header, ['none','title','author-title']) };
  if (!Number.isInteger(options.size * 2)) throw new Error('Choose a font size in half-point increments.');
  let chars = 0; let runs = 0;
  const blocks = v.blocks.map(block => {
    if (!block || !Array.isArray(block.runs)) throw new Error('Invalid manuscript block.');
    const kind = choice(block.kind, ['paragraph','chapter','scene','divider']);
    return { kind, runs: block.runs.map(run => {
      if (!run || ++runs > 500000) throw new Error('Too many formatted runs to export.');
      const text = cleanText(run.text, 20000000); chars += text.length;
      if (chars > 20000000) throw new Error('This manuscript exceeds the 20-million-character export limit.');
      return { text, bold: run.bold === true, italic: run.italic === true, underline: run.underline === true, strike: run.strike === true, break: run.break === true };
    }) };
  });
  // The editor keeps a blank final paragraph for continuing the story; it isn't a printed page.
  while (blocks.length && blocks.at(-1)!.kind === 'paragraph' && blocks.at(-1)!.runs.every(r => !r.text && !r.break)) blocks.pop();
  return { format: choice(v.format, ['pdf','docx','md','txt']), options, blocks };
}
export function exportBlocks(doc: any): ExportBlock[] {
  if (doc?.type !== 'doc' || !Array.isArray(doc.content)) throw new Error('Could not read the manuscript.');
  return doc.content.map((block: any) => {
    if (block.type === 'horizontal_rule') return { kind: 'divider', runs: [{ text: typeof block.attrs?.name === 'string' ? block.attrs.name : '' }] };
    if (!['paragraph','heading'].includes(block.type)) throw new Error('Unsupported manuscript block.');
    return { kind: block.type === 'heading' ? block.attrs?.level === 1 ? 'chapter' : 'scene' : 'paragraph', runs: (block.content ?? []).map((run: any) => {
      if (run.type === 'hard_break') return { text: '', break: true };
      if (run.type !== 'text') throw new Error('Unsupported manuscript content.');
      const marks = new Set((run.marks ?? []).map((mark: any) => mark.type));
      return { text: run.text, bold: marks.has('strong'), italic: marks.has('em'), underline: marks.has('underline'), strike: marks.has('strike') };
    }) };
  });
}
export const blockText = (block: ExportBlock) => block.runs.map(r => r.break ? '\n' : r.text).join('');
export const exportFilename = (title: string, format: ExportFormat) => `${title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[. ]+$/, '').slice(0, 100) || 'Manuscript'}.${format}`;
export function textExport(request: ExportRequest) {
  const r = validateExport(request); const md = r.format === 'md';
  const escape = (text: string) => md ? text.replaceAll('&','&amp;').replace(/([\\`*_{}\[\]()#+.!<>~|>-])/g, '\\$1') : text;
  const inline = (block: ExportBlock) => {
    if (!md) return blockText(block);
    let result = ''; let active: string[] = [];
    const transition = (next: string[]) => {
      let same = 0; while (same < active.length && active[same] === next[same]) same++;
      for (let i = active.length - 1; i >= same; i--) result += active[i] === '<u>' ? '</u>' : active[i];
      result += next.slice(same).join(''); active = next;
    };
    for (const run of block.runs) {
    if (run.break) { transition([]); result += '  \n'; continue; }
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(run.text)!;
    if (match[1]) { transition([]); result += match[1]; }
    if (match[2]) { transition([...(run.underline ? ['<u>'] : []), ...(run.strike ? ['~~'] : []), ...(run.bold ? ['**'] : []), ...(run.italic ? ['*'] : [])]); result += escape(match[2]); }
    if (match[3]) { transition([]); result += match[3]; }
    }
    transition([]); return result;
  };
  const output = [r.options.title ? `${md ? '# ' : ''}${escape(r.options.title)}` : '', r.options.author ? escape(r.options.author) : ''].filter(Boolean);
  for (const block of r.blocks) {
    if (block.kind === 'divider') { output.push(md ? '---' : '* * *'); if (blockText(block)) output.push(`${md ? '### ' : ''}${escape(blockText(block))}`); }
    else output.push((md ? block.kind === 'chapter' ? '## ' : block.kind === 'scene' ? '### ' : '' : '') + inline(block));
  }
  return output.join('\n\n') + '\n';
}
export function printHTML(request: ExportRequest) {
  const { options: o, blocks } = validateExport(request);
  const header = o.header === 'none' ? '' : o.header === 'title' ? o.title : [o.author, o.title].filter(Boolean).join(' · ');
  // CSS strings are serialized separately from HTML and cannot escape into markup.
  const cssString = (s: string) => '"' + s.replaceAll('\\','\\\\').replaceAll('"','\\"').replace(/[\r\n]/g,' ').replaceAll('<','\\3c ').replaceAll('>','\\3e ') + '"';
  const inline = (b: ExportBlock) => b.runs.map(r => {
    if (r.break) return '<br>';
    let t = escapeHTML(r.text); if (r.bold) t = `<strong>${t}</strong>`; if (r.italic) t = `<em>${t}</em>`; if (r.underline) t = `<u>${t}</u>`; if (r.strike) t = `<s>${t}</s>`; return t;
  }).join('');
  const title = o.title || o.author ? `<section class="title ${o.titlePage ? 'cover' : ''}">${o.title ? `<h1>${escapeHTML(o.title)}</h1>` : ''}${o.author ? `<p>${escapeHTML(o.author)}</p>` : ''}</section>` : '';
  const body = blocks.map((b, i) => b.kind === 'divider' ? `<div class="divider">* * *${blockText(b) ? `<h3>${escapeHTML(blockText(b))}</h3>` : ''}</div>` : b.kind === 'paragraph' ? `<p>${inline(b) || '<br>'}</p>` : `<${b.kind === 'chapter' ? 'h2' : 'h3'} class="${b.kind === 'chapter' && o.chapterBreaks && i > 0 ? 'new-page' : ''}">${inline(b)}</${b.kind === 'chapter' ? 'h2' : 'h3'}>`).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${escapeHTML(o.title || 'Manuscript')}</title><style>
@page { size:${o.page}; margin:${o.margin}in; @top-center { content:${cssString(header)}; font:9pt ${cssString(o.font)}; color:#555; } @bottom-center { content:${o.pageNumbers ? 'counter(page)' : 'none'}; font:9pt ${cssString(o.font)}; color:#555; } }
${o.titlePage && title ? '@page:first { @top-center { content:none; } @bottom-center { content:none; } }' : ''}
html { color:#000; background:white; font:${o.size}pt ${cssString(o.font)},serif; line-height:${o.line}; }
body { margin:0; } p { margin:0 0 ${o.paragraph}pt; text-indent:${o.indent}in; white-space:pre-wrap; overflow-wrap:anywhere; orphans:2; widows:2; }
h1,h2,h3 { font-family:inherit; line-height:1.3; color:#000; break-after:avoid; overflow-wrap:anywhere; } h1 { font-size:26pt; } h2 { font-size:20pt; margin:24pt 0 18pt; } h3 { font-size:15pt; margin:18pt 0 12pt; }
.title { text-align:center; margin-bottom:30pt; } .title h1 { margin:0 0 16pt; } .title p { text-indent:0; } .cover { padding-top:1.5in; break-after:page; } .new-page { break-before:page; margin-top:0; } .cover + h2 { margin-top:0; } .divider { text-align:center; margin:18pt 0; break-inside:avoid; break-after:avoid; } .divider h3 { margin:10pt 0; }
</style></head><body>${title}${body}</body></html>`;
}
