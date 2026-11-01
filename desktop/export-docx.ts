import { Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber, AlignmentType } from 'docx';
import { validateExport, blockText } from '../src/manuscript-export.ts';
import type { ExportRequest, ExportRun } from '../src/manuscript-export.ts';
export async function createDocx(input: ExportRequest): Promise<Buffer> {
  const { options: o, blocks } = validateExport(input);
  const run = (r: ExportRun) => new TextRun(r.break ? { break: 1 } : { text: r.text, bold: r.bold || undefined, italics: r.italic || undefined, underline: r.underline ? {} : undefined, strike: r.strike || undefined });
  const header = o.header === 'none' ? '' : o.header === 'title' ? o.title : [o.author, o.title].filter(Boolean).join(' · ');
  const cover = !!(o.titlePage && (o.title || o.author));
  const children: Paragraph[] = [];
  if (o.title) children.push(new Paragraph({ style: 'Title', text: o.title, spacing: { before: cover ? 2160 : 0, after: 320 }, alignment: AlignmentType.CENTER }));
  if (o.author) children.push(new Paragraph({ style: 'Author', text: o.author }));
  for (const [index, block] of blocks.entries()) {
    const pageBreakBefore = (index === 0 && cover) || (index > 0 && block.kind === 'chapter' && o.chapterBreaks);
    if (block.kind === 'divider') {
      children.push(new Paragraph({ style: 'SceneBreak', text: '* * *', pageBreakBefore }));
      if (blockText(block)) children.push(new Paragraph({ style: 'SceneHeading', text: blockText(block) }));
    } else children.push(new Paragraph({ style: block.kind === 'chapter' ? 'Heading1' : block.kind === 'scene' ? 'Heading2' : 'Normal', children: block.runs.map(run), pageBreakBefore, widowControl: true }));
  }
  if (!children.length) children.push(new Paragraph(''));
  const doc = new Document({ title: o.title, creator: o.author || '', description: '', styles: {
    default: { document: { run: { font: o.font, size: o.size * 2, color: '000000' }, paragraph: { spacing: { line: Math.round(o.line * 240), after: Math.round(o.paragraph * 20) } } } },
    paragraphStyles: [
      { id: 'Normal', name: 'Normal', run: { font: o.font, size: o.size * 2, color: '000000' }, paragraph: { indent: { firstLine: Math.round(o.indent * 1440) } } },
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { size: 52, bold: true }, paragraph: { indent: { firstLine: 0 }, keepNext: true, spacing: { line: 312 } } },
      { id: 'Author', name: 'Author', basedOn: 'Normal', next: 'Normal', paragraph: { indent: { firstLine: 0 }, alignment: AlignmentType.CENTER, spacing: { after: 600 } } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { size: 40, bold: true }, paragraph: { outlineLevel: 0, indent: { firstLine: 0 }, keepNext: true, spacing: { before: 480, after: 360, line: 312 } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { size: 30, bold: true }, paragraph: { outlineLevel: 1, indent: { firstLine: 0 }, keepNext: true, spacing: { before: 360, after: 240, line: 312 } } },
      { id: 'SceneBreak', name: 'Scene Break', basedOn: 'Normal', next: 'Normal', paragraph: { indent: { firstLine: 0 }, alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 360, after: 360 } } },
      { id: 'SceneHeading', name: 'Scene Heading', basedOn: 'Heading2', next: 'Normal', paragraph: { alignment: AlignmentType.CENTER } },
    ],
  }, sections: [{ properties: { titlePage: cover, page: { size: o.page === 'A4' ? { width: 11906, height: 16838 } : { width: 12240, height: 15840 }, margin: { top: Math.round(o.margin * 1440), bottom: Math.round(o.margin * 1440), left: Math.round(o.margin * 1440), right: Math.round(o.margin * 1440), header: Math.round(o.margin * 720), footer: Math.round(o.margin * 720) } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: header, size: 18 })], indent: { firstLine: 0 } })] }), first: new Header({ children: [new Paragraph('')] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: o.pageNumbers ? [new TextRun({ children: [PageNumber.CURRENT], size: 18 })] : [], indent: { firstLine: 0 } })] }), first: new Footer({ children: [new Paragraph('')] }) }, children,
  }] });
  return Packer.toBuffer(doc);
}
