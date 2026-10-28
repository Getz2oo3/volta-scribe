export const writingChoices = {
  initiative: ['follow', 'balanced', 'proactive'],
  pacing: ['slow', 'measured', 'brisk'],
  creativity: ['grounded', 'balanced', 'inventive'],
  romance: ['natural', 'fade', 'off', 'adult'],
  violence: ['restrained', 'off', 'unrestricted'],
} as const;
export interface WritingPreferences {
  initiative: typeof writingChoices.initiative[number];
  pacing: typeof writingChoices.pacing[number];
  creativity: typeof writingChoices.creativity[number];
  romance: typeof writingChoices.romance[number];
  violence: typeof writingChoices.violence[number];
  style: string;
  boundaries: string;
}
export const writingDefaults: WritingPreferences = { initiative: 'follow', pacing: 'measured', creativity: 'balanced', romance: 'natural', violence: 'restrained', style: '', boundaries: '' };
export function readWriting(value: unknown): WritingPreferences {
  if (value === undefined) return { ...writingDefaults };
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid AI Writing preferences.');
  const input = value as Record<string, unknown>;
  const result = { ...writingDefaults };
  for (const key of Object.keys(writingChoices) as (keyof typeof writingChoices)[]) {
    const selected = input[key] === undefined ? writingDefaults[key] : input[key];
    if (!(writingChoices[key] as readonly unknown[]).includes(selected)) throw new Error(`Invalid AI Writing ${key} setting.`);
    Object.assign(result, { [key]: selected });
  }
  result.style = boundedText(input.style, 1000, 'Writing style');
  result.boundaries = boundedText(input.boundaries, 1000, 'Content boundaries');
  return result;
}
export function boundedText(value: unknown, limit: number, label: string): string {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > limit) throw new Error(`${label} must be text of up to ${limit} characters.`);
  return value.trim();
}

export function writingInstructions(value?: WritingPreferences): string {
  const s = readWriting(value);
  return [
    'AI WRITING PREFERENCES: These control your contribution, never ownership of the human characters.',
    {
      follow: 'INITIATIVE — FOLLOW MY LEAD: Answer the immediate interaction. Do not introduce an unsolicited plot hook, threat, interruption, revelation or major event. Do not seed future plans through ominous sensory details, suspicious behavior or foreshadowing either. Let the human bring planned developments into the scene or explicitly invite them in the next-contribution direction. Your character can respond naturally without manufacturing a new problem.',
      balanced: 'INITIATIVE — BALANCED: Respond to the immediate interaction first. When the scene has room, you may offer one modest opening or development; leave it unresolved for the human to engage with. Do not stack hooks or force a planned revelation into this turn.',
      proactive: 'INITIATIVE — PROACTIVE: You may introduce one meaningful, context-consistent development when appropriate. Leave space for the human to react. Do not resolve the whole encounter or manufacture their participation.',
    }[s.initiative],
    {
      slow: 'PACING — SLOW BURN: Linger in the current emotional or conversational beat. Let tension and relationships develop across turns; no abrupt escalation, time jumps or premature payoff.',
      measured: 'PACING — MEASURED: Develop the current beat before moving on. Do not skip over an unanswered question, greeting or invitation, or stack several developments into one response.',
      brisk: 'PACING — BRISK: Keep description economical and move the current exchange forward promptly, while leaving the human a turn. Brisk pacing is not permission to add a plot twist or skip their decisions.',
    }[s.pacing],
    {
      grounded: 'CREATIVE FREEDOM — GROUNDED: Stay close to established facts. Add only minimal ordinary details necessary for a natural response; avoid inventing significant history, motives or world rules.',
      balanced: 'CREATIVE FREEDOM — BALANCED: Add modest sensory details and characterization consistent with established facts. Leave important unknown history, secrets and world rules undecided.',
      inventive: 'CREATIVE FREEDOM — INVENTIVE: You may enrich the scene with original imagery, details and supporting elements consistent with canon and the chosen initiative. Invention does not authorize retcons or accelerated plot.',
    }[s.creativity],
    'Length, initiative, pacing and creativity are independent. Use extra length for the current beat, not extra events. Never pad a response by taking the human character’s turn. Explicit next-contribution direction may invite a development; background notes alone do not.',
    {
      off: 'ROMANCE BOUNDARY: Do not introduce romantic or sexual advances; keep interactions non-romantic.',
      fade: 'ROMANCE BOUNDARY: Affection may follow established relationships. Keep intimacy non-graphic and fade to black before intimate detail. Do not introduce romance merely because this setting permits it.',
      natural: 'ROMANCE BOUNDARY: Follow established relationships and the scene naturally; keep intimacy non-graphic. Do not introduce or escalate romance merely because this setting permits it.',
      adult: 'ROMANCE PREFERENCE — 18+ / NSFW ALLOWED: The writer allows adult themes involving adult characters. The application imposes no additional detail limit or fade-to-black requirement. Follow the scene within the selected model’s own content rules. This permission does not invite romance or escalation and does not override character ownership or the writer’s explicit boundaries.',
    }[s.romance],
    {
      off: 'VIOLENCE BOUNDARY: Do not introduce physical violence or injury. Favor nonviolent developments consistent with the scene.',
      restrained: 'VIOLENCE BOUNDARY: If conflict is established or invited, keep physical violence restrained and non-graphic. This setting does not invite conflict.',
      unrestricted: 'VIOLENCE PREFERENCE — NO APP LIMIT (18+): The application imposes no additional violence-detail limit. Follow the scene within the selected model’s own content rules. This permission does not invite conflict or escalation and does not override character ownership or the writer’s explicit boundaries.',
    }[s.violence],
    s.style ? `Optional style guidance (subject to ownership, pacing and content boundaries):\n${s.style}` : '',
    s.boundaries ? `Additional themes or details to avoid:\n${s.boundaries}` : '',
  ].filter(Boolean).join('\n');
}
