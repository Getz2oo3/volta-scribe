import type { StudioDocument } from './editor/document.ts';
import type { TextAnchor } from './editor/ranges.ts';
import type { StoryReference } from './story.ts';
import { createPinnedNote, noteTimestamp, recentPinnedNotes, suggestNoteTitle } from './notes.ts';
import { confirmAction } from './confirm.ts';

export const pinNoteMarkup = `<dialog id="pin-note" aria-labelledby="pin-note-heading">
  <header><h2 id="pin-note-heading">Pin a Note</h2><button id="pin-note-close" aria-label="Close note">×</button></header>
  <form id="pin-note-form"><div class="pin-note-body"><span class="eyebrow">Selected passage</span><blockquote id="pin-note-quote"></blockquote>
  <label for="pin-note-text">Your note</label><textarea id="pin-note-text" rows="4" maxlength="10000" required placeholder="An idea, a question, or something to revisit…"></textarea>
  <label for="pin-note-title">Title <span class="small">suggested from your note · editable</span></label><input id="pin-note-title" maxlength="120" placeholder="A title will appear as you write">
  <p id="pin-note-message" class="small" role="status"></p></div>
  <footer><span class="small">Private · saved in Pinned Notes</span><button type="button" id="pin-note-cancel">Cancel</button><button type="submit" class="primary">Pin Note</button></footer></form>
</dialog>`;

export const recentNotesMarkup = `<section id="recent-notes" class="recent-notes" aria-labelledby="recent-notes-heading" hidden><div class="recent-notes-heading"><h3 id="recent-notes-heading">Pinned Notes</h3><button id="all-pinned-notes">View All <span aria-hidden="true">↗</span></button></div><div id="recent-notes-list"></div></section>`;

export function setupPinnedNotes(options: { document: () => StudioDocument; records: () => StoryReference[]; save: (note: StoryReference) => void; openRecord: (id: string) => void; openAll: () => void; focus: () => void }) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = get<HTMLDialogElement>('pin-note');
  let source: StudioDocument | undefined, anchor: TextAnchor | undefined, dirty = false, titleEdited = false, closing = false;
  function reset() { source = undefined; anchor = undefined; dirty = false; titleEdited = false; dialog.close(); }
  async function close() {
    if (closing) return; closing = true;
    try { if (!dirty || await confirmAction('Discard this note?', 'This note has not been pinned. Keep writing it or discard the draft.', 'Discard note', false)) { reset(); options.focus(); } }
    finally { closing = false; }
  }
  get('pin-note-close').onclick = get('pin-note-cancel').onclick = () => { void close(); };
  dialog.oncancel = e => { e.preventDefault(); void close(); };
  get('pin-note-text').oninput = () => {
    dirty = true;
    if (!titleEdited) get<HTMLInputElement>('pin-note-title').value = get<HTMLTextAreaElement>('pin-note-text').value.trim() ? suggestNoteTitle(get<HTMLTextAreaElement>('pin-note-text').value) : '';
  };
  get('pin-note-title').oninput = () => { dirty = true; titleEdited = !!get<HTMLInputElement>('pin-note-title').value.trim(); };
  get<HTMLFormElement>('pin-note-form').onsubmit = e => {
    e.preventDefault();
    if (!source || !anchor || source !== options.document()) { get('pin-note-message').textContent = 'This story changed. Copy your note before closing and selecting the passage again.'; return; }
    try { options.save(createPinnedNote(source, anchor.id, get<HTMLTextAreaElement>('pin-note-text').value, get<HTMLInputElement>('pin-note-title').value)); reset(); options.focus(); }
    catch (error) { get('pin-note-message').textContent = error instanceof Error ? error.message : 'The note could not be pinned. Your draft is still here.'; }
  };
  get('all-pinned-notes').onclick = options.openAll;
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  function refresh() {
    const notes = recentPinnedNotes(options.records()); get('recent-notes').hidden = !notes.length; get('recent-notes-list').replaceChildren();
    for (const note of notes) {
      const button = document.createElement('button'); button.className = 'recent-note';
      const title = document.createElement('strong'), excerpt = document.createElement('span'), time = document.createElement('time');
      title.textContent = note.name; excerpt.textContent = note.text.replace(/\s+/gu, ' ').trim(); time.textContent = noteTimestamp(note);
      const stamp = note.updatedAt ?? note.createdAt; if (stamp !== undefined) { time.dateTime = new Date(stamp).toISOString(); time.title = new Date(stamp).toLocaleString(); }
      button.append(title, excerpt, time); button.onclick = () => options.openRecord(note.id); get('recent-notes-list').append(button);
    }
  }
  return { refresh, hasUnsaved: () => dirty, reset, open(range?: TextAnchor) {
    if (dialog.open) return false;
    const doc = options.document(); const target = range ? doc.range(range.id) : undefined;
    if (range && !target) return false;
    // A note owns its anchor; a later AI revision must not retarget this evidence.
    const selected = target ? doc.anchor(target.from, target.to) : doc.anchor(); if (!selected) return false;
    source = doc; anchor = selected; dirty = false; titleEdited = false;
    get('pin-note-quote').textContent = selected.quote; get<HTMLTextAreaElement>('pin-note-text').value = ''; get<HTMLInputElement>('pin-note-title').value = ''; get('pin-note-message').textContent = '';
    dialog.showModal(); get('pin-note-text').focus(); return true;
  } };
}
