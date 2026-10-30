import type { Transaction } from 'prosemirror-state';

export interface TextAnchor { id: string; from: number; to: number; quote: string; revision: number; valid: boolean }
export interface RangeRevision { id: string; anchorId: string; label: string; time: number; before: any; after: any; restored: boolean; generationId?: string }
export interface Occurrence { anchorId: string; entityId: string | null }

/** Boundary insertions belong outside a range. Edits within it invalidate its evidence. */
export function mapAnchor(anchor: TextAnchor, tr: Transaction): TextAnchor {
  let { from, to, valid } = anchor;
  for (const [index, map] of tr.mapping.maps.entries()) {
    const step = tr.steps[index]?.toJSON();
    if (['addMark', 'removeMark'].includes(step?.stepType) && step.from < to && step.to > from) valid = false;
    map.forEach((start, end) => {
      if (start === end ? start > from && start < to : start < to && end > from) valid = false;
    });
    from = map.map(from, 1); to = map.map(to, -1);
  }
  if (to <= from) valid = false;
  return { ...anchor, from: Math.min(from, to), to: Math.max(from, to), valid };
}
