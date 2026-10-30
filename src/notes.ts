import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';

export function suggestNoteTitle(text: string): string {
  const words = text.trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return 'Untitled note';
  const opening = words.slice(0, 8).join(' ');
  const characters = Array.from(opening);
  while (characters.join('').length > 69) characters.pop();
  return opening.length > 72 ? `${characters.join('').trimEnd()}…` : opening + (words.length > 8 ? '…' : '');
}

export function createPinnedNote(document: StudioDocument, anchorId: string, text: string, title = '', now = Date.now()): StoryReference {
  const anchor = document.anchors.find(a => a.id === anchorId);
  if (!anchor) throw new Error('The selected passage is unavailable. Select it again before pinning a note.');
  if (!text.trim() || text.length > 10000 || title.trim().length > 120) throw new Error('Add a note of up to 10,000 characters and a title of up to 120 characters.');
  const passageId = document.state.doc.resolve(anchor.from).parent.attrs.passageId ?? '';
  return { id: crypto.randomUUID(), kind: 'note', name: title.trim() || suggestNoteTitle(text), text: text.trim(),
    passageId, quote: anchor.quote.slice(0, 2000), anchorId, createdAt: now, updatedAt: now };
}

export function recentPinnedNotes(records: StoryReference[], limit = 5) {
  return records.filter(r => r.kind === 'note').sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0) || a.id.localeCompare(b.id)).slice(0, limit);
}

export function noteTimestamp(record: StoryReference): string {
  const time = record.updatedAt ?? record.createdAt;
  return time === undefined ? 'Earlier note' : new Date(time).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function referenceQuote(document: StudioDocument, record: StoryReference) {
  return (record.anchorId && document.anchors.find(a => a.id === record.anchorId)?.quote) || record.quote;
}
