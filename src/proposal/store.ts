import type { EditorSnapshot } from '../story.ts';

export const proposalKey = 'srp.final-design-proposal-1.v1';
export type Category = 'character' | 'location' | 'lore' | 'plot' | 'note' | 'annotation' | 'bookmark' | 'direction' | 'memory';
export interface Reference {
  id: string; kind: Category; name: string; text: string; control: 'unassigned' | 'human' | 'ai';
  access: 'private' | 'context'; source: string; anchorId?: string; related?: string; updated: number;
}
export interface Draft {
  value: Reference; base: Reference | null; field: string; start: number; end: number; scroll: number;
}
export interface ProposalStory {
  id: string; title: string; background: string; document: EditorSnapshot;
  collaboration: 'roleplay' | 'co-writing';
  records: Reference[]; drafts: Record<string, Draft>; updated: number;
}
export interface ProposalData { schema: 1; theme: 'midnight' | 'paper'; current: string; stories: ProposalStory[] }

/** Drafts are deliberately outside records, so navigation never confirms unfinished work. */
export function draftConflict(draft: Draft, saved: Reference | undefined): boolean {
  return JSON.stringify(draft.base) !== JSON.stringify(saved ?? null);
}
export function commitDraft(story: ProposalStory, draft: Draft): void {
  const index = story.records.findIndex(r => r.id === draft.value.id);
  if (draftConflict(draft, story.records[index])) throw new Error('The saved record changed. Keep your draft as a copy or return to editing.');
  const record = { ...structuredClone(draft.value), updated: Date.now() };
  if (index < 0) story.records.push(record); else story.records[index] = record;
  delete story.drafts[record.id];
}
export function persistProposal(storage: Pick<Storage, 'setItem'>, data: ProposalData): void {
  // Synchronous write: a failed write must block navigation, never claim a draft was kept.
  storage.setItem(proposalKey, JSON.stringify(data));
}
export function readProposal(storage: Pick<Storage, 'getItem'>): ProposalData | undefined {
  const raw = storage.getItem(proposalKey);
  if (!raw) return;
  const value = JSON.parse(raw) as ProposalData;
  if (value.schema !== 1 || !Array.isArray(value.stories) || !value.stories.length || !value.stories.some(s => s.id === value.current)) throw new Error('The design preview data could not be opened. Export the local data before resetting it.');
  for (const story of value.stories) if (story.collaboration !== 'co-writing') story.collaboration = 'roleplay';
  return value;
}
