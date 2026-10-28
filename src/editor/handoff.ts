import type { Command, EditorState } from 'prosemirror-state';

export type ContinuationMode = 'automatic' | 'manual';

/** Controls future turns independently of the transport for the current turn. */
export class HandoffPolicy {
  mode: ContinuationMode = 'automatic';
  paused = false;
  running = false;
  private humanEdited = false;

  get canStartAutomatically() {
    return this.mode === 'automatic' && !this.paused && !this.running && this.humanEdited;
  }

  humanEdit() {
    // Edits made during a stream do not queue another turn after it finishes.
    if (!this.running) this.humanEdited = true;
  }

  setMode(mode: ContinuationMode) {
    this.mode = mode;
    this.paused = false;
  }

  pause() { this.paused = true; }
  resume() { this.paused = false; }

  start() {
    this.running = true;
    this.humanEdited = false;
  }

  complete() { this.running = false; }

  stop() {
    this.running = false;
    this.humanEdited = false;
    if (this.mode === 'automatic') this.pause();
  }

  newStory() {
    this.running = false;
    this.paused = false;
    this.humanEdited = false;
  }
}

export function isTurnBoundary(state: EditorState): boolean {
  const { empty, $from } = state.selection;
  return empty && $from.depth === 1 && $from.parent.type.name === 'paragraph' &&
    $from.parent.content.size === 0 && $from.index(0) === state.doc.childCount - 1 &&
    !!state.doc.textContent.trim();
}

/** The first Enter makes a normal paragraph; Enter on the trailing blank yields the turn. */
export function automaticHandoff(policy: HandoffPolicy, start: () => void): Command {
  return (state, dispatch) => {
    if (!policy.canStartAutomatically || !isTurnBoundary(state)) return false;
    if (dispatch) start();
    return true;
  };
}
