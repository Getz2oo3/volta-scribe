import { storyRequest } from './autosave.ts';
import { confirmAction } from './confirm.ts';
import { saveDownload } from './desktop.ts';
import type { StorySnapshot, SavedStory, StorySummary } from './story.ts';
export const libraryMarkup = `<dialog id="library" class="studio-dialog" aria-labelledby="library-title">
  <header><h2 id="library-title">Stories</h2><button id="library-close" aria-label="Close stories">×</button></header>
  <div class="dialog-body"><p id="library-message" role="status"></p>
    <p class="small">Select a story to see its saved history. Open it when you’re ready to write.</p>
    <div class="library-toolbar"><label>Search Stories<input id="library-search" type="search" placeholder="Find a story"></label><label>Sort<select id="library-sort"><option value="recent">Recently Updated</option><option value="az">Title · A–Z</option></select></label><button id="library-new" class="primary">New Story</button></div><div id="story-list" class="story-list"></div>
    <section id="story-history" hidden aria-labelledby="story-history-title">
      <div class="history-heading"><div><span class="eyebrow">Saved history for</span><h3 id="story-history-title"></h3></div><button id="open-selected-story" class="primary">Open story</button></div>
      <p class="small">The latest 100 saves. Restoring keeps the current version in history.</p>
      <label for="saved-revision">Saved version</label><select id="saved-revision"></select><pre id="saved-preview"></pre><button id="restore-story">Restore this version</button>
    </section>
    <details class="library-utility"><summary>Import a story backup</summary><p>Import a separate copy with notes and saved history.</p><input id="story-import" type="file" accept=".json,.srp" aria-label="Import story backup"><button id="desktop-import" hidden>Choose story backup</button></details>
    <details class="library-utility" id="deleted-stories"><summary>Recently deleted</summary><div id="deleted-list"></div></details>
    <details class="library-utility"><summary>Current open draft</summary><p class="small">Keep a separate story backup with notes and history, including unsaved changes.</p><button id="save-copy">Copy open draft to new story</button><button id="export-backup">Export Story Backup</button></details>
  </div>
</dialog>`;
export function downloadStory(value: unknown, title: string, suffix = '.srp.json') {
  return saveDownload(JSON.stringify(value), (title.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 80) || 'Untitled story') + suffix);
}
export function setupLibrary(options: { current: () => { id: string; revision: number }; snapshot: () => StorySnapshot; flush: () => Promise<void>; open: (story: SavedStory) => void; beforeSwitch: () => void; copy: () => Promise<void>; exportManuscript:(story:StorySnapshot)=>void; deleted: (id: string) => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = get<HTMLDialogElement>('library'); let returnFocus: HTMLElement | null; let selected: SavedStory | null = null;
  let cached:StorySummary[]=[];let busy = false;
  get('library-search').oninput=()=>{void list(false);};get('library-sort').onchange=()=>{void list(false);};get('library-new').onclick=()=>{dialog.close();document.getElementById('new-story')!.click();};
  const title = (story: { title: string }) => story.title || 'Untitled story';
  async function work(task: () => Promise<void>) {
    if (busy) return;
    busy = true; dialog.setAttribute('aria-busy', 'true');
    const controls = () => dialog.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button, input, select');
    controls().forEach(control => { control.disabled = true; });
    try { get('library-message').textContent = ''; await task(); }
    catch (error) { get('library-message').textContent = error instanceof Error ? error.message : 'Could not complete this story operation.'; }
    finally { busy = false; dialog.removeAttribute('aria-busy'); controls().forEach(control => { control.disabled = false; }); }
  }
  function clearSelection() { selected = null; get('story-history').hidden = true; get('saved-preview').textContent = ''; get('story-history-title').textContent = ''; }
  async function flushIfCurrent(id: string) { if (options.current().id === id) { options.beforeSwitch(); await options.flush(); } }
  async function select(id: string) {
    clearSelection(); highlight(); await flushIfCurrent(id);
    if (options.current().id === id) await list();
    const story: SavedStory = await storyRequest(`/${id}`);
    const revisions: { revision: number; updated: number; label: string }[] = await storyRequest(`/${id}/history`);
    selected = story; highlight(); get('story-history-title').textContent = title(story.snapshot);
    get<HTMLSelectElement>('saved-revision').replaceChildren(...revisions.map(r => new Option(`${new Date(r.updated).toLocaleString()} · ${r.label} · v${r.revision}`, String(r.revision))));
    get('story-history').hidden = false; await preview();
  }
  function highlight() {
    dialog.querySelectorAll<HTMLElement>('.story-row').forEach(row => {
      const active = row.dataset.id === selected?.id; row.classList.toggle('selected', active);
      row.querySelector('.story-select')?.setAttribute('aria-pressed', String(active));
      if (active) row.after(get('story-history'));
    });
  }
  async function open(id: string) {
    options.beforeSwitch(); await options.flush(); options.open(await storyRequest(`/${id}`)); dialog.close();
  }
  async function exportManuscript(id:string){await flushIfCurrent(id);const saved:SavedStory=await storyRequest(`/${id}`);options.exportManuscript(saved.snapshot);}
  async function exportStory(id: string) {
    await flushIfCurrent(id); const bundle = await storyRequest(`/${id}/export`);
    const exportedTitle=bundle.title??bundle.snapshot.title;
    if (!await downloadStory(bundle, exportedTitle)) { get('library-message').textContent = 'Export canceled.'; return; }
    get('library-message').textContent = bundle.historyOmitted ? `Exported “${exportedTitle||'Untitled story'}”. ${bundle.historyOmitted} older snapshots were omitted to fit the backup size limits.` : `Exported “${exportedTitle||'Untitled story'}”.`;
  }
  async function copyStory(id: string) {
    await flushIfCurrent(id); const source: SavedStory = await storyRequest(`/${id}`);
    const copy: SavedStory = await storyRequest(`/${id}/copy`, { revision: source.revision });
    await list(); await select(copy.id); get('library-message').textContent = `Created “${title(copy.snapshot)}”. Your original is unchanged.`;
  }
  async function deleteStory(id: string) {
    await flushIfCurrent(id); const story: SavedStory = await storyRequest(`/${id}`);
    if (!await confirmAction('Delete story?', `Move “${title(story.snapshot)}” to Recently deleted? Its writing, notes and history can be restored from Stories.`, 'Delete story')) return;
    await storyRequest(`/${id}/delete`, { revision: story.revision });
    options.deleted(id); if (selected?.id === id) clearSelection();
    await list(); await deletedList(); get('library-message').textContent = `Deleted “${title(story.snapshot)}”. You can restore it below.`;
  }
  async function list(refresh=true) {
    if(refresh)cached=await storyRequest('');
    const query=get<HTMLInputElement>('library-search').value.toLocaleLowerCase();
    const stories=cached.filter(s=>title(s).toLocaleLowerCase().includes(query)).sort((a,b)=>get<HTMLSelectElement>('library-sort').value==='az'?title(a).localeCompare(title(b)):b.updated-a.updated);
    // Keep the single history panel alive while rebuilding rows, then place it beside its story.
    get('story-list').after(get('story-history')); get('story-list').replaceChildren();
    if (!stories.length) get('story-list').textContent = 'No stories yet. Start writing to create your first one.';
    for (const story of stories) {
      const row = document.createElement('div'); row.className = 'story-row'; row.dataset.id = story.id;
      const choose = document.createElement('button'); choose.className = 'story-select'; choose.textContent = title(story); choose.onclick = () => void work(() => select(story.id)); choose.setAttribute('aria-controls', 'story-history');
      const info = document.createElement('span'); info.className = 'story-info'; info.textContent = `${story.words.toLocaleString()} words · ${new Date(story.updated).toLocaleString()}${story.id === options.current().id ? ' · Open in editor' : ''}`;
      const actions = document.createElement('div'); actions.className = 'story-row-actions';
      const openButton = document.createElement('button'); openButton.textContent = 'Open'; openButton.setAttribute('aria-label', `Open ${title(story)}`); openButton.onclick = () => void work(() => open(story.id));
      const menu = document.createElement('details'); menu.className = 'story-menu';
      const trigger = document.createElement('summary'); trigger.textContent = '⋯'; trigger.setAttribute('aria-label', `Actions for ${title(story)}`); trigger.title = `Actions for ${title(story)}`;
      const choices = document.createElement('div'); choices.className = 'story-menu-options';
      for (const [label, action] of [['Copy to New', copyStory], ['Export Manuscript', exportManuscript], ['Export Story Backup', exportStory], ['Delete', deleteStory]] as const) {
        const button = document.createElement('button'); button.textContent = label; if (label === 'Delete') button.className = 'danger-text';
        button.onclick = () => { menu.open = false; void work(() => action(story.id)); }; choices.append(button);
      }
      trigger.onclick = event => { if (busy) { event.preventDefault(); return; } dialog.querySelectorAll<HTMLDetailsElement>('.story-menu').forEach(other => { if (other !== menu) other.open = false; }); };
      menu.append(trigger, choices);
      const remove = document.createElement('button'); remove.textContent = '×'; remove.className = 'story-delete danger-text'; remove.setAttribute('aria-label', `Delete ${title(story)}`); remove.title = 'Delete story'; remove.onclick = () => void work(() => deleteStory(story.id));
      actions.append(openButton, menu, remove); row.append(choose, info, actions); get('story-list').append(row);
    }
    highlight();
  }
  async function deletedList() {
    const stories: StorySummary[] = await storyRequest('/deleted'); get('deleted-list').replaceChildren();
    if (!stories.length) get('deleted-list').textContent = 'No deleted stories.';
    for (const story of stories) {
      const row = document.createElement('div'); row.className = 'deleted-story'; const name = document.createElement('span'); name.textContent = title(story);
      const button = document.createElement('button'); button.textContent = 'Restore'; button.setAttribute('aria-label', `Restore ${title(story)}`);
      button.onclick = () => void work(async () => { await storyRequest(`/${story.id}/undelete`, { revision: story.revision }); await list(); await deletedList(); await select(story.id); get('library-message').textContent = `Restored “${title(story)}”.`; });
      row.append(name, button); get('deleted-list').append(row);
    }
  }
  async function preview() {
    if (!selected) return; get('saved-preview').textContent = 'Loading saved version…';
    const snapshot = await storyRequest(`/${selected.id}/revision/${get<HTMLSelectElement>('saved-revision').value}`) as StorySnapshot;
    const lines = (snapshot.editor.doc.content ?? []).map((n: any) => (n.content ?? []).map((t: any) => t.text ?? '\n').join(''));
    get('saved-preview').textContent = `${title(snapshot)}\n\n${lines.join('\n\n').slice(0, 5000)}`;
  }
  get('open-selected-story').onclick = () => { if (selected) void work(() => open(selected!.id)); };
  get('saved-revision').onchange = () => void work(preview);
  get('restore-story').onclick = () => void work(async () => {
    if (!selected) return; options.beforeSwitch(); await options.flush();
    const restored: SavedStory = await storyRequest(`/${selected.id}/restore`, { revision: selected.revision, target: Number(get<HTMLSelectElement>('saved-revision').value) });
    options.open(restored); dialog.close();
  });
  get('save-copy').onclick = () => void work(async () => { options.beforeSwitch(); await options.copy(); await list(); await select(options.current().id); get('library-message').textContent = 'Your open draft is saved as a separate story.'; });
  get('export-backup').onclick = () => void work(async () => {
    const snapshot = options.snapshot();
    try { await options.flush(); await exportStory(options.current().id); }
    catch { const saved = await downloadStory({ format: 'simple-roleplay-story', version: 1, snapshot, history: [] }, snapshot.title); get('library-message').textContent = saved ? 'Exported the open draft with notes and paragraph alternatives. Older saved history was unavailable.' : 'Export canceled.'; }
  });
  get<HTMLInputElement>('story-import').onchange = () => void work(async () => {
    const input = get<HTMLInputElement>('story-import'); const file = input.files?.[0]; if (!file) return;
    if (file.size > 128 * 1024 * 1024) throw new Error('This backup exceeds the 128 MB import limit.');
    const bundle = JSON.parse(await file.text()); const imported: SavedStory = await storyRequest('/import', bundle);
    input.value = ''; await list(); await select(imported.id); get('library-message').textContent = `Imported “${title(imported.snapshot)}” as a separate story.`;
  });
  if (window.desktop) {
    get('story-import').hidden = true; get('desktop-import').hidden = false;
    get('desktop-import').onclick = () => void work(async () => {
      const text = await window.desktop!.openBackup(); if (text === null) return;
      const imported: SavedStory = await storyRequest('/import', JSON.parse(text));
      await list(); await select(imported.id); get('library-message').textContent = `Imported “${title(imported.snapshot)}” as a separate story.`;
    });
  }
  get('library-close').onclick = () => dialog.close();
  dialog.oncancel = event => { if (busy) event.preventDefault(); else { const menu = dialog.querySelector<HTMLDetailsElement>('.story-menu[open]'); if (menu) { event.preventDefault(); menu.open = false; menu.querySelector('summary')?.focus(); } } };
  dialog.addEventListener('click', event => { if (!(event.target as Element).closest('.story-menu')) dialog.querySelectorAll<HTMLDetailsElement>('.story-menu[open]').forEach(menu => menu.open = false); });
  dialog.onclose = () => returnFocus?.focus({ preventScroll: true });
  return { open() { returnFocus = document.activeElement as HTMLElement; clearSelection(); dialog.showModal(); void work(async () => { await list(); await deletedList(); }); } };
}
