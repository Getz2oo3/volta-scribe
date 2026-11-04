import { exportBlocks, readingLayout, manuscriptLayout, validateExport, textExport, exportFilename } from './manuscript-export.ts';
import type { ExportOptions, ExportFormat, ExportBlock } from './manuscript-export.ts';
import { saveDownload } from './desktop.ts';

const markup = `<dialog id="manuscript-export" class="studio-dialog" aria-labelledby="export-title"><header><div><p class="eyebrow">Ready for another reader</p><h2 id="export-title">Export Manuscript</h2></div><button id="export-close" aria-label="Close export">×</button></header>
<form id="export-form"><div class="dialog-body">
<p class="small">A copy of your current writing, including unsaved edits. Notes, AI history, and story memory stay in Story Backup.</p>
<div class="export-grid"><div><label for="export-format">File format</label><select id="export-format"><option value="pdf">PDF · ready to read or print</option><option value="docx">Word · editable document</option><option value="md">Markdown · lightweight formatting</option><option value="txt">Plain text · prose only</option></select></div><div id="export-preset-wrap"><label for="export-preset">Layout</label><select id="export-preset"><option value="reading">Reading</option><option value="manuscript">Standard Manuscript</option><option value="custom">Custom</option></select></div></div>
<div class="export-grid"><div><label for="export-story-title">Story title <span class="small">· optional</span></label><input id="export-story-title" maxlength="300"></div><div><label for="export-author">Author <span class="small">· optional</span></label><input id="export-author" maxlength="200" autocomplete="off"></div></div>
<div id="export-layout"><details open><summary>Typography &amp; Page Layout</summary><div class="export-grid export-three">
<div><label for="export-font">Font</label><select id="export-font"><option>Georgia</option><option>Times New Roman</option><option>Cambria</option><option>Arial</option></select></div>
<div><label for="export-size">Font size · pt</label><input id="export-size" type="number" min="10" max="18" step="0.5"></div>
<div><label for="export-page">Page size</label><select id="export-page"><option>Letter</option><option>A4</option></select></div>
<div><label for="export-margin">Margins · inches</label><input id="export-margin" type="number" min="0.5" max="1.5" step="0.05"></div>
<div><label for="export-line">Line spacing</label><input id="export-line" type="number" min="1" max="2.5" step="0.1"></div>
<div><label for="export-paragraph">Paragraph spacing · pt</label><input id="export-paragraph" type="number" min="0" max="18" step="1"></div>
<div><label for="export-indent">First-line indent · inches</label><input id="export-indent" type="number" min="0" max="0.75" step="0.05"></div></div></details>
<details><summary>Title Page, Chapters &amp; Headers</summary><div class="export-grid"><div><label class="export-check"><input id="export-title-page" type="checkbox">Separate title page</label><label class="export-check"><input id="export-chapters" type="checkbox">Start chapters on a new page</label><label class="export-check"><input id="export-numbers" type="checkbox">Page numbers</label></div><div><label for="export-header">Running header</label><select id="export-header"><option value="none">None</option><option value="title">Story title</option><option value="author-title">Author and story title</option></select><p class="small">Headers and numbers are hidden on a separate title page. It counts as page 1.</p></div></div></details>
</div><p id="export-format-note" class="small"></p><p class="small">Export changes the saved copy only. Your writing surface stays as it is.</p>
</div><footer><p id="export-status" role="status" aria-live="polite"></p><div class="export-actions"><button type="button" id="export-preview">Preview PDF</button><button type="submit" class="primary" id="export-save">Export PDF</button></div></footer></form></dialog>`;
export function setupManuscriptExport(source: () => { title: string; doc: unknown }) {
  document.body.insertAdjacentHTML('beforeend', markup);
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(`export-${id}`) as T;
  const dialog = document.getElementById('manuscript-export') as HTMLDialogElement;
  const form = get<HTMLFormElement>('form'); let blocks: ExportBlock[] = []; let busy = false; let focus: HTMLElement | null = null;
  function layout(o: Omit<ExportOptions,'title'|'author'>) {
    for (const name of ['font','size','page','margin','line','paragraph','indent','header'] as const) get<HTMLInputElement>(name).value = String(o[name]);
    get<HTMLInputElement>('title-page').checked = o.titlePage; get<HTMLInputElement>('chapters').checked = o.chapterBreaks; get<HTMLInputElement>('numbers').checked = o.pageNumbers;
  }
  layout(readingLayout);
  if (!window.desktop) { for (const option of get<HTMLSelectElement>('format').options) if (['pdf','docx'].includes(option.value)) option.disabled = true; get<HTMLSelectElement>('format').value = 'md'; }
  function formatChanged() {
    const format = get<HTMLSelectElement>('format').value; const paged = ['pdf','docx'].includes(format);
    get('layout').hidden = !paged; get('preset-wrap').hidden = !paged; get('preview').hidden = !paged;
    get('layout').querySelectorAll<HTMLInputElement>('input,select').forEach(c => { c.disabled = !paged; });
    get('preview').textContent = format === 'docx' ? 'Preview Layout (PDF)' : 'Preview PDF';
    get('save').textContent = `Export ${format === 'md' ? 'Markdown' : format.toUpperCase()}`;
    get('format-note').textContent = format === 'docx' ? 'Word uses editable paragraph styles. The PDF preview shows the intended layout; pagination may vary in your word processor.' : format === 'md' ? 'Preserves headings, emphasis, and scene breaks. Underline uses inline HTML; strikethrough uses Markdown extensions. There are no fixed pages.' : format === 'txt' ? 'Plain text keeps headings and scene names as text. Styling and page layout are omitted.' : 'A typeset, searchable PDF on white pages, independent of your editor theme.';
  }
  get('format').onchange = formatChanged; formatChanged();
  get('preset').onchange = () => { const preset = get<HTMLSelectElement>('preset').value; if (preset !== 'custom') layout(preset === 'manuscript' ? manuscriptLayout : readingLayout); };
  get('layout').addEventListener('input', () => { get<HTMLSelectElement>('preset').value = 'custom'; });
  function request() {
    const v = (name: string) => get<HTMLInputElement>(name).value; const check = (name: string) => get<HTMLInputElement>(name).checked;
    const options = ['md','txt'].includes(v('format')) ? { ...readingLayout, title: v('story-title'), author: v('author') } : { title: v('story-title'), author: v('author'), font: v('font'), size: +v('size'), page: v('page'), margin: +v('margin'), line: +v('line'), paragraph: +v('paragraph'), indent: +v('indent'), header: v('header'), titlePage: check('title-page'), chapterBreaks: check('chapters'), pageNumbers: check('numbers') };
    return validateExport({ format: v('format') as ExportFormat, options, blocks });
  }
  async function run(preview: boolean) {
    if (busy || !form.reportValidity()) return;
    try {
      const value = request(); busy = true; dialog.setAttribute('aria-busy','true');
      dialog.querySelectorAll<HTMLInputElement>('input,select,button').forEach(c => { c.disabled = true; });
      get('status').textContent = preview ? 'Preparing preview…' : 'Preparing your manuscript…';
      const saved = window.desktop ? await window.desktop.exportManuscript(value, preview) : await saveDownload(textExport(value), exportFilename(value.options.title,value.format), 'text/plain;charset=utf-8');
      get('status').textContent = saved ? preview ? 'Preview opened. Close it to return here.' : 'Manuscript exported.' : 'Export canceled. Your choices are kept here.';
    } catch (error) { get('status').textContent = error instanceof Error ? error.message : 'Could not export this manuscript. Your writing is unchanged.'; }
    finally { busy = false; dialog.removeAttribute('aria-busy'); dialog.querySelectorAll<HTMLInputElement>('input,select,button').forEach(c => { c.disabled = false; }); formatChanged(); }
  }
  form.onsubmit = e => { e.preventDefault(); void run(false); }; get('preview').onclick = () => { void run(true); };
  form.addEventListener('invalid', e => { (e.target as HTMLElement).closest('details')?.setAttribute('open',''); }, true);
  get('close').onclick = () => { if (!busy) dialog.close(); }; dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => focus?.focus({ preventScroll: true });
  return { open(selected?: { title: string; doc: unknown }) {
    if (busy || dialog.open) return;
    const current = selected ?? source(); blocks = exportBlocks(current.doc); get<HTMLInputElement>('story-title').value = current.title; get<HTMLInputElement>('author').value = '';
    get('status').textContent = 'Exports use the manuscript as it was when this window opened.'; focus = document.activeElement as HTMLElement; dialog.showModal();
  } };
}
