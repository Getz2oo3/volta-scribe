import type { StudioDocument } from './editor/document.ts';
import type { StoryReference } from './story.ts';

/** Private annotations and inactive/stale passage instructions never enter a request. */
export function applicableInstructions(records: StoryReference[], document: StudioDocument, target?: { from: number; to: number }): string {
  const active = records.filter(r => {
    if (r.kind !== 'instruction' || !r.enabled || !r.text.trim()) return false;
    if (r.scope === 'story') return true;
    const passage = document.passage(r.passageId);
    return !!passage && !!r.quote && passage.node.textContent.includes(r.quote) && (!target || passage.pos < target.to && passage.pos + passage.node.nodeSize > target.from);
  });
  const text = active.map(r => `${r.name} (${r.scope === 'story' ? 'whole story' : `linked passage: ${r.quote}`}):\n${r.text}`).join('\n\n');
  if (text.length > 8000) throw new Error('Active writing directions exceed 8,000 characters. Shorten or disable some in Story reference → Writing Directions.');
  return text;
}
