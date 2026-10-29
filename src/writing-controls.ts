import { readWriting, writingDefaults } from './providers/writing.ts';
import type { WritingPreferences } from './providers/writing.ts';
import type { ContributionLength } from './providers/types.ts';

export const writingMarkup = `
  <section id="settings-writing" class="ai-writing-settings" role="tabpanel" aria-labelledby="tab-writing" hidden>
    <div class="writing-intro"><span class="eyebrow">Room for your voice</span><h3>How your partner writes</h3><p>Shape the next contribution. More detail needn’t mean more plot, and creativity needn’t mean taking the lead.</p></div>
    <div class="writing-grid">
      <div><label for="length">Response length</label><select id="length" aria-describedby="length-hint"><option value="brief">Brief</option><option value="balanced">Balanced</option><option value="detailed">Detailed</option></select><p id="length-hint" class="small"></p></div>
      <div><label for="writing-initiative">Initiative</label><select id="writing-initiative" aria-describedby="initiative-hint"><option value="follow">Follow my lead</option><option value="balanced">Balanced</option><option value="proactive">Proactive</option></select><p id="initiative-hint" class="small"></p></div>
      <div><label for="writing-pacing">Pacing</label><select id="writing-pacing" aria-describedby="pacing-hint"><option value="slow">Slow burn</option><option value="measured">Measured</option><option value="brisk">Brisk</option></select><p id="pacing-hint" class="small"></p></div>
      <div><label for="writing-creativity">Creative freedom</label><select id="writing-creativity" aria-describedby="creativity-hint"><option value="grounded">Grounded</option><option value="balanced">Balanced</option><option value="inventive">Inventive</option></select><p id="creativity-hint" class="small"></p></div>
    </div>
    <div class="next-direction"><label for="writing-direction">Next contribution <span class="optional">optional</span></label><textarea id="writing-direction" rows="2" maxlength="1000" aria-describedby="direction-hint" placeholder="e.g. Let them settle in and talk. Keep the strange lights for later."></textarea><p id="direction-hint" class="small">An instruction for the next completed reply, separate from story background. Kept if writing is interrupted.</p></div>
    <details class="writing-details"><summary>Voice & content boundaries</summary>
      <label for="writing-style">Writing style <span class="optional">optional</span></label><textarea id="writing-style" rows="2" maxlength="1000" placeholder="e.g. Natural dialogue, close third person, restrained description."></textarea>
      <div class="writing-grid"><div><label for="writing-romance">Romance & intimacy</label><select id="writing-romance" aria-describedby="content-limits-hint"><option value="off">No romantic advances</option><option value="fade">Fade to black</option><option value="natural">Follow the scene · non-graphic</option><option value="adult">18+ / NSFW allowed</option></select></div><div><label for="writing-violence">Violence</label><select id="writing-violence" aria-describedby="content-limits-hint"><option value="off">No violence</option><option value="restrained">Restrained · non-graphic</option><option value="unrestricted">No app limit · 18+</option></select></div></div>
      <p class="small" id="content-limits-hint">18+ options remove the app’s detail limits for that category. Your model’s own rules and any boundaries you write below still apply. Permission doesn’t ask the AI to introduce or escalate a theme.</p>
      <label for="writing-boundaries">Themes or details to avoid <span class="optional">optional</span></label><textarea id="writing-boundaries" rows="2" maxlength="1000" placeholder="e.g. No harm to animals. Avoid sudden time skips."></textarea>
    </details>
    <div class="writing-preference-footer"><p class="small" id="writing-storage">Choice defaults are remembered in this browser. Story preferences, style and next-turn direction save with this story.</p><button id="writing-reset">Reset writing defaults</button></div>
    <p class="small">Roleplay character ownership always applies. These guide the model; review its writing as you go.</p>
  </section>`;

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;
const key = 'srp.writing-defaults.v1';
export function loadWritingDefaults(storage?: Storage): { length: ContributionLength; writing: WritingPreferences } {
  try {
    const data = JSON.parse(storage?.getItem(key) ?? '{}');
    const writing = readWriting(data.writing);
    return { length: ['brief', 'balanced', 'detailed'].includes(data.length) ? data.length : 'balanced', writing: { ...writing, style: '', boundaries: '' } };
  } catch { return { length: 'balanced', writing: { ...writingDefaults } }; }
}
export function saveWritingDefaults(storage: Storage | undefined, length: ContributionLength, writing: WritingPreferences): boolean {
  try {
    if (!storage) return false;
    const { style: _style, boundaries: _boundaries, ...choices } = readWriting(writing);
    storage.setItem(key, JSON.stringify({ length, writing: choices })); return true;
  } catch { return false; }
}

