import { StudioDocument, schema } from '../editor/document.ts';
import { newPassage } from '../editor/passages.ts';
import type { ProposalData, ProposalStory, Reference } from './store.ts';

export const opening = [
  'The rain had stopped before dawn. Mara paused at the doorway, listening for footsteps on the stairs.',
  'Beyond the glass, the city was waking in pieces: a tram at the corner, the shutters of the bakery, a single gull balancing on the station clock. Everything looked almost as she remembered it.',
  'Elias set a cup beside her unopened letter. “You don’t have to read it today,” he said. He kept his hand on the saucer a moment longer than he needed to.',
  '“Then why did you bring it?” Mara asked.',
  'He looked toward the platform. The last train had left at midnight, but someone had lit the signal again.',
];
export const sampleReply = 'Elias turned the envelope over without opening it. A small blue mark crossed the seal. “Because it was addressed to the station,” he said, “and the station has been closed for eleven years.” He left the letter between them, close enough for her to reach.';
export function newStory(title = 'Untitled Story', sample = false): ProposalStory {
  const doc = new StudioDocument(sample ? opening : ['']);
  if (sample) {
    const tr = doc.state.tr;
    doc.state.doc.forEach((node, pos, index) => { if (index === 2 || index === 4) tr.setNodeMarkup(pos, undefined, { ...node.attrs, author: 'ai' }); });
    doc.dispatch(tr.setMeta('origin', 'fixture'));
    doc.dispatch(doc.state.tr.insert(0, schema.nodes.heading.create({ ...newPassage(), level: 1 }, schema.text('The last light at Bellwether'))));
  }
  const make = (id: string, kind: Reference['kind'], name: string, text: string, extra: Partial<Reference> = {}): Reference => ({ id, kind, name, text, control: 'unassigned', access: ['note', 'annotation'].includes(kind) ? 'private' : 'context', source: '', updated: Date.now(), ...extra });
  return { id: crypto.randomUUID(), title, collaboration: 'roleplay', background: sample ? 'An abandoned railway station. Two old friends, an unopened letter, and a signal that should have gone dark years ago. Let the mystery unfold slowly.' : '', document: doc.serialize(), updated: Date.now(), drafts: {}, records: sample ? [
    make('mara', 'character', 'Mara Venn', 'A former station archivist, returning to Bellwether after eleven years. Observant, practical, and unwilling to admit how much she missed the place. She has not opened the letter.', { control: 'human', source: opening[0] }),
    make('elias', 'character', 'Elias Rook', 'The station’s caretaker. A patient listener who expresses affection through small acts of care. He knows who left the letter, but has promised not to say.', { control: 'ai', source: opening[2] }),
    make('station', 'location', 'Bellwether Station', 'A disused railway station overlooking the harbor. The passenger service ended eleven years ago. The old signal tower still has power.'),
    make('signal', 'lore', 'The blue signal', 'A blue signal once meant that an unscheduled train had permission to enter the harbor line.'),
    make('letter', 'plot', 'The unopened letter', 'Who left the letter, and why was it addressed to a closed station? Keep the answer open.', { source: opening[2] }),
    make('note1', 'note', 'Let the station breathe', 'I want to spend a little more time with the ordinary sounds of the station before the mystery takes over.', { source: opening[1] }),
    make('direction', 'direction', 'Leave room for Mara', 'Write Elias and the surroundings. Leave Mara’s choices, dialogue and private thoughts to me.'),
    make('secret', 'memory', 'Elias recognizes the seal', 'Elias knows the blue mark belongs to Mara’s mother. Mara does not know this yet. Do not reveal it without a deliberate story beat.', { related: 'elias', source: 'Author-established secret. Not yet revealed in the manuscript.' }),
  ] : [] };
}
export function initialData(): ProposalData {
  const story = newStory('The Light We Left Behind', true);
  return { schema: 1, theme: 'midnight', current: story.id, stories: [story] };
}
