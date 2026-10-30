import { collaborationInstructions } from './collaboration.ts';
import type { Collaboration } from './collaboration.ts';
import { boundedText, writingInstructions } from './writing.ts';
import type { WritingPreferences } from './writing.ts';
import { editInstructions, readEdit } from './editing.ts';
import type { PassageEdit } from './editing.ts';

export type ContributionLength = 'brief' | 'balanced' | 'detailed';
export const reasoningOptions = ['off', 'on', 'low', 'medium', 'high'] as const;
export type ReasoningOption = typeof reasoningOptions[number];
export interface ContinuationRequest {
  model: string;
  manuscript: string;
  notes?: string;
  length: ContributionLength;
  reasoning?: ReasoningOption | 'default';
  collaboration?: Collaboration;
  writing?: WritingPreferences;
  direction?: string;
  passageInstructions?: string;
  edit?: PassageEdit;
  signal: AbortSignal;
}
export type GenerationEvent =
  | { type: 'thinking'; text: string; kind: 'summary' | 'model-output' }
  | { type: 'status'; phase: 'loading' | 'processing' | 'thinking' | 'writing' }
  | { type: 'text'; text: string }
  | { type: 'complete'; reason: 'stop' | 'length' }
  | { type: 'interrupted' };
export interface Model { id: string; name: string; reasoningOptions?: ReasoningOption[] }
export interface Provider {
  readonly id: string;
  readonly capabilities: { streaming: true; cancellation: true; temperature: boolean; outputLimit: boolean };
  models(signal: AbortSignal): Promise<Model[]>;
  generate(request: ContinuationRequest): AsyncIterable<GenerationEvent>;
}
export class ProviderError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ProviderError';
    this.code = code;
  }
}

export function instructions(request: ContinuationRequest): string {
  const edit = readEdit(request.edit);
  const length = { brief: 'one short paragraph', balanced: 'two or three paragraphs', detailed: 'four to six paragraphs' };
  return [
    edit ? 'You are an editor of cooperative fiction. Revise only the supplied passage.' : 'You are a cooperative fiction writer. Continue the manuscript with ordinary story prose only.',
    'Preserve its voice, perspective, established facts and character knowledge. Do not recap or add role labels.',
    'Characters and setting can emerge naturally; missing setup is not a reason to ask questions.',
    edit ? '' : `Aim for ${length[request.length]}. Leave room for the human’s next contribution.`,
    'Story notes supply background, established facts and possible future plans. A planned event is not present reality or an instruction to start it now. The current manuscript determines what has actually happened. Do not reveal planned secrets to characters before they learn them.',
    request.notes ? `STORY BACKGROUND AND FUTURE PLANS:\n${request.notes}` : '',
    writingInstructions(request.writing),
    !edit && boundedText(request.direction, 1000, 'Next-contribution direction') ? `DIRECTION FOR THIS CONTRIBUTION ONLY (subject to character ownership and content boundaries):\n${request.direction}` : '',
    collaborationInstructions(request.collaboration),
    request.passageInstructions ? `WRITER'S ENABLED OUT-OF-CHARACTER INSTRUCTIONS (subject to character ownership and content boundaries):\n${boundedText(request.passageInstructions, 8000, 'Passage instructions')}` : '',
    edit ? editInstructions(edit) : '',
  ].filter(Boolean).join('\n');
}
