import { EditorView } from 'prosemirror-view';
import { keymap } from 'prosemirror-keymap';
import { toggleMark, setBlockType } from 'prosemirror-commands';
import { TextSelection } from 'prosemirror-state';
import { undo, redo, isHistoryTransaction } from 'prosemirror-history';
import { StudioDocument, schema, insertLineBreak } from './editor/document.ts';
import { HandoffPolicy, automaticHandoff } from './editor/handoff.ts';
import { readSSE } from './providers/sse.ts';
import { streamWatchdog } from './providers/watchdog.ts';
import type { Model } from './providers/types.ts';
import { setupConnection } from './connection.ts';
import { ModelPreferences } from './model-preferences.ts';
import { setupWritingControls, writingMarkup } from './writing-controls.ts';
import { passageView } from './editor/passages.ts';
import type { PassageSnapshot } from './editor/document.ts';
import { paragraphToolsMarkup, setupParagraphTools } from './paragraph-tools.ts';
import { editActions } from './providers/editing.ts';
import { apiConnectionsMarkup } from './api-connections.ts';
import { setupThinkingPane } from './thinking-pane.ts';
import { Autosave, storyRequest } from './autosave.ts';
import { setupLibrary, libraryMarkup } from './library.ts';
import { validateStory } from './story.ts';
import type { SavedStory, StorySnapshot } from './story.ts';
import { searchPlugin, setupSearch, findMarkup } from './editor/search.ts';
import { setupReferences, referencesMarkup } from './references.ts';
import { newPassage } from './editor/passages.ts';
import { saveDownload } from './desktop.ts';
import type { PassageEdit } from './providers/editing.ts';
import '@fontsource/libre-baskerville/latin-400.css';
import '@fontsource/libre-baskerville/latin-400-italic.css';
import '@fontsource/libre-baskerville/latin-700.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-600.css';
import './style.css';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="brand-mark" aria-hidden="true">s<span>r</span></span><span>Simple RolePlay</span></div>
    <span class="breadcrumb">Writing studio <span>/</span> <span id="story-name">Untitled story</span></span>
    <div class="themes" aria-label="Appearance"><button data-theme="midnight" aria-pressed="true">Midnight</button><button data-theme="paper" aria-pressed="false">Paper</button></div>
  </header>
  <div class="toolbar">
    <div><button id="nav-toggle" aria-expanded="false" aria-controls="navigator">☰ <span>Manuscript</span></button><button id="new-story">＋ New story</button><button id="open-library">Stories</button></div>
    <div><button id="format-toggle" aria-expanded="false" aria-controls="formatting">Aa <span>Formatting</span></button><button id="focus" aria-pressed="false">Focus</button><button id="notes-toggle" aria-expanded="false" aria-controls="notes">Story notes</button><button id="settings-open" aria-haspopup="dialog">Settings</button></div>
  </div>
  <div class="workspace">
    <aside id="navigator" hidden>
      <div class="panel-heading">Manuscript <button id="nav-close" aria-label="Close manuscript navigator">×</button></div>
      <span class="eyebrow">In this story</span><div id="outline"></div><div id="bookmark-list"></div>
      <details class="organize"><summary>Organize manuscript</summary><label for="section-name">Section name <span class="small">optional</span></label><input id="section-name" maxlength="120"><button id="add-scene">Insert scene break</button><button id="add-chapter">Insert chapter</button><button id="add-bookmark">Bookmark passage</button></details>
      <div class="panel-foot"><button id="export">Download manuscript</button></div>
    </aside>
    <main>
      <section id="formatting" hidden aria-label="Writing tools">
        <div class="format-actions"><button data-mark="strong" aria-label="Bold"><b>B</b></button><button data-mark="em" aria-label="Italic"><i>I</i></button><button data-mark="underline" aria-label="Underline"><u>U</u></button><button data-mark="strike" aria-label="Strikethrough"><s>S</s></button><button id="undo">Undo</button><button id="redo">Redo</button><select id="block-style" aria-label="Paragraph style"><option value="paragraph">Paragraph</option><option value="heading">Heading</option><option value="chapter">Chapter heading</option></select><button id="find-open">Find & replace</button><button id="annotate">Annotate passage</button></div>
      </section>
      ${findMarkup}
      <article class="manuscript">
        <div class="scene-heading"><span id="current-section" class="eyebrow">The beginning</span><span id="scene-count">0 scene words</span></div>
        <input id="title" aria-label="Story title" placeholder="Untitled story" maxlength="120">
        <div id="editor"></div>
        <details id="thinking-details" hidden><summary>Show thinking details</summary><div id="thinking-scroll" role="region" aria-label="Thinking output" tabindex="0"><span id="thinking-kind" class="small"></span><pre id="thinking-text"></pre></div></details>
        <div class="writing-controls"><span id="activity" role="status">A place to begin.</span><div><button id="stop" hidden>Stop writing</button><button id="continue" class="primary">Continue <span aria-hidden="true">↗</span></button></div></div>
        <div class="handoff-controls"><div class="mode-switch" role="group" aria-label="Continuation behavior"><button id="automatic-mode" aria-pressed="true">Automatic</button><button id="manual-mode" aria-pressed="false">Manual</button></div><button id="pause-auto">Pause auto</button><button id="selected-paragraph" aria-haspopup="dialog">Paragraph actions</button><button id="ai-controls" aria-haspopup="dialog">AI Writing</button></div>
        <p class="handoff-hint" id="handoff-hint">Enter on an empty final paragraph hands off to the AI. Continue / Ctrl+Enter works anytime.</p>
      </article>
    </main>
    <aside id="notes" hidden>
      <div class="panel-heading">Story notes <button id="notes-close" aria-label="Close story notes">×</button></div>
      <label class="eyebrow" for="story-notes">Keep in mind</label>
      <textarea id="story-notes" rows="10" maxlength="4000" aria-describedby="story-background-hint" placeholder="Background, established facts and future possibilities. All optional."></textarea>
      <p id="story-background-hint" class="small">Background, not a cue to make everything happen now. Direct the next reply in <button id="writing-settings" class="inline-link" aria-haspopup="dialog">AI Writing</button>.</p>
      <button id="references-open">Characters, places & notes ↗</button>
      <div class="story-summary"><span id="collaboration-summary" class="eyebrow">Roleplay</span><p id="ownership-summary" class="small"></p><button id="story-settings" aria-haspopup="dialog">Edit story settings ↗</button></div>
    </aside>
  </div>
  <dialog id="settings" aria-labelledby="settings-title" aria-describedby="settings-description">
    <div class="settings-heading"><div><span class="eyebrow">Your writing studio</span><h2 id="settings-title">Settings</h2></div><button id="settings-close" aria-label="Close settings">×</button></div>
    <p id="settings-description">Make the space your own. Story and AI changes apply to the next contribution.</p>
    <div class="settings-tabs" role="tablist" aria-label="Settings sections">
      <button id="tab-collaboration" role="tab" aria-selected="true" aria-controls="settings-collaboration" data-section="collaboration">Collaboration</button>
      <button id="tab-writing" role="tab" aria-selected="false" aria-controls="settings-writing" data-section="writing" tabindex="-1">AI Writing</button>
      <button id="tab-connection" role="tab" aria-selected="false" aria-controls="settings-connection" data-section="connection" tabindex="-1">AI connection</button>
      <button id="tab-appearance" role="tab" aria-selected="false" aria-controls="settings-appearance" data-section="appearance" tabindex="-1">Appearance</button>
    </div>
    <div class="settings-content">
      ${writingMarkup}
      <section id="settings-collaboration" class="collaboration" role="tabpanel" aria-labelledby="tab-collaboration">
        <label class="eyebrow" for="collaboration-mode">Write together</label>
        <select id="collaboration-mode" aria-describedby="collaboration-hint"><option value="roleplay">Roleplay</option><option value="co-writing">Co-writing</option></select>
        <p id="collaboration-hint" class="small"></p>
        <fieldset id="character-ownership" aria-describedby="ownership-hint">
          <legend>Character ownership <span>optional</span></legend>
          <label for="human-characters">I write</label>
          <input id="human-characters" type="text" maxlength="500" placeholder="e.g. the woman at the bar" autocomplete="off">
          <label for="ai-characters">AI writes</label>
          <input id="ai-characters" type="text" maxlength="500" placeholder="e.g. the bartender" autocomplete="off">
        </fieldset>
        <p id="ownership-hint" class="small"></p>
      </section>
      <section id="settings-connection" class="connection" role="tabpanel" aria-labelledby="tab-connection" hidden>
        <label class="eyebrow" for="provider">Writing partner</label><select id="provider"><option value="lm-studio">LM Studio</option><option value="chatgpt">ChatGPT</option><option value="api">API connection</option></select><p id="provider-name">LM Studio · local inference</p>
        ${apiConnectionsMarkup}
        <div id="chatgpt-connection" class="account-card" hidden>
          <label for="chatgpt-account">ChatGPT account</label><select id="chatgpt-account"><option value="">Add an account or workspace</option></select>
          <p class="small">Continue with your eligible ChatGPT plan. Your scene, story notes and character assignments go to OpenAI when you ask the AI to write.</p>
          <div class="account-actions"><button id="chatgpt-login" class="chatgpt-signin">Continue with ChatGPT</button><button id="chatgpt-cancel" hidden>Cancel sign-in</button><button id="chatgpt-logout" hidden>Sign out</button></div>
          <p id="chatgpt-status" role="status" class="small"></p><a id="chatgpt-launch" target="_blank" rel="noreferrer" hidden>Open sign-in page ↗</a>
          <p id="chatgpt-plan" class="small" hidden>Using ChatGPT plan</p><a href="https://chatgpt.com/settings/usage" target="_blank" rel="noreferrer">Manage usage ↗</a>
          <div id="chatgpt-welcome" hidden><h3>You’re using your ChatGPT plan</h3><p class="small">Eligible AI contributions use your plan allowance or available credits. Manage this app’s access and limits in ChatGPT settings.</p><button id="chatgpt-got-it" class="primary">Got it</button></div>
        </div>
        <button id="connect">Find available models</button><label for="model">Model</label><select id="model"><option value="">Choose a model</option></select><div id="thinking-control" hidden><label for="thinking">Thinking</label><select id="thinking"><option value="default">Model default</option></select></div><p id="connection-status" role="status"></p>
      </section>
      <section id="settings-appearance" class="appearance" role="tabpanel" aria-labelledby="tab-appearance" hidden>
        <span class="eyebrow">Room to write</span><p>The manuscript fills the available space. Adjust its breathing room here.</p>
        <label for="text-size">Text size <output id="text-size-value" for="text-size">20 px</output></label><input id="text-size" type="range" min="16" max="26" value="20">
        <label for="leading">Line spacing <output id="leading-value" for="leading">1.85</output></label><input id="leading" type="range" min="1.5" max="2.2" step="0.05" value="1.85">
        <label for="page-margin">Side margins <output id="page-margin-value" for="page-margin">40 px</output></label><input id="page-margin" type="range" min="24" max="96" step="4" value="40">
        <label for="prose-font">Story typeface</label><select id="prose-font"><option value="literary">Libre Baskerville</option><option value="georgia">Georgia</option></select>
        <label for="paragraph-spacing">Paragraph spacing <output id="paragraph-spacing-value">1.05 em</output></label><input id="paragraph-spacing" type="range" min="0.4" max="2" step="0.05" value="1.05">
        <label class="check-label"><input id="typewriter" type="checkbox"> Typewriter scrolling</label>
        <p class="small">Appearance changes are immediate and don’t change your text. Margins adapt to smaller screens.</p>
      </section>
    </div>
    <div class="settings-footer"><span class="small">Changes apply to the next contribution</span><button id="settings-done" class="primary">Done</button></div>
  </dialog>
  <footer><span id="word-count">0 words</span><span id="selection-count"></span><span id="save-status" role="status">Opening local stories…</span><button id="save-retry" hidden>Retry save</button></footer>${paragraphToolsMarkup}${libraryMarkup}${referencesMarkup}`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const writingControls = setupWritingControls();
let current: { id: string; controller: AbortController; phase: string; target?: PassageSnapshot } | null = null;
let availableModels: Model[] = [];
let dirty = false;
let saving: Autosave | undefined;
let loadingStory = false;
function markChanged() { if (loadingStory) return; dirty = true; saving?.changed(); }
let statusTimer: ReturnType<typeof setTimeout>;
let modelRequest = 0;
let generationNumber = 0;
const handoff = new HandoffPolicy();
const handOffAtBoundary = automaticHandoff(handoff, () => { void continueWriting('automatic'); });
const shortcuts = keymap({
  'Mod-z': undo, 'Mod-y': redo, 'Shift-Mod-z': redo,
  'Mod-b': toggleMark(schema.marks.strong), 'Mod-i': toggleMark(schema.marks.em),
  'Mod-u': toggleMark(schema.marks.underline),
  'Shift-Enter': insertLineBreak,
  'Mod-Enter': () => { void continueWriting(); return true; },
});
let manuscript = new StudioDocument([''], [shortcuts, searchPlugin]);
const view = new EditorView(el('editor'), {
  state: manuscript.state,
  dispatchTransaction: tr => manuscript.dispatch(tr),
  nodeViews: { paragraph: node => passageView(node, (id, button) => paragraphTools.open(id, button)), heading: node => passageView(node, (id, button) => paragraphTools.open(id, button)) },
  handleKeyDown(editor, event) {
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey ||
      event.repeat || event.isComposing || editor.composing || event.keyCode === 229) return false;
    return handOffAtBoundary(editor.state, manuscript.dispatch, editor);
  },
  attributes: { 'aria-label': 'Manuscript', role: 'textbox', 'aria-multiline': 'true', spellcheck: 'true', autocorrect: 'off', 'data-placeholder': 'Begin anywhere…' },
});

function bindDocument() {
  manuscript.onInterrupt = () => stopWriting('Stopped for your edit. Partial prose is yours to keep.', false);
  manuscript.onChange = tr => {
    const changed = view.state.doc !== manuscript.state.doc;
    if (changed && !['generation', 'revision'].includes(tr.getMeta('origin')) && !isHistoryTransaction(tr) &&
      view.state.doc.textContent.trim() !== manuscript.state.doc.textContent.trim()) handoff.humanEdit();
    view.updateState(manuscript.state);
    if (current?.target && !manuscript.unchanged(current.target)) stopWriting('Revision stopped because that paragraph changed. Your edit is retained.');
    if (changed) markChanged();
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      el('word-count').textContent = `${words(manuscript.text).toLocaleString()} words`;
      const selection = manuscript.state.selection;
      const selected = manuscript.state.doc.textBetween(selection.from, selection.to, ' ');
      el('selection-count').textContent = selected.trim() ? `${words(selected)} selected` : '';
      updateOutline(); search.refresh();
    }, 80);
    if (current) showActivity();
    if (tr.selectionSet && tr.getMeta('origin') !== 'generation' && el<HTMLInputElement>('typewriter').checked && document.activeElement === view.dom) requestAnimationFrame(centerCaret);
  };
}
bindDocument();
const paragraphTools = setupParagraphTools({ document: () => manuscript, busy: () => !!current,
  run: reviseParagraph, restored: () => { handoff.pause(); updateHandoffControls(); el('activity').textContent = 'Previous version restored. Other versions are still available.'; },
});
el('selected-paragraph').onclick = () => {
  const node = manuscript.state.selection.$from.parent;
  if (node.attrs.passageId && node.textContent.trim()) paragraphTools.open(node.attrs.passageId, el('selected-paragraph'));
  else el('activity').textContent = 'Place your cursor in a paragraph, or use its margin button.';
};
el('ai-controls').onclick = () => openSettings('writing');
const thinkingPane = setupThinkingPane(el<HTMLDetailsElement>('thinking-details'), el('thinking-scroll'), el('thinking-text'), el('thinking-kind'));
function resetThinking() { thinkingPane.reset(); }
function addThinking(event: { text: string; kind: string }) { thinkingPane.append(event); }
function showActivity() {
  if (current) el('activity').textContent = current.phase + (manuscript.active?.sourceChanged ? ' · using prose from before your latest edit' : '…');
}
function updateHandoffControls() {
  const auto = handoff.mode === 'automatic';
  el('automatic-mode').setAttribute('aria-pressed', String(auto));
  el('manual-mode').setAttribute('aria-pressed', String(!auto));
  el('pause-auto').hidden = !auto;
  el('pause-auto').textContent = handoff.paused ? 'Resume auto' : 'Pause auto';
  el('pause-auto').setAttribute('aria-label', handoff.paused ? 'Resume future automatic handoffs' : 'Pause future automatic handoffs; current writing continues');
  el('handoff-hint').textContent = !auto
    ? 'Manual mode. Continue / Ctrl+Enter hands off. Switching modes does not stop current writing.'
    : handoff.paused
      ? 'Automatic handoff paused. Continue / Ctrl+Enter still works; Resume auto enables future handoffs.'
      : 'Enter on an empty final paragraph hands off to the AI. Continue / Ctrl+Enter works anytime.';
}
el('automatic-mode').onclick = () => { handoff.setMode('automatic'); updateHandoffControls(); markChanged(); };
el('manual-mode').onclick = () => { handoff.setMode('manual'); updateHandoffControls(); markChanged(); };
el('pause-auto').onclick = () => { if (handoff.paused) handoff.resume(); else handoff.pause(); updateHandoffControls(); markChanged(); };
updateHandoffControls();
function words(text: string) { return text.trim() ? text.trim().split(/\s+/u).length : 0; }
function panel(id: 'notes' | 'navigator', open: boolean) {
  if (document.body.classList.contains('focus-mode')) setFocus(false);
  el(id).hidden = !open;
  el(id === 'notes' ? 'notes-toggle' : 'nav-toggle').setAttribute('aria-expanded', String(open));
  document.body.classList.toggle(id === 'notes' ? 'notes-open' : 'nav-open', open);
}
function setFocus(on: boolean) {
  document.body.classList.toggle('focus-mode', on);
  el('focus').setAttribute('aria-pressed', String(on));
  el('focus').textContent = on ? 'Exit focus' : 'Focus';
}
for (const [button, id] of [['nav-toggle', 'navigator'], ['notes-toggle', 'notes']] as const) el(button).onclick = () => panel(id, !!el(id).hidden);
el('nav-close').onclick = () => panel('navigator', false);
el('notes-close').onclick = () => panel('notes', false);
el('focus').onclick = () => setFocus(!document.body.classList.contains('focus-mode'));
el('format-toggle').onclick = () => { el('formatting').hidden = !el('formatting').hidden; el('format-toggle').setAttribute('aria-expanded', String(!el('formatting').hidden)); };
type SettingsSection = 'collaboration' | 'writing' | 'connection' | 'appearance';
const settingsDialog = el<HTMLDialogElement>('settings');
const settingsTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-section]'));
let settingsReturnFocus: HTMLElement | null = null;
function selectSettings(section: SettingsSection) {
  if (section === 'connection') void connection.refreshApis();
  for (const tab of settingsTabs) {
    const active = tab.dataset.section === section;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    el(`settings-${tab.dataset.section}`).hidden = !active;
  }
}
function openSettings(section: SettingsSection = 'collaboration') {
  selectSettings(section);
  if (!settingsDialog.open) {
    settingsReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    settingsDialog.showModal();
    document.body.classList.add('settings-open');
  }
  el(`tab-${section}`).focus();
}
el('settings-open').onclick = () => openSettings();
el('story-settings').onclick = () => openSettings();
el('writing-settings').onclick = () => openSettings('writing');
el('settings-close').onclick = el('settings-done').onclick = () => settingsDialog.close();
settingsDialog.onclose = () => {
  document.body.classList.remove('settings-open');
  settingsReturnFocus?.focus({ preventScroll: true });
};
for (const [index, tab] of settingsTabs.entries()) {
  tab.onclick = () => selectSettings(tab.dataset.section as SettingsSection);
  tab.onkeydown = e => {
    const next = e.key === 'ArrowRight' ? (index + 1) % settingsTabs.length : e.key === 'ArrowLeft' ? (index + settingsTabs.length - 1) % settingsTabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? settingsTabs.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); selectSettings(settingsTabs[next].dataset.section as SettingsSection); settingsTabs[next].focus();
  };
}
el('title').oninput = () => { markChanged(); el('story-name').textContent = el<HTMLInputElement>('title').value.trim() || 'Untitled story'; };
el('story-notes').oninput = () => { markChanged(); };
for (const id of ['writing-style', 'writing-boundaries', 'writing-direction']) {
  el(id).addEventListener('input', () => { markChanged(); });
}
function updateCollaboration() {
  const roleplay = el<HTMLSelectElement>('collaboration-mode').value === 'roleplay';
  el<HTMLFieldSetElement>('character-ownership').disabled = !roleplay;
  el('collaboration-hint').textContent = roleplay ? 'The AI writes its side and leaves your characters’ responses to you.' : 'Share the whole cast. The AI may write any character’s dialogue, actions and thoughts.';
  el('ownership-hint').textContent = roleplay ? 'Names or descriptions are enough. Leave blank to follow the scene. Both writers can introduce supporting characters.' : 'Assignments are kept for switching back to Roleplay; they do not restrict Co-writing.';
  el('collaboration-summary').textContent = roleplay ? 'Roleplay' : 'Co-writing';
  const human = el<HTMLInputElement>('human-characters').value.trim();
  const ai = el<HTMLInputElement>('ai-characters').value.trim();
  el('ownership-summary').textContent = roleplay ? (human || ai ? `You: ${human || 'unassigned'}\nAI: ${ai || 'unassigned'}` : 'Characters can emerge as you write.') : 'Writing the whole cast together.';
}
el('collaboration-mode').onchange = () => { markChanged(); updateCollaboration(); };
el('human-characters').oninput = el('ai-characters').oninput = () => { markChanged(); updateCollaboration(); };
updateCollaboration();
for (const [id, property, unit] of [['text-size', '--prose-size', 'px'], ['leading', '--leading', ''], ['page-margin', '--page-margin', 'px']]) {
  el<HTMLInputElement>(id).oninput = e => {
    const value = (e.target as HTMLInputElement).value;
    document.body.style.setProperty(property, value + unit);
    el<HTMLOutputElement>(`${id}-value`).value = value + (unit ? ` ${unit}` : '');
    markChanged();
  };
}
document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach(button => button.onclick = () => {
  document.body.dataset.theme = button.dataset.theme;
  document.querySelectorAll('[data-theme]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  markChanged();
});
document.querySelectorAll<HTMLButtonElement>('[data-mark]').forEach(button => {
  button.onmousedown = e => e.preventDefault();
  button.onclick = () => { toggleMark(schema.marks[button.dataset.mark!])(manuscript.state, manuscript.dispatch); view.focus(); };
});
el('undo').onmousedown = el('redo').onmousedown = e => e.preventDefault();
el('undo').onclick = () => { undo(manuscript.state, manuscript.dispatch); view.focus(); };
el('redo').onclick = () => { redo(manuscript.state, manuscript.dispatch); view.focus(); };
el('new-story').onclick = () => { void newStory(); };
let startingStory = false;
async function newStory() {
  if (loadingStory || startingStory) return;
  startingStory = true;
  try {
    stopWriting('A place to begin.');
    try { await saving?.flush(); } catch { library.open(); return; }
    resetStory(); markChanged();
  } finally { startingStory = false; }
}
function resetStory() {
  loadingStory = true; saving?.blank();
  paragraphTools.close(); resetThinking();
  handoff.newStory(); updateHandoffControls();
  manuscript = new StudioDocument([''], [shortcuts, searchPlugin]); bindDocument(); view.updateState(manuscript.state);
  el<HTMLInputElement>('title').value = ''; el<HTMLTextAreaElement>('story-notes').value = '';
  el<HTMLSelectElement>('collaboration-mode').value = 'roleplay';
  el<HTMLInputElement>('human-characters').value = ''; el<HTMLInputElement>('ai-characters').value = '';
  updateCollaboration();
  writingControls.newStory();
  references.load([]); search.close();
  el('story-name').textContent = 'Untitled story'; el('word-count').textContent = '0 words'; el('selection-count').textContent = '';
  loadingStory = false; dirty = false; updateOutline(); view.focus();
}
el('export').onclick = async () => {
  const title = el<HTMLInputElement>('title').value.trim() || 'Untitled story';
  try { await saveDownload(`${title}\n\n${manuscript.text}`, `${title.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0,80) || 'story'}.txt`, 'text/plain;charset=utf-8'); }
  catch { el('activity').textContent = 'The manuscript could not be exported. Please try another destination.'; }
};
window.addEventListener('beforeunload', e => { if (saving?.dirty || dirty) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', e => {
  // Escape belongs to the open dialog, not generation or Focus Mode behind it.
  if (document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void saving?.retry().catch(() => {}); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); library.open(); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); search.open(); return; }
  if (e.key === 'Escape') { if (current) stopWriting(); else setFocus(false); }
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); setFocus(!document.body.classList.contains('focus-mode')); }
});

let preferenceStorage: Storage | undefined;
try { preferenceStorage = localStorage; } catch { /* Private browsing can disable storage. */ }
const modelPreferences = new ModelPreferences(preferenceStorage);
let catalogController: AbortController | undefined;
let catalogLoading = false;
const connection = setupConnection(ready => {
  if (current) stopWriting('Connection changed. Partial prose is retained.');
  ++modelRequest;
  catalogController?.abort(); catalogLoading = false;
  availableModels = [];
  el<HTMLSelectElement>('model').replaceChildren(new Option('Choose a model', ''));
  el('connect').removeAttribute('disabled');
  el('connection-status').textContent = 'Find models for this connection.';
  updateThinking();
  if (ready) void loadModels();
}, () => openSettings('connection'), modelPreferences);
async function loadModels() {
  const request = ++modelRequest;
  catalogController?.abort();
  const controller = new AbortController(); catalogController = controller; catalogLoading = true;
  const identity = connection.identity();
  const previous = el<HTMLSelectElement>('model').value || modelPreferences.model(identity.provider, identity.profile);
  el('connect').setAttribute('disabled', ''); el('connection-status').textContent = 'Looking for available models…';
  try {
    connection.requireReady();
    const response = await fetch('/api/models', { headers: { 'X-SRP-Request': 'studio', ...connection.headers() }, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45_000)]) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (request !== modelRequest) return;
    el('provider-name').textContent = data.provider === 'lm-studio' ? 'LM Studio · local inference' : data.provider === 'chatgpt' ? 'ChatGPT plan · remote inference' : 'API connection · selected endpoint';
    const select = el<HTMLSelectElement>('model'); select.replaceChildren(new Option('Choose a model', ''));
    availableModels = data.models;
    for (const model of availableModels) select.add(new Option(model.name, model.id));
    if (previous && availableModels.some(model => model.id === previous)) select.value = previous;
    updateThinking();
    el('connection-status').textContent = select.value ? 'Ready to write · model choice remembered on this browser.' : previous ? 'Your saved model is unavailable on this connection. Choose another model.' : data.models.length ? 'Choose a model once; this browser will remember it for this connection.' : 'No models are available on this connection.';
  } catch (error) { if (request === modelRequest) el('connection-status').textContent = error instanceof Error ? error.message : 'Could not connect.'; }
  finally { if (request === modelRequest) { catalogLoading = false; el('connect').removeAttribute('disabled'); } }
}
el('connect').onclick = () => { void loadModels(); };

function updateThinking() {
  const options = availableModels.find(model => model.id === el<HTMLSelectElement>('model').value)?.reasoningOptions ?? [];
  el('thinking-control').hidden = !options.length;
  const select = el<HTMLSelectElement>('thinking');
  select.replaceChildren(new Option('Model default', 'default'));
  for (const option of options) select.add(new Option(option === 'off' ? 'Off · write directly' : option === 'on' ? 'On · think before writing' : option[0].toUpperCase() + option.slice(1), option));
  select.value = options.includes('off') ? 'off' : 'default';
}
el('model').onchange = () => {
  updateThinking();
  const identity = connection.identity();
  modelPreferences.setProvider(identity.provider);
  modelPreferences.setModel(identity.provider, identity.profile, el<HTMLSelectElement>('model').value);
  el('connection-status').textContent = el<HTMLSelectElement>('model').value ? 'Ready to write · model choice remembered on this browser.' : 'Choose a model.';
};

function stopWriting(message = 'Stopped. Partial prose is yours to keep.', clearAnchor = true) {
  const run = current;
  if (run?.target && message === 'Stopped. Partial prose is yours to keep.') message = 'Revision stopped. The paragraph is unchanged.';
  current = null;
  handoff.stop(); updateHandoffControls();
  run?.controller.abort();
  // During a human transaction, the editor clears its own anchor before applying that edit.
  if (run && manuscript.active?.id === run.id && clearAnchor) manuscript.finish(run.id);
  el('activity').textContent = message;
  el('stop').hidden = true; el('continue').removeAttribute('disabled');
}
el('stop').onclick = () => stopWriting();
el('continue').onclick = () => { void continueWriting(); };
async function continueWriting(trigger: 'manual' | 'automatic' = 'manual') {
  if (current) return;
  if (trigger === 'automatic' && !handoff.canStartAutomatically) return;
  const text = manuscript.text.trim();
  if (!text) { el('activity').textContent = 'Write an opening first. No setup needed.'; view.focus(); return; }
  const model = el<HTMLSelectElement>('model').value;
  if (catalogLoading && !model) { el('activity').textContent = 'Loading your model connection. Continue when it is ready.'; return; }
  try { connection.requireReady(); } catch (error) { el('activity').textContent = (error as Error).message; return; }
  if (!model) { openSettings('connection'); el('activity').textContent = 'Choose your writing partner in Settings → AI connection.'; el('connect').focus(); return; }
  if (text.length > 16_000) { el('activity').textContent = 'This first prototype sends short scenes only (16,000 characters). Long-story context is a later milestone.'; return; }
  const run = { id: `turn-${++generationNumber}`, controller: new AbortController(), phase: 'Connecting to model' };
  const writingSnapshot = writingControls.snapshot();
  resetThinking();
  current = run;
  handoff.start();
  manuscript.begin(run.id);
  showActivity(); el('stop').hidden = false; el('continue').setAttribute('disabled', '');
  // Server owns the normal deadlines; this slightly longer watchdog catches a lost bridge.
  const watchdog = streamWatchdog(reason => {
    if (current === run) stopWriting(reason === 'idle' ? 'No model activity arrived for two minutes. Partial prose is retained.' : 'The ten-minute generation limit was reached. Partial prose is retained.');
  }, 125_000, 605_000);
  let completed = false;
  let hasProse = false;
  try {
    const response = await fetch('/api/continue', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SRP-Request': 'studio', ...connection.headers() }, signal: run.controller.signal,
      body: JSON.stringify({ manuscript: text, model, notes: el<HTMLTextAreaElement>('story-notes').value, length: el<HTMLSelectElement>('length').value, reasoning: el<HTMLSelectElement>('thinking').value,
        writing: writingSnapshot.writing, direction: writingSnapshot.direction,
        collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value, humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value },
      }),
    });
    if (!response.ok) { const data = await response.json(); throw new Error(data.error); }
    if (!response.body) throw new Error('No stream arrived.');
    for await (const raw of readSSE(response.body, run.controller.signal)) {
      if (current !== run) break;
      const event = JSON.parse(raw);
      watchdog.touch();
      if (event.type === 'status') {
        const phases: Record<string, string> = { loading: 'Loading model', processing: 'Reading your scene', thinking: 'AI thinking · story text hasn’t started yet', writing: 'AI writing' };
        run.phase = phases[event.phase] ?? 'Waiting for model'; showActivity();
      }
      if (event.type === 'thinking') addThinking(event);
      if (event.type === 'text') {
        hasProse ||= !!event.text.trim();
        run.phase = 'AI writing'; manuscript.append(run.id, event.text); showActivity();
      }
      if (event.type === 'error') throw new Error(event.message);
      if (event.type === 'interrupted') throw new Error('The provider stopped before completion. Partial prose is retained.');
      if (event.type === 'complete') {
        if (!hasProse) throw new Error('The model finished without story text. Try another thinking setting or model.');
        completed = true;
        if (event.reason === 'stop') writingControls.completed(writingSnapshot);
        const changed = manuscript.active?.sourceChanged;
        el('activity').textContent = event.reason === 'length' ? 'Output limit reached. Partial prose is retained.' : changed ? 'Your turn · that contribution used an earlier revision' : 'Your turn.';
      }
    }
    if (current === run && !completed) throw new Error('Connection ended early. Partial prose is retained.');
  } catch (error) {
    if (current === run && !run.controller.signal.aborted) {
      handoff.pause(); updateHandoffControls();
      el('activity').textContent = error instanceof Error ? error.message : 'Generation failed. Partial prose is retained.';
    }
  } finally {
    watchdog.dispose();
    if (current === run) { current = null; handoff.complete(); manuscript.finish(run.id); el('stop').hidden = true; el('continue').removeAttribute('disabled'); markChanged(); }
  }
}
async function reviseParagraph(target: PassageSnapshot, action: PassageEdit['action'], instruction: string) {
  if (current) return;
  if (!manuscript.unchanged(target)) { el('activity').textContent = 'That paragraph changed. Reopen its actions.'; return; }
  const model = el<HTMLSelectElement>('model').value;
  try { connection.requireReady(); } catch (error) { el('activity').textContent = (error as Error).message; return; }
  if (!model) { openSettings('connection'); el('activity').textContent = 'Choose a model before revising.'; return; }
  if (manuscript.text.length > 16000) { el('activity').textContent = 'This prototype supports revisions within scenes up to 16,000 characters.'; return; }
  const source = manuscript; const found = source.passage(target.id)!;
  const edit: PassageEdit = { action, instruction, text: target.node.textBetween(0, target.node.content.size, '', '\n'),
    before: source.state.doc.textBetween(0, found.pos, '\n\n', '\n'),
    after: source.state.doc.textBetween(found.pos + found.node.nodeSize, source.state.doc.content.size, '\n\n', '\n'),
  };
  const run = { id: `revision-${++generationNumber}`, controller: new AbortController(), phase: `${editActions[action].label} · preparing revision`, target };
  const settings = writingControls.snapshot();
  current = run; resetThinking(); handoff.start(); handoff.pause(); updateHandoffControls();
  el('stop').hidden = false; el('continue').setAttribute('disabled', ''); showActivity();
  const watchdog = streamWatchdog(() => { if (current === run) stopWriting('Revision timed out. The paragraph is unchanged.'); }, 125000, 605000);
  let result = ''; let complete = false;
  try {
    const response = await fetch('/api/continue', { method: 'POST', signal: run.controller.signal,
      headers: { 'Content-Type': 'application/json', 'X-SRP-Request': 'studio', ...connection.headers() },
      body: JSON.stringify({ model, manuscript: source.text, edit, notes: el<HTMLTextAreaElement>('story-notes').value,
        length: el<HTMLSelectElement>('length').value, reasoning: el<HTMLSelectElement>('thinking').value, writing: settings.writing,
        collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value, humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value } }),
    });
    if (!response.ok) throw new Error((await response.json()).error);
    if (!response.body) throw new Error('No revision stream arrived.');
    for await (const raw of readSSE(response.body, run.controller.signal)) {
      if (current !== run) return;
      watchdog.touch(); const event = JSON.parse(raw);
      if (event.type === 'thinking') addThinking(event);
      if (event.type === 'status') { run.phase = `${editActions[action].label} · ${event.phase}`; showActivity(); }
      if (event.type === 'text') {
        result += event.text;
        if (result.length > 16000) throw new Error('The revision exceeded the paragraph size limit.');
        run.phase = `${editActions[action].label} · writing revision`; showActivity();
      }
      if (event.type === 'error') throw new Error(event.message);
      if (event.type === 'interrupted') throw new Error('The provider interrupted the revision.');
      if (event.type === 'complete') {
        if (event.reason !== 'stop') throw new Error('The revision reached an output limit.');
        if (!result.trim()) throw new Error('The model returned no revised prose.');
        complete = true;
      }
    }
    if (current !== run) return;
    if (!complete) throw new Error('The revision stream ended early.');
    if (manuscript !== source || !source.unchanged(target)) throw new Error('The target paragraph changed.');
    // Release the request before applying its edit, so the change detector cannot cancel its own commit.
    current = null;
    const changed = source.revise(target, result, editActions[action].label);
    el('activity').textContent = changed ? 'Paragraph revised · use its margin button to restore an earlier version.' : 'No wording changes returned. The paragraph is unchanged.';
  } catch (error) {
    if (current === run && !run.controller.signal.aborted) el('activity').textContent = `${error instanceof Error ? error.message : 'Revision failed.'} The paragraph is unchanged.`;
  } finally {
    watchdog.dispose();
    if (current === run) current = null;
    if (!current) { handoff.complete(); updateHandoffControls(); el('stop').hidden = true; el('continue').removeAttribute('disabled'); }
  }
}
const search = setupSearch(() => manuscript, () => view.focus());
const references = setupReferences({ document: () => manuscript, changed: () => { markChanged(); updateOutline(); }, focus: () => view.focus() });
el('find-open').onclick = () => search.open();
el('references-open').onclick = () => references.open();
el('annotate').onclick = () => references.open('annotation');
el('add-bookmark').onclick = () => references.open('bookmark');
el('block-style').onchange = () => {
  const value = el<HTMLSelectElement>('block-style').value;
  const node = manuscript.state.selection.$from.parent;
  setBlockType(value === 'paragraph' ? schema.nodes.paragraph : schema.nodes.heading, { ...node.attrs, level: value === 'chapter' ? 1 : 2 })(manuscript.state, manuscript.dispatch);
  view.focus();
};
function insertSection(chapter: boolean) {
  const name = el<HTMLInputElement>('section-name').value.trim();
  const selection = manuscript.state.selection;
  const pos = selection.$from.depth ? selection.$from.after(1) : selection.from;
  const section = chapter ? schema.nodes.heading.create({ ...newPassage(), level: 1 }, schema.text(name || 'Untitled chapter')) : schema.nodes.horizontal_rule.create({ passageId: crypto.randomUUID(), name });
  const blank = schema.nodes.paragraph.create(newPassage());
  const tr = manuscript.state.tr.insert(pos, [section, blank]);
  tr.setSelection(TextSelection.create(tr.doc, pos + section.nodeSize + 1)).scrollIntoView(); manuscript.dispatch(tr);
  el<HTMLInputElement>('section-name').value = ''; view.focus();
}
el('add-scene').onclick = () => insertSection(false); el('add-chapter').onclick = () => insertSection(true);
function jumpTo(pos: number) { manuscript.dispatch(manuscript.state.tr.setSelection(TextSelection.near(manuscript.state.doc.resolve(Math.min(pos + 1, manuscript.state.doc.content.size)))).scrollIntoView()); view.focus(); }
function updateOutline() {
  const outline = el('outline'); outline.replaceChildren();
  const sections: { pos: number; name: string; chapter: boolean }[] = [{ pos: 0, name: 'Opening scene', chapter: false }];
  manuscript.state.doc.forEach((node, pos) => {
    if (node.type === schema.nodes.horizontal_rule) sections.push({ pos, name: node.attrs.name || 'Scene break', chapter: false });
    if (node.type === schema.nodes.heading && node.attrs.level === 1) sections.push({ pos, name: node.textContent || 'Untitled chapter', chapter: true });
  });
  for (const section of sections) {
    const button = document.createElement('button'); button.className = `scene-link${section.chapter ? ' chapter-link' : ''}`; button.textContent = section.name; button.onclick = () => jumpTo(section.pos); outline.append(button);
  }
  const selection = manuscript.state.selection;
  const index = sections.findLastIndex(s => s.pos <= selection.from); const active = sections[Math.max(0, index)];
  const end = sections[index + 1]?.pos ?? manuscript.state.doc.content.size;
  el('current-section').textContent = active.name;
  el('scene-count').textContent = `${words(manuscript.state.doc.textBetween(active.pos, end, ' ', '\n'))} scene words`;
  el('bookmark-list').replaceChildren();
  for (const bookmark of references.bookmarks()) {
    const button = document.createElement('button'); button.className = 'bookmark-link'; button.textContent = `◇ ${bookmark.name}`;
    button.disabled = !manuscript.passage(bookmark.passageId); button.onclick = () => references.jump(bookmark.passageId); el('bookmark-list').append(button);
  }
}
function centerCaret() {
  if (!manuscript.state.selection.empty || !el<HTMLInputElement>('typewriter').checked) return;
  const scroller = el('editor'); const caret = view.coordsAtPos(manuscript.state.selection.from); const area = scroller.getBoundingClientRect();
  scroller.scrollTop += caret.top - (area.top + area.height * .45);
}
function applyAppearance(a: StorySnapshot['appearance']) {
  document.body.dataset.theme = a.theme;
  document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.theme === a.theme)));
  for (const [id, value, property, unit] of [
    ['text-size', a.size, '--prose-size', 'px'], ['leading', a.leading, '--leading', ''], ['page-margin', a.margin, '--page-margin', 'px'], ['paragraph-spacing', a.paragraph, '--paragraph-spacing', 'em'],
  ] as const) {
    el<HTMLInputElement>(id).value = String(value); el<HTMLOutputElement>(`${id}-value`).value = `${value}${unit ? ` ${unit}` : ''}`; document.body.style.setProperty(property, `${value}${unit}`);
  }
  el<HTMLSelectElement>('prose-font').value = a.font; document.body.style.setProperty('--prose-font', a.font === 'georgia' ? 'Georgia, serif' : '"Libre Baskerville", Baskerville, Georgia, serif');
  el<HTMLInputElement>('typewriter').checked = a.typewriter;
  document.body.classList.toggle('typewriter-mode', a.typewriter);
}
function snapshotStory(): StorySnapshot {
  const settings = writingControls.snapshot();
  return { format: 1, title: el<HTMLInputElement>('title').value, editor: manuscript.serialize(), notes: el<HTMLTextAreaElement>('story-notes').value,
    collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value as 'roleplay' | 'co-writing', humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value },
    writing: settings.writing, length: el<HTMLSelectElement>('length').value as StorySnapshot['length'], direction: settings.direction,
    mode: handoff.mode, paused: handoff.paused, references: references.snapshot(), appearance: {
      theme: document.body.dataset.theme === 'paper' ? 'paper' : 'midnight', size: Number(el<HTMLInputElement>('text-size').value), leading: Number(el<HTMLInputElement>('leading').value), margin: Number(el<HTMLInputElement>('page-margin').value),
      paragraph: Number(el<HTMLInputElement>('paragraph-spacing').value), font: el<HTMLSelectElement>('prose-font').value as 'literary' | 'georgia', typewriter: el<HTMLInputElement>('typewriter').checked,
    } };
}
function openSavedStory(story: SavedStory) {
  const s = validateStory(story.snapshot);
  loadingStory = true;
  paragraphTools.close(); resetThinking();
  if (el<HTMLDialogElement>('references').open) el<HTMLDialogElement>('references').close();
  manuscript = StudioDocument.load(s.editor, [shortcuts, searchPlugin]); bindDocument(); view.updateState(manuscript.state);
  el<HTMLInputElement>('title').value = s.title; el('story-name').textContent = s.title || 'Untitled story'; el<HTMLTextAreaElement>('story-notes').value = s.notes;
  el<HTMLSelectElement>('collaboration-mode').value = s.collaboration.mode; el<HTMLInputElement>('human-characters').value = s.collaboration.humanCharacters; el<HTMLInputElement>('ai-characters').value = s.collaboration.aiCharacters; updateCollaboration();
  writingControls.load(s.length, s.writing, s.direction); references.load(s.references); applyAppearance(s.appearance);
  handoff.newStory(); handoff.mode = s.mode; handoff.paused = s.paused; updateHandoffControls();
  saving!.adopt(story); dirty = false; search.close(); loadingStory = false;
  el('word-count').textContent = `${words(manuscript.text).toLocaleString()} words`; el('selection-count').textContent = ''; el('activity').textContent = 'Story reopened. Ready when you are.';
  updateOutline(); el('editor').scrollTop = 0; view.focus();
}
saving = new Autosave(snapshotStory, (message, failed) => {
  el('save-status').textContent = message; el('save-status').classList.toggle('save-failed', failed); el('save-retry').hidden = !failed;
  if (saving && !saving.dirty) dirty = false;
}, storyRequest, id => { try { localStorage.setItem('srp.last-story.v1', id); } catch { /* Stories remain available in the library. */ } });
const library = setupLibrary({ current: () => ({ id: saving!.id, revision: saving!.revision }), snapshot: snapshotStory,
  flush: () => saving!.flush(), open: openSavedStory, beforeSwitch: () => { if (current) stopWriting('Saving this story before switching.'); }, copy: () => saving!.copy(),
  deleted: id => { if (saving!.id === id) { resetStory(); try { localStorage.removeItem('srp.last-story.v1'); } catch { /* Optional preference. */ } el('activity').textContent = 'Story deleted. Start writing whenever you’re ready.'; } } });
el('open-library').onclick = () => library.open();
el('save-retry').onclick = () => void saving!.retry().catch(() => {});
for (const id of ['prose-font', 'paragraph-spacing', 'typewriter']) el(id).addEventListener('input', () => { applyAppearance(snapshotStory().appearance); markChanged(); });
for (const id of ['length', 'writing-initiative', 'writing-pacing', 'writing-creativity', 'writing-romance', 'writing-violence', 'writing-reset']) el(id).addEventListener(id === 'writing-reset' ? 'click' : 'change', markChanged);
document.addEventListener('visibilitychange', () => { if (document.hidden) void saving!.flush().catch(() => {}); });
async function reopenLastStory() {
  loadingStory = true; el('app').inert = true;
  try {
    let id = ''; try { id = localStorage.getItem('srp.last-story.v1') ?? ''; } catch { /* Optional preference. */ }
    if (/^[a-f0-9-]{36}$/.test(id)) openSavedStory(await storyRequest(`/${id}`));
    else saving!.blank();
  } catch (error) {
    el('save-status').textContent = 'Could not reopen the last story. Open Stories to retry; a new draft will save separately.';
    el('activity').textContent = error instanceof Error ? error.message : 'Local storage is unavailable.';
  } finally { loadingStory = false; el('app').inert = false; updateOutline(); view.focus(); }
}
void reopenLastStory();
if (window.desktop) {
  window.desktop.onEdit(action => {
    if (!view.hasFocus()) return false;
    (action === 'undo' ? undo : redo)(manuscript.state, manuscript.dispatch);
    return true;
  });
  document.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[target="_blank"]');
    if (!link) return; event.preventDefault();
    void window.desktop!.openExternal(link.href).catch(() => { el('activity').textContent = 'That link could not be opened in your browser.'; });
  });
  window.desktop.onClose(async () => {
    if (loadingStory) return { ok: false, error: 'The story is still opening. Try closing again in a moment.' };
    if (references.hasUnsaved()) return { ok: false, error: 'Save or discard your reference edits before closing.' };
    el('app').inert = true;
    try { if (current) stopWriting('Saving before closing…'); await saving!.flush(); return { ok: true }; }
    catch { return { ok: false, error: 'Saving failed. Your writing is still here. Retry saving or export your open draft from Stories.' }; }
    finally { el('app').inert = false; }
  });
}
