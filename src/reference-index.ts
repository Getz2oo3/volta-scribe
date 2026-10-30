import type { StoryReference } from './story.ts';
export const referenceCategories = [
  { kind: 'character', title: 'Characters', singular: 'character', details: 'Character notes', hint: 'Identity, personality, relationships and details to remember.' },
  { kind: 'location', title: 'Locations', singular: 'location', details: 'Location details', hint: 'Appearance, atmosphere and what happens here.' },
  { kind: 'lore', title: 'Lore', singular: 'lore entry', details: 'Lore details', hint: 'World rules, history, objects and terminology.' },
  { kind: 'plot', title: 'Plot threads', singular: 'plot thread', details: 'Plot notes', hint: 'What happened, what remains unresolved and possible next steps.' },
  { kind: 'note', title: 'Pinned notes', singular: 'pinned note', details: 'Notes', hint: 'Facts, ideas and writing reminders.' },
  { kind: 'bookmark', title: 'Bookmarks', singular: 'bookmark', details: 'Why this passage matters', hint: 'A moment to return to in the manuscript.' },
  { kind: 'annotation', title: 'Annotations', singular: 'annotation', details: 'Private passage notes', hint: 'Private comments. These are not sent to the AI.' },
  { kind: 'instruction', title: 'Writing Directions', singular: 'writing direction', details: 'How should the AI approach the writing?', hint: 'For example: keep this encounter tense; this character has not learned her name.' },
] as const;
export type ReferenceKind = StoryReference['kind'];
export function indexLetter(name: string) { return name.trim().charAt(0).normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase() || '#'; }
export function referenceIndex(records: StoryReference[], kind: ReferenceKind, query: string, sort: string, letter = '') {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return records.filter(r => r.kind === kind && (!letter || indexLetter(r.name) === letter) && terms.every(term => `${r.name} ${(r.aliases ?? []).join(' ')} ${r.text} ${r.quote}`.toLocaleLowerCase().includes(term)))
    .sort((a, b) => (sort === 'za' ? -1 : 1) * a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) || a.id.localeCompare(b.id));
}