export function setupWritingControls() {
  const field = (id: string) => document.getElementById(id) as HTMLSelectElement | HTMLTextAreaElement;
  let storage: Storage | undefined;
  try { storage = localStorage; } catch { /* Defaults remain usable without storage. */ }
  let directionVersion = 0;
  const choices = ['initiative', 'pacing', 'creativity', 'romance', 'violence'] as const;
  const initial = loadWritingDefaults(storage);
  function read(): WritingPreferences {
    return readWriting(Object.fromEntries([...choices, 'style', 'boundaries'].map(name => [name, field(`writing-${name}`).value])));
  }
  function explain() {
    const s = read();
    const descriptions = {
      length: { brief: 'About one short paragraph.', balanced: 'About two or three paragraphs, leaving space for your turn.', detailed: 'About four to six paragraphs on the current beat—not extra events.' }[field('length').value],
      initiative: { follow: 'Respond to your lead; leave new plot developments to you.', balanced: 'Respond first, with room for a modest new opening.', proactive: 'Offer a meaningful development, then leave you room to react.' }[s.initiative],
      pacing: { slow: 'Linger in the moment. Let tension develop across turns.', measured: 'Let the current interaction breathe before moving on.', brisk: 'Keep the exchange moving without skipping your decisions.' }[s.pacing],
      creativity: { grounded: 'Stay close to established facts and ordinary details.', balanced: 'Add fitting detail without inventing major history or secrets.', inventive: 'Explore original detail while respecting canon and initiative.' }[s.creativity],
    };
    for (const [name, text] of Object.entries(descriptions)) document.getElementById(`${name}-hint`)!.textContent = text ?? '';
  }
  function apply(length: ContributionLength, writing: WritingPreferences) {
    field('length').value = length;
    for (const name of [...choices, 'style', 'boundaries'] as const) field(`writing-${name}`).value = writing[name];
    explain();
  }
  function save() {
    const saved = saveWritingDefaults(storage, field('length').value as ContributionLength, read());
    if (!saved) document.getElementById('writing-storage')!.textContent = 'Browser storage is unavailable. These preferences apply to this session only.';
  }
  apply(initial.length, initial.writing);
  for (const id of ['length', ...choices.map(name => `writing-${name}`)]) field(id).onchange = () => { explain(); save(); };
  field('writing-direction').oninput = () => { directionVersion++; };
  document.getElementById('writing-reset')!.onclick = () => {
    // Reset reusable choices only; never erase an author's written guidance.
    apply('balanced', { ...writingDefaults, style: field('writing-style').value, boundaries: field('writing-boundaries').value }); save();
  };
  return {
    load: (length: ContributionLength, writing: WritingPreferences, direction: string) => { apply(length, writing); field('writing-direction').value = direction; directionVersion++; },
    snapshot: () => ({ writing: read(), direction: field('writing-direction').value.trim(), version: directionVersion }),
    completed: (snapshot: { direction: string; version: number }) => {
      if (snapshot.version === directionVersion && snapshot.direction === field('writing-direction').value.trim()) { field('writing-direction').value = ''; directionVersion++; }
    },
    newStory: () => { for (const name of ['style', 'boundaries', 'direction']) field(`writing-${name}`).value = ''; directionVersion++; },
  };
}
