import { betaVersion } from './version.ts';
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
import { setupLibrary, libraryMarkup, downloadStory } from './library.ts';
import { validateStory } from './story.ts';
import type { SavedStory, StorySnapshot } from './story.ts';
import { searchPlugin, setupSearch, findMarkup } from './editor/search.ts';
import { setupReferences, referencesMarkup } from './references.ts';
import { newPassage } from './editor/passages.ts';
import { setupManuscriptExport } from './export-controls.ts';
import { setupHelp } from './help.ts';
import { rendererDiagnostics } from './diagnostics.ts';
import type { PassageEdit } from './providers/editing.ts';
import type { TextAnchor } from './editor/ranges.ts';
import { selectionToolsMarkup, setupSelectionTools } from './selection-tools.ts';
import { xrayPlugin } from './editor/xray.ts';
import { xrayMarkup, setupXray } from './xray-controls.ts';
import { applicableInstructions } from './passage-instructions.ts';
import { pinNoteMarkup, recentNotesMarkup, setupPinnedNotes } from './pinned-notes.ts';
import { discoveryMarkup, setupDiscovery } from './discovery-controls.ts';
import { discoveryStale, visibleReference } from './discovery.ts';
import { assembleContext } from './retrieval.ts';
import type { ContextReport } from './retrieval.ts';
import { ReplayGuard } from './replay-guard.ts';
import { fitMeasuredContext } from './context-budget.ts';
import { instructions } from './providers/types.ts';
import { memoryMarkup, setupMemory } from './continuity-controls.ts';
import { memoryStale } from './continuity.ts';
import { contextMarkup, setupContextControls } from './context-controls.ts';
import type { GenerationRecord } from './story.ts';
import '@fontsource/libre-baskerville/latin-400.css';
import '@fontsource/libre-baskerville/latin-400-italic.css';
import '@fontsource/libre-baskerville/latin-700.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-600.css';
import './style.css';
import './studio-beta.css';
import sharedNib from './proposal/shared-nib.svg?raw';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="brand-mark" aria-hidden="true">${sharedNib}</span><span>VoltaScribe</span></div>
    <button id="open-library">Stories</button><span class="breadcrumb"><span>/</span> <span id="story-name">Untitled story</span></span>
    <span class="beta-badge">${betaVersion}</span><div class="themes" aria-label="Appearance"><button data-theme="midnight" aria-pressed="true">Midnight</button><button data-theme="paper" aria-pressed="false">Paper</button></div>
    <button id="settings-open" aria-haspopup="dialog">Settings</button>
  </header>
  <div class="toolbar">
    <div><button id="nav-toggle" aria-expanded="false" aria-controls="navigator">☰ <span>Manuscript</span></button><button id="new-story">＋ New Story</button></div>
    <div><button id="format-toggle" aria-expanded="false" aria-controls="formatting">Aa <span>Formatting</span></button><button id="focus" aria-pressed="false">Focus</button><button id="notes-toggle" aria-expanded="false" aria-controls="notes">Story Notes</button><button id="reference-workspace-open">Story Reference</button></div>
  </div>
  <div class="workspace">
    <aside id="navigator" hidden>
      <div class="panel-heading">Manuscript <button id="nav-close" aria-label="Close manuscript navigator">×</button></div>
      <span class="eyebrow">In this story</span><div id="outline"></div><div id="bookmark-list"></div>
      <details class="organize"><summary>Organize manuscript</summary><label for="section-name">Section name <span class="small">optional</span></label><input id="section-name" maxlength="120"><button id="add-scene">Insert scene break</button><button id="add-chapter">Insert chapter</button><button id="add-bookmark">Bookmark passage</button></details>
      <div class="panel-foot"><button id="export">Export Manuscript…</button></div>
    </aside>
    <main>
      <div class="focus-bar"><span>Focus</span><div><button id="focus-format" aria-expanded="false" aria-controls="formatting">Aa Formatting</button><button id="focus-exit" title="Exit Focus (Ctrl+Shift+F)">Exit Focus <span aria-hidden="true">×</span></button></div></div>
      <section id="formatting" hidden aria-label="Writing tools">
        <div class="format-actions"><button data-mark="strong" aria-label="Bold"><b>B</b></button><button data-mark="em" aria-label="Italic"><i>I</i></button><button data-mark="underline" aria-label="Underline"><u>U</u></button><button data-mark="strike" aria-label="Strikethrough"><s>S</s></button><button id="undo">Undo</button><button id="redo">Redo</button><select id="block-style" aria-label="Paragraph style"><option value="paragraph">Paragraph</option><option value="heading">Scene Heading</option><option value="chapter">Chapter Heading</option></select><button id="find-open">Find & Replace</button><button id="annotate">Annotate passage</button></div>
      </section>
      ${findMarkup}
      <article class="manuscript">
        <div id="editor"><div class="manuscript-heading">
        <div class="scene-heading"><label for="title" class="eyebrow">Story Title</label><span id="scene-count">0 scene words</span></div>
        <input id="title" aria-label="Story title" placeholder="Untitled story" maxlength="120">
        <div class="section-location">Current Section · <span id="current-section">Opening Scene</span></div>
        </div><div id="prose"></div></div>
        <details id="thinking-details" hidden><summary>Show thinking details</summary><div id="thinking-scroll" role="region" aria-label="Thinking output" tabindex="0"><span id="thinking-kind" class="small"></span><pre id="thinking-text"></pre></div></details>
        <div class="writing-controls"><span id="activity" role="status">A place to begin.</span><div><button id="stop" hidden>Stop writing</button><button id="continue" class="primary">Continue <span aria-hidden="true">↗</span></button></div></div>
        <div class="handoff-controls"><div class="mode-switch" role="group" aria-label="Continuation behavior"><button id="automatic-mode" aria-pressed="true">Automatic</button><button id="manual-mode" aria-pressed="false">Manual</button></div><button id="pause-auto">Pause auto</button><button id="selected-paragraph" aria-haspopup="dialog">Paragraph Actions</button><button id="ai-controls" aria-haspopup="dialog">AI Writing</button></div>
        <p class="handoff-hint" id="handoff-hint">Enter on an empty final paragraph hands off to the AI. Continue / Ctrl+Enter works anytime.</p>
      </article>
    </main>
    <aside id="notes" hidden>
      <div class="panel-heading">Story Notes <button id="notes-close" aria-label="Close story notes">×</button></div>
      <label class="eyebrow" for="story-notes">Keep in mind</label>
      <textarea id="story-notes" rows="10" maxlength="4000" aria-describedby="story-background-hint" placeholder="Background, established facts and future possibilities. All optional."></textarea>
      <p id="story-background-hint" class="small">Background, not a cue to make everything happen now. Direct the next reply in <button id="writing-settings" class="inline-link" aria-haspopup="dialog">AI Writing</button>.</p>
      <button id="references-open">Characters, places & notes ↗</button>
      <button id="discovery-summary" class="discovery-summary" aria-haspopup="dialog">Story Discovery ↗</button>
      ${recentNotesMarkup}
      <div class="story-summary"><span id="collaboration-summary" class="eyebrow">Roleplay</span><p id="ownership-summary" class="small"></p><button id="story-settings" aria-haspopup="dialog">Edit story settings ↗</button></div>
    </aside>
  </div>
  <dialog id="settings" aria-labelledby="settings-title" aria-describedby="settings-description">
    <div class="settings-heading"><div><span class="eyebrow">Your writing studio</span><h2 id="settings-title">Settings</h2></div><button id="settings-close" aria-label="Close settings">×</button></div>
    <p id="settings-description">Make the space your own. Story and AI changes apply to the next contribution.</p>
    <div class="settings-tabs" role="tablist" aria-label="Settings sections">
      <button id="tab-collaboration" role="tab" aria-selected="true" aria-controls="settings-collaboration" data-section="collaboration">Collaboration</button>
      <button id="tab-writing" role="tab" aria-selected="false" aria-controls="settings-writing" data-section="writing" tabindex="-1">AI Writing</button>
      <button id="tab-connection" role="tab" aria-selected="false" aria-controls="settings-connection" data-section="connection" tabindex="-1">AI Connection</button>
      <button id="tab-discovery" role="tab" aria-selected="false" aria-controls="settings-discovery" data-section="discovery" tabindex="-1">Story Discovery</button>
      <button id="tab-appearance" role="tab" aria-selected="false" aria-controls="settings-appearance" data-section="appearance" tabindex="-1">Appearance</button>
    </div>
    <div class="settings-content">
      ${writingMarkup}
      ${discoveryMarkup}
      <section id="settings-collaboration" class="collaboration" role="tabpanel" aria-labelledby="tab-collaboration">
        <label class="eyebrow" for="collaboration-mode">Write together</label>
        <select id="collaboration-mode" aria-describedby="collaboration-hint"><option value="roleplay">Roleplay</option><option value="co-writing">Co-Writing</option></select>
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
        <label class="eyebrow" for="provider">Writing partner</label><select id="provider"><option value="lm-studio">LM Studio</option><option value="ollama">Ollama</option><option value="chatgpt">ChatGPT</option><option value="api">API connection</option></select><p id="provider-name">LM Studio · local inference</p>
        <div id="ollama-help" class="account-card" hidden><p class="small">Start Ollama and install a local text model, then find available models. No API key is needed. Cloud models are excluded.</p><details><summary>Context & Memory</summary><p class="small">VoltaScribe uses the loaded context size or the model’s configured size when available; otherwise requests start at 8,192 tokens. Writing Context controls the size requested from Ollama. Larger values use more memory. If a 4k model cannot fit the writing instructions, increase its capacity here.</p><button id="ollama-context">Writing Context ↗</button></details></div>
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
        <label for="reading-width">Reading width</label><select id="reading-width"><option value="comfortable">Comfortable</option><option value="wide">Wide</option><option value="full">Full Width</option></select>
        <label class="check-label"><input id="authorship" type="checkbox" checked> Show authorship markers · gold: you, blue: AI</label>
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
    <div class="settings-footer"><span id="settings-footnote" class="small">Changes apply to the next contribution</span><button id="settings-done" class="primary">Done</button></div>
  </dialog>
  <footer><span id="word-count">0 words</span><span id="selection-count"></span><span id="save-status" role="status">Opening local stories…</span><button id="save-retry" hidden>Retry save</button></footer>${paragraphToolsMarkup}${libraryMarkup}${referencesMarkup}${selectionToolsMarkup}${xrayMarkup}${pinNoteMarkup}
  <dialog id="generation-history" class="studio-dialog"><header><h2>AI Activity</h2><button id="generation-history-close" aria-label="Close history">×</button></header><div class="dialog-body"><p class="small">Local request records. Source revision is the editor revision at request time. Retained output includes interrupted attempts; it is not necessarily the current manuscript.</p><div id="generation-history-list"></div></div></dialog>${memoryMarkup}${contextMarkup}`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const writingControls = setupWritingControls();
let current: { id: string; controller: AbortController; phase: string; target?: PassageSnapshot; rangeId?: string; record?: GenerationRecord; context?: ContextReport } | null = null;
let memory: ReturnType<typeof setupMemory>;
let contextControls: ReturnType<typeof setupContextControls>;
let generations: GenerationRecord[] = [];
let availableModels: Model[] = [];
let dirty = false;
let saving: Autosave | undefined;
let loadingStory = false;
let discovery: ReturnType<typeof setupDiscovery> | undefined;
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
  'Shift-Mod-e': () => { openSelectedTools(); return true; },
  'Shift-Mod-x': () => { setFocus(false); selectionTools.close(); xray.open(); return true; },
  'Shift-Enter': insertLineBreak,
  'Mod-Enter': () => { void continueWriting(); return true; },
});
let manuscript = new StudioDocument([''], [shortcuts, searchPlugin, xrayPlugin]);
const view = new EditorView(el('prose'), {
  state: manuscript.state,
  dispatchTransaction: tr => manuscript.dispatch(tr),
  handleClick: (_view, _pos, event) => xray.click(event.target),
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
    if (current?.record && changed && !['generation', 'metadata'].includes(tr.getMeta('origin'))) current.record.sourceChanged = true;
    if (current?.target && !manuscript.unchanged(current.target)) stopWriting('Revision stopped because that paragraph changed. Your edit is retained.');
    if (current?.rangeId && !manuscript.range(current.rangeId)) stopWriting('Revision stopped because the selected text changed. Your edit is retained.');
    if (changed) { markChanged(); discovery?.edited(); }
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      el('word-count').textContent = `${words(manuscript.text).toLocaleString()} words`;
      const selection = manuscript.state.selection;
      const selected = manuscript.state.doc.textBetween(selection.from, selection.to, ' ');
      el('selection-count').textContent = selected.trim() ? `${words(selected)} selected` : '';
      updateOutline(); search.refresh(); selectionTools.refresh(); xray.refresh();
      el('selection-open').textContent = selected.trim() ? 'Revise Selection ↗' : 'Revise Selection';
      updateSelectionQuick();
    }, 80);
    if (current) showActivity();
    if (tr.selectionSet && tr.getMeta('origin') !== 'generation' && el<HTMLInputElement>('typewriter').checked && document.activeElement === view.dom) requestAnimationFrame(centerCaret);
  };
}
bindDocument();
const selectionButton = document.createElement('button'); selectionButton.id = 'selection-open'; selectionButton.textContent = 'Revise Selection'; selectionButton.title = 'Revise Selection actions · Ctrl+Shift+E'; selectionButton.onmousedown = e => e.preventDefault(); el('selected-paragraph').before(selectionButton);
const selectionTools = setupSelectionTools({ document: () => manuscript, busy: () => !!current, run: reviseParagraph, changed: markChanged, focus: () => view.focus(), pinNote: openPinNote });
function openPinNote(range?: TextAnchor) {
  if (!pinnedNotes.open(range)) { el('activity').textContent = 'Highlight words or sentences to pin a note to them.'; return; }
  setFocus(false); selectionTools.close(); el('xray-tools').hidden = true; selectionQuick.hidden = true;
}
function openSelectedTools() { setFocus(false); el('xray-tools').hidden = true; selectionTools.open(); }
selectionButton.onclick = openSelectedTools;
const selectionQuick = document.createElement('div'); selectionQuick.className = 'selection-quick'; selectionQuick.hidden = true; selectionQuick.setAttribute('aria-label', 'Selection actions');
for (const [label, action] of [['Revise Selection', openSelectedTools], ['Pin Note', () => openPinNote()], ['Link Reference', () => { setFocus(false); selectionTools.close(); xray.open(); }], ['Writing Directions', () => references.open('instruction')]] as const) {
  const button = document.createElement('button'); button.textContent = label; button.onmousedown = e => e.preventDefault(); button.onclick = () => { action(); selectionQuick.hidden = true; }; selectionQuick.append(button);
}
el('editor').after(selectionQuick);
function updateSelectionQuick() {
  const selected = manuscript.state.selection;
  selectionQuick.hidden = selected.empty || !view.hasFocus() || !manuscript.state.doc.textBetween(selected.from, selected.to).trim() || !el('selection-tools').hidden || !el('xray-tools').hidden || !!document.querySelector('dialog[open]');
  if (selectionQuick.hidden) return;

}
el('editor').addEventListener('scroll', () => { selectionQuick.hidden = true; });
document.addEventListener('pointerdown', event => { if (!(event.target instanceof Node) || !selectionQuick.contains(event.target)) selectionQuick.hidden = true; });
const paragraphTools = setupParagraphTools({ document: () => manuscript, busy: () => !!current,
  inspectGeneration: id => showGenerationHistory(id),
  writingDirections: id => references.open('instruction', id),
  inspectSelections: () => { openSelectedTools(); el<HTMLDetailsElement>('selection-history').parentElement!.setAttribute('open', ''); },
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
  // Completion can trigger document/preferences callbacks before finally releases
  // the request. Those callbacks must not repaint a terminal state as "writing".
  if (current && (!current.record || current.record.status === 'running')) el('activity').textContent = current.phase + (manuscript.active?.sourceChanged ? ' · using prose from before your latest edit' : '…') + (current.context ? ' · context recorded in AI Activity' : '');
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
  if (document.body.classList.contains('focus-mode') === on) return;
  preserveReadingPosition(() => {
    document.body.classList.toggle('focus-mode', on);
    el('focus').setAttribute('aria-pressed', String(on));
    el('focus').textContent = on ? 'Exit Focus' : 'Focus';
    view.focus();
  });
}
function preserveReadingPosition(change: () => void) {
  // Keep the same prose at the top of the viewport even when hiding panels
  // changes line wrapping. Neither the document nor its selection is replaced.
  const editor = el('editor'), rect = editor.getBoundingClientRect(), top = editor.scrollTop;
  const textRect = view.dom.getBoundingClientRect();
  const point = document.caretRangeFromPoint(Math.max(rect.left + 35, textRect.left + 5), rect.top + 16);
  const anchor = point && view.dom.contains(point.startContainer) ? point : null;
  const offset = anchor ? anchor.getBoundingClientRect().top - rect.top : 0;
  change();
  editor.scrollTop = top;
  if (top > 0 && anchor) editor.scrollTop += anchor.getBoundingClientRect().top - editor.getBoundingClientRect().top - offset;
}
el('focus-exit').onclick = () => setFocus(false);
for (const [button, id] of [['nav-toggle', 'navigator'], ['notes-toggle', 'notes']] as const) el(button).onclick = () => panel(id, !!el(id).hidden);
el('nav-close').onclick = () => panel('navigator', false);
el('notes-close').onclick = () => panel('notes', false);
el('focus').onclick = () => setFocus(!document.body.classList.contains('focus-mode'));
el('format-toggle').onclick = el('focus-format').onclick = () => preserveReadingPosition(() => {
  el('formatting').hidden = !el('formatting').hidden;
  for (const id of ['format-toggle','focus-format']) el(id).setAttribute('aria-expanded', String(!el('formatting').hidden));
});
type SettingsSection = 'collaboration' | 'writing' | 'connection' | 'appearance' | 'discovery';
const settingsDialog = el<HTMLDialogElement>('settings');
el('tab-writing').after(el('tab-discovery'));
for(const [id,label] of [['tab-collaboration','This Story'],['tab-connection','Connections & Appearance']]){const group=document.createElement('span');group.className='settings-group-label';group.textContent=label;el(id).before(group);}
const settingsTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-section]'));
let settingsReturnFocus: HTMLElement | null = null;
function selectSettings(section: SettingsSection) {
  el('settings-description').textContent = section === 'discovery' ? 'Build a source-linked story index with a model you choose.' : 'Make the space your own. Story and AI changes apply to the next contribution.';
  el('settings-footnote').textContent = section === 'discovery' ? 'Saved discoveries stay with your story' : 'Changes apply to the next contribution';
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
el('ollama-context').onclick = () => { openSettings('discovery'); const details = document.querySelector<HTMLDetailsElement>('#context-settings details'); if (details) { details.open = true; details.scrollIntoView({block:'nearest'}); } el('context-capacity').focus(); };
el('story-settings').onclick = () => openSettings();
el('writing-settings').onclick = () => openSettings('writing');
el('discovery-summary').onclick = () => {
  const next = references.snapshot().find(r => r.discovery && visibleReference(r) && (r.discovery.status === 'suggested' || discoveryStale(r, manuscript)));
  if (el('discovery-summary').dataset.destination === 'review') {if(next)void references.openRecord(next.id);else void memory.open();} else openSettings('discovery');
};
el('settings-close').onclick = el('settings-done').onclick = () => settingsDialog.close();
settingsDialog.onclose = () => {
  document.body.classList.remove('settings-open');
  settingsReturnFocus?.focus({ preventScroll: true });
};
for (const [index, tab] of settingsTabs.entries()) {
  tab.onclick = () => selectSettings(tab.dataset.section as SettingsSection);
  tab.onkeydown = e => {
    const next = (e.key === 'ArrowRight'||e.key === 'ArrowDown') ? (index + 1) % settingsTabs.length : (e.key === 'ArrowLeft'||e.key === 'ArrowUp') ? (index + settingsTabs.length - 1) % settingsTabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? settingsTabs.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); selectSettings(settingsTabs[next].dataset.section as SettingsSection); settingsTabs[next].focus();
  };
}
const studioWindowTitle = `VoltaScribe ${betaVersion}`;
function updateStoryTitle() {
  const title=el<HTMLInputElement>('title').value.trim() || 'Untitled story';
  el('story-name').textContent=title;
  document.title=`${studioWindowTitle} - ${title}`;
}
el('title').oninput = () => { markChanged(); updateStoryTitle(); };
updateStoryTitle();
el('story-notes').oninput = () => { markChanged(); };
for (const id of ['writing-style', 'writing-boundaries', 'writing-direction']) {
  el(id).addEventListener('input', () => { markChanged(); });
}
function updateCollaboration() {
  const roleplay = el<HTMLSelectElement>('collaboration-mode').value === 'roleplay';
  el<HTMLFieldSetElement>('character-ownership').disabled = !roleplay;
  el('collaboration-hint').textContent = roleplay ? 'The AI writes its side and leaves your characters’ responses to you.' : 'Share the whole cast. The AI may write any character’s dialogue, actions and thoughts.';
  el('ownership-hint').textContent = roleplay ? 'Names or descriptions are enough. Leave blank to follow the scene. Both writers can introduce supporting characters.' : 'Assignments are kept for switching back to Roleplay; they do not restrict Co-Writing.';
  el('collaboration-summary').textContent = roleplay ? 'Roleplay' : 'Co-Writing';
  const human = el<HTMLInputElement>('human-characters').value.trim();
  const ai = el<HTMLInputElement>('ai-characters').value.trim();
  el('ownership-summary').textContent = roleplay ? (human || ai ? `You: ${human || 'unassigned'}\nAI: ${ai || 'unassigned'}` : 'Characters can emerge as you write.') : 'Writing the whole cast together.';
}
el('collaboration-mode').onchange = () => { markChanged(); updateCollaboration(); };
el('human-characters').oninput = el('ai-characters').oninput = () => { markChanged(); updateCollaboration(); };
updateCollaboration();
document.querySelectorAll<HTMLButtonElement>('button[data-theme]').forEach(button => button.onclick = () => {
  document.body.dataset.theme = button.dataset.theme;
  document.querySelectorAll('button[data-theme]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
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
    if(!references.preserve()||!memory.preserve())return;
    stopWriting('A place to begin.');
    try { await saving?.flush(); } catch { library.open(); return; }
    resetStory(); markChanged();
  } finally { startingStory = false; }
}
function resetStory() {
  loadingStory = true; saving?.blank();
  paragraphTools.close(); selectionTools.close(); pinnedNotes.reset(); resetThinking();
  handoff.newStory(); updateHandoffControls();
  manuscript = new StudioDocument([''], [shortcuts, searchPlugin, xrayPlugin]); bindDocument(); view.updateState(manuscript.state); generations = [];
  el<HTMLInputElement>('title').value = ''; el<HTMLTextAreaElement>('story-notes').value = '';
  el<HTMLSelectElement>('collaboration-mode').value = 'roleplay';
  el<HTMLInputElement>('human-characters').value = ''; el<HTMLInputElement>('ai-characters').value = '';
  updateCollaboration();
  writingControls.newStory();
  references.load([]); memory?.load(); pinnedNotes.refresh(); discovery?.load(); search.close(); xray.reset();
  updateStoryTitle(); el('word-count').textContent = '0 words'; el('selection-count').textContent = '';
  loadingStory = false; dirty = false; updateOutline(); view.focus(); el('editor').scrollTop=0;
}
const manuscriptExport = setupManuscriptExport(() => ({ title: el<HTMLInputElement>('title').value.trim(), doc: manuscript.state.doc.toJSON() }));
el('export').onclick = () => manuscriptExport.open();
window.desktop?.onExport(() => manuscriptExport.open());
window.addEventListener('beforeunload', e => { if (saving?.dirty || dirty) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', e => {
  // Escape belongs to the open dialog, not generation or Focus Mode behind it.
  if (document.querySelector('dialog[open]')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void saving?.retry().catch(() => {}); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); library.open(); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); setFocus(false); search.open(); return; }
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
setupHelp(() => ({
  provider: (el<HTMLSelectElement>('provider').value === 'api'
    ? el<HTMLSelectElement>('api-preset').selectedOptions[0]?.textContent
    : el<HTMLSelectElement>('provider').selectedOptions[0]?.textContent) ?? 'Not selected',
  model: (el<HTMLSelectElement>('model').value || 'Not selected').slice(0, 300),
}), () => ({
  storage: !saving ? 'initializing' : saving.error ? 'save-error' : saving.dirty ? 'unsaved-changes' : 'ready',
  connection_ready: connection.ready(), model_selected: !!el<HTMLSelectElement>('model').value,
  catalog_loading: catalogLoading, available_models: availableModels.length, writing_active: !!current,
  automatic_handoff: handoff.mode === 'automatic', handoff_paused: handoff.paused,
  automatic_discovery: el<HTMLInputElement>('discovery-auto').checked,
  document_characters: manuscript.text.length, document_blocks: manuscript.state.doc.childCount,
  theme: document.body.dataset.theme === 'paper' ? 'paper' : 'midnight', focus_mode: document.body.classList.contains('focus-mode'),
  viewport_width: innerWidth, viewport_height: innerHeight, pixel_ratio: devicePixelRatio,
}));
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
    el('provider-name').textContent = data.provider === 'ollama' ? 'Ollama · local inference' : data.provider === 'lm-studio' ? 'LM Studio · local inference' : data.provider === 'chatgpt' ? 'ChatGPT plan · remote inference' : 'API connection · selected endpoint';
    const select = el<HTMLSelectElement>('model'); select.replaceChildren(new Option('Choose a model', ''));
    availableModels = data.models;
    for (const model of availableModels) select.add(new Option(model.name, model.id));
    if (previous && availableModels.some(model => model.id === previous)) select.value = previous;
    updateThinking();
    el('connection-status').textContent = select.value ? 'Ready to write · model choice remembered on this browser.' : previous ? 'Your saved model is unavailable on this connection. Choose another model.' : data.models.length ? 'Choose a model once; this browser will remember it for this connection.' : data.provider === 'ollama' ? 'No local text models found. Install one in Ollama, then find available models again.' : 'No models are available on this connection.';
  } catch (error) { if (request === modelRequest) { if (!controller.signal.aborted) rendererDiagnostics.record('model-list-failed', 'connection'); el('connection-status').textContent = error instanceof Error ? error.message : 'Could not connect.'; } }
  finally { if (request === modelRequest) { catalogLoading = false; el('connect').removeAttribute('disabled'); } }
}
el('connect').onclick = () => { void loadModels(); };

function updateThinking() {
  contextControls?.refresh();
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
  if (run?.record && run.record.status === 'running') { run.record.status = 'interrupted'; markChanged(); }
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
  discovery?.writing();
  if (current) return;
  if (trigger === 'automatic' && !handoff.canStartAutomatically) return;
  const text = manuscript.text.trim();
  if (!text) { el('activity').textContent = 'Write an opening first. No setup needed.'; view.focus(); return; }
  const model = el<HTMLSelectElement>('model').value;
  if (catalogLoading && !model) { el('activity').textContent = 'Loading your model connection. Continue when it is ready.'; return; }
  try { connection.requireReady(); } catch (error) { el('activity').textContent = (error as Error).message; return; }
  if (!model) { openSettings('connection'); el('activity').textContent = 'Choose your writing partner in Settings → AI Connection.'; el('connect').focus(); return; }
  let passageInstructions: string;
  try { passageInstructions = applicableInstructions(references.snapshot(), manuscript); } catch (error) { el('activity').textContent = (error as Error).message; return; }
  let context:Awaited<ReturnType<typeof buildWritingContext>>;
  try { context=await buildWritingContext(model,passageInstructions); } catch(error){el('activity').textContent=(error as Error).message;return;}
  const run = { id: `turn-${++generationNumber}`, controller: new AbortController(), phase: 'Connecting to model', context: context.report, record: startRecord('Continue', passageInstructions, undefined, context.report) };
  const writingSnapshot = writingControls.snapshot();
  resetThinking();
  current = run;
  handoff.start();
  manuscript.begin(run.id, run.record.id);
  showActivity(); el('stop').hidden = false; el('continue').setAttribute('disabled', '');
  // Server owns the normal deadlines; this slightly longer watchdog catches a lost bridge.
  const watchdog = streamWatchdog(reason => {
    if (current === run) stopWriting(reason === 'idle' ? 'No model activity arrived for two minutes. Partial prose is retained.' : 'The ten-minute generation limit was reached. Partial prose is retained.');
  }, 125_000, 605_000);
  let completed = false;
  let hasProse = false;
  const replay=new ReplayGuard(text);
  try {
    const response = await fetch('/api/continue', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SRP-Request': 'studio', ...connection.headers() }, signal: run.controller.signal,
      body: JSON.stringify({ manuscript: context.manuscript, memoryContext:context.memoryContext, outputTokens:context.report.reserve, contextTokens:context.report.capacity, contextTruncated: true, model, notes: el<HTMLTextAreaElement>('story-notes').value, length: el<HTMLSelectElement>('length').value, reasoning: el<HTMLSelectElement>('thinking').value,
        writing: writingSnapshot.writing, direction: writingSnapshot.direction, passageInstructions,
        collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value, humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value },
      }),
    });
    if (!response.ok) { const data = await response.json(); throw new Error(data.error); }
    run.record.provider = response.headers.get('X-SRP-Provider-Id') ?? run.record.provider;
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
        run.record.output += event.text;
        if(replay.push(event.text)){stopWriting('Stopped: the model repeated a long passage from your manuscript. Partial prose is retained; received output is in AI Activity.');markChanged();break;}
        hasProse ||= !!event.text.trim();
        run.phase = 'AI writing'; manuscript.append(run.id, event.text); showActivity();
      }
      if (event.type === 'error') throw new Error(event.message);
      if (event.type === 'interrupted') { run.record.status = 'interrupted'; throw new Error('The provider stopped before completion. Partial prose is retained.'); }
      if (event.type === 'complete') {
        if(replay.push('',true)){stopWriting('Stopped: the model repeated a long passage from your manuscript. Partial prose is retained; received output is in AI Activity.');markChanged();break;}
        if (!hasProse) throw new Error('The model finished without story text. Try another thinking setting or model.');
        completed = true;
        run.record.status = event.reason === 'stop' ? 'completed' : 'interrupted';
        if (event.reason === 'stop') writingControls.completed(writingSnapshot);
        const changed = manuscript.active?.sourceChanged;
        el('activity').textContent = event.reason === 'length' ? 'Output limit reached. Partial prose is retained.' : changed ? 'Your turn · that contribution used an earlier revision' : 'Your turn.';
        break;
      }
    }
    if (current === run && !completed) throw new Error('Connection ended early. Partial prose is retained.');
  } catch (error) {
    if (current === run && !run.controller.signal.aborted) {
      rendererDiagnostics.record('continuation-failed', 'writing');
      if (run.record.status === 'running') run.record.status = 'failed';
      handoff.pause(); updateHandoffControls();
      el('activity').textContent = error instanceof Error ? error.message : 'Generation failed. Partial prose is retained.';
    }
  } finally {
    watchdog.dispose();
    if (current === run) { current = null; handoff.complete(); manuscript.finish(run.id); el('stop').hidden = true; el('continue').removeAttribute('disabled'); markChanged(); }
  }
}
async function reviseParagraph(target: PassageSnapshot | TextAnchor, action: PassageEdit['action'], instruction: string) {
  discovery?.writing();
  if (current) return;
  const selected = !('node' in target);
  const unchanged = () => 'node' in target ? manuscript.unchanged(target) : !!manuscript.range(target.id);
  if (!unchanged()) { el('activity').textContent = 'That passage changed. Reopen its actions.'; return; }
  const model = el<HTMLSelectElement>('model').value;
  try { connection.requireReady(); } catch (error) { el('activity').textContent = (error as Error).message; return; }
  if (!model) { openSettings('connection'); el('activity').textContent = 'Choose a model before revising.'; return; }
  const source = manuscript; const found = 'node' in target ? source.passage(target.id)! : undefined;
  const range = selected ? source.range(target.id)! : undefined;
  const edit: PassageEdit = { action, instruction, text: 'node' in target ? target.node.textBetween(0, target.node.content.size, '', '\n') : range!.quote,
    before: source.state.doc.textBetween(0, range?.from ?? found!.pos, '\n\n', '\n'),
    after: source.state.doc.textBetween(range?.to ?? found!.pos + found!.node.nodeSize, source.state.doc.content.size, '\n\n', '\n'),
    ...(selected ? { scope: 'selection' as const } : {}),
  };
  const settings = writingControls.snapshot();
  let passageInstructions: string;
  try { passageInstructions = applicableInstructions(references.snapshot(), source, range ?? { from: found!.pos, to: found!.pos + found!.node.nodeSize }); } catch (error) { el('activity').textContent = (error as Error).message; return; }
  let context:Awaited<ReturnType<typeof buildWritingContext>>;
  try { context=await buildWritingContext(model,passageInstructions,edit,range??{from:found!.pos+1,to:found!.pos+found!.node.nodeSize-1}); } catch(error){el('activity').textContent=(error as Error).message;return;}
  Object.assign(edit,context.edit);
  const run = { id: `revision-${++generationNumber}`, controller: new AbortController(), phase: `${editActions[action].label} · preparing revision`, context: context.report, ...('node' in target ? { target } : { rangeId: target.id }) };
  const record = startRecord(`${selected ? 'Selection' : 'Paragraph'} · ${editActions[action].label}`, passageInstructions, edit, context.report);
  Object.assign(run, { record });
  current = run; resetThinking(); handoff.start(); handoff.pause(); updateHandoffControls();
  el('stop').hidden = false; el('continue').setAttribute('disabled', ''); showActivity();
  const watchdog = streamWatchdog(() => { if (current === run) stopWriting('Revision timed out. The paragraph is unchanged.'); }, 125000, 605000);
  let result = ''; let complete = false;
  try {
    const response = await fetch('/api/continue', { method: 'POST', signal: run.controller.signal,
      headers: { 'Content-Type': 'application/json', 'X-SRP-Request': 'studio', ...connection.headers() },
      body: JSON.stringify({ model, manuscript: edit.text, memoryContext:context.memoryContext, outputTokens:context.report.reserve, contextTokens:context.report.capacity, contextTruncated: true, edit, passageInstructions, notes: el<HTMLTextAreaElement>('story-notes').value,
        length: el<HTMLSelectElement>('length').value, reasoning: el<HTMLSelectElement>('thinking').value, writing: settings.writing,
        collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value, humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value } }),
    });
    if (!response.ok) throw new Error((await response.json()).error);
    record.provider = response.headers.get('X-SRP-Provider-Id') ?? record.provider;
    if (!response.body) throw new Error('No revision stream arrived.');
    for await (const raw of readSSE(response.body, run.controller.signal)) {
      if (current !== run) return;
      watchdog.touch(); const event = JSON.parse(raw);
      if (event.type === 'thinking') addThinking(event);
      if (event.type === 'status') { run.phase = `${editActions[action].label} · ${event.phase}`; showActivity(); }
      if (event.type === 'text') {
        result += event.text;
        record.output = result;
        markChanged();
        if (result.length > 120000) throw new Error('The revision exceeded the output safety limit. Select a smaller passage.');
        run.phase = `${editActions[action].label} · writing revision`; showActivity();
      }
      if (event.type === 'error') throw new Error(event.message);
      if (event.type === 'interrupted') { record.status = 'interrupted'; markChanged(); throw new Error('The provider interrupted the revision.'); }
      if (event.type === 'complete') {
        if (event.reason !== 'stop') { record.status = 'interrupted'; markChanged(); throw new Error('The revision reached an output limit.'); }
        if (!result.trim()) throw new Error('The model returned no revised prose.');
        complete = true;
      }
    }
    if (current !== run) return;
    if (!complete) throw new Error('The revision stream ended early.');
    record.status = 'completed'; markChanged();
    if (manuscript !== source || !unchanged()) throw new Error('The target passage changed.');
    // Release the request before applying its edit, so the change detector cannot cancel its own commit.
    current = null;
    if ('node' in target) {
      const changed = source.revise(target, result, editActions[action].label, record.id);
      el('activity').textContent = changed ? 'Paragraph revised · use its margin button to restore an earlier version.' : 'No wording changes returned. The paragraph is unchanged.';
    } else { selectionTools.preview(target.id, result, editActions[action].label, record.id); el('activity').textContent = 'Your selected-text alternative is ready to review.'; }
  } catch (error) {
    if (record.status === 'running') { record.status = run.controller.signal.aborted ? 'interrupted' : 'failed'; markChanged(); }
    if (!run.controller.signal.aborted) rendererDiagnostics.record('revision-failed', 'writing');
    if (current === run && !run.controller.signal.aborted) el('activity').textContent = `${error instanceof Error ? error.message : 'Revision failed.'} The paragraph is unchanged.`;
  } finally {
    watchdog.dispose();
    if (current === run) current = null;
    if (!current) { handoff.complete(); updateHandoffControls(); el('stop').hidden = true; el('continue').removeAttribute('disabled'); }
  }
}
const search = setupSearch(() => manuscript, () => view.focus());
const references = setupReferences({ storyId:()=>saving?.id??'', ownership:name=>{if(!name.trim())return 'unassigned';const human=el<HTMLInputElement>('human-characters').value.split(/[,;\n]/).map(v=>v.trim());const ai=el<HTMLInputElement>('ai-characters').value.split(/[,;\n]/).map(v=>v.trim());return human.includes(name)?'human':ai.includes(name)?'ai':'unassigned';},setOwnership:(name,owner)=>{for(const [id,role] of [['human-characters','human'],['ai-characters','ai']]){const input=el<HTMLInputElement>(id);const names=input.value.split(/[,;\n]/).map(v=>v.trim()).filter(v=>v&&v!==name);if(owner===role)names.push(name);input.value=names.join(', ');}updateCollaboration();}, document: () => manuscript, changed: () => { markChanged(); updateOutline(); xray.refresh(); pinnedNotes.refresh(); discovery?.refresh(); }, focus: () => view.focus(), characterMemory:(ref,host)=>memory?.renderCharacter(ref,host) });
const xray = setupXray({ document: () => manuscript, records: () => references.snapshot(), openRecord: id => { void references.openRecord(id); }, create: (kind, name) => { void references.create(kind, name); }, changed: markChanged, focus: () => view.focus() });
const pinnedNotes = setupPinnedNotes({ document: () => manuscript, records: () => references.snapshot(), save: note => references.addNote(note), openRecord: id => { void references.openRecord(id); }, openAll: () => { void references.openCategory('note'); }, focus: () => view.focus() });
memory=setupMemory({document:()=>manuscript,references:()=>references.snapshot(),changed:()=>{markChanged();discovery?.refresh();},focus:()=>view.focus(),storyId:()=>saving?.id??'',canOpen:()=>references.preserve()});
contextControls=setupContextControls({identity:()=>JSON.stringify({...connection.identity(),model:el<HTMLSelectElement>('model').value}),model:()=>availableModels.find(m=>m.id===el<HTMLSelectElement>('model').value),openMemory:id=>{void memory.open(undefined,id);},openReference:id=>{void references.openRecord(id);}});
el('memory-open').onclick=()=>{void memory.open();};
el('reference-memory-open').onclick=()=>{void memory.open();};
const referenceDiscovery=document.createElement('button');referenceDiscovery.textContent='Story Discovery';referenceDiscovery.onclick=()=>{if(!references.preserve())return;el<HTMLDialogElement>('references').close();openSettings('discovery');};el('reference-memory-open').before(referenceDiscovery);
discovery = setupDiscovery({ document: () => manuscript, records: () => references.snapshot(), busy: () => !!current,
  memoryRecords:()=>memory.snapshot(),openReference:id=>{void references.openRecord(id);},openMemory:id=>{void memory.open(undefined,id);},openReferences:()=>references.open(),
  memoryApply:(anchor,candidates,provider,model)=>memory.apply(anchor,candidates,provider,model),memoryUses:id=>memory.uses(id),memoryBusy:()=>memory.hasUnsaved()||references.hasUnsaved(),
  memoryCount:()=>memory.snapshot().filter(m=>m.status!=='dismissed'&&(m.status==='suggested'||memoryStale(m,manuscript))).length,
  apply: (anchor, candidates, provider, model) => references.discover(anchor, candidates, provider, model), changed: markChanged, refresh: () => xray.refresh(), settings: () => selectSettings('connection'),
  binding: () => { connection.requireReady(); const model = el<HTMLSelectElement>('model'), provider = el<HTMLSelectElement>('provider'); if (!model.value) throw new Error('Choose a writing model in AI Connection first.'); const account = provider.value === 'api' ? el<HTMLSelectElement>('api-profile').selectedOptions[0]?.text : provider.value === 'chatgpt' ? el<HTMLSelectElement>('chatgpt-account').selectedOptions[0]?.text : ''; return { model: model.value, label: [provider.selectedOptions[0].text, account, model.selectedOptions[0]?.text || model.value].filter(Boolean).join(' · ').slice(0,400), headers: connection.headers(), capacity:contextControls.config().capacity, reserve:contextControls.config().reserve }; },
});
const xrayButton = document.createElement('button'); xrayButton.id = 'xray-toggle'; xrayButton.textContent = 'X-Ray'; xrayButton.setAttribute('aria-pressed', 'false'); xrayButton.onclick = () => xray.toggle(); el('focus').before(xrayButton);
const linkButton = document.createElement('button'); linkButton.textContent = 'Link selection'; linkButton.onmousedown = e => e.preventDefault(); linkButton.onclick = () => { setFocus(false); xray.open(); }; el('annotate').after(linkButton);
const instructionButton = document.createElement('button'); instructionButton.textContent = 'Writing Directions'; instructionButton.onclick = () => references.open('instruction'); linkButton.after(instructionButton);
const historyButton = document.createElement('button'); historyButton.textContent = 'AI Activity'; historyButton.onclick = () => showGenerationHistory();
function showGenerationHistory(id?: string) {
  el('generation-history-list').replaceChildren();
  for (const record of [...generations].reverse()) {
    const details = document.createElement('details'), summary = document.createElement('summary'), pre = document.createElement('pre'), settings = document.createElement('details'), settingsTitle = document.createElement('summary'), settingsText = document.createElement('pre');
    summary.textContent = `${record.action} · ${record.status} · ${new Date(record.time).toLocaleString()}`;
    if (id === record.id) details.open = true;
    const meta = document.createElement('p'); meta.className = 'small'; meta.textContent = `${record.provider} / ${record.model} · source revision ${record.sourceRevision}${record.sourceChanged ? ' · manuscript changed during request' : ''}`;
    pre.textContent = record.output || 'No prose returned.'; settingsTitle.textContent = 'Request settings'; settingsText.textContent = record.settings; settings.append(settingsTitle, settingsText); details.append(summary, meta, pre, settings); el('generation-history-list').append(details);
    if(record.context){const button=document.createElement('button');button.textContent='Context Used ↗';button.onclick=()=>contextControls.show(record.context!);details.append(button);}
  }
  if (!generations.length) el('generation-history-list').textContent = 'No AI requests for this story yet.';
  el<HTMLDialogElement>('generation-history').showModal();
  if (id) requestAnimationFrame(() => el('generation-history-list').querySelector('details[open]')?.scrollIntoView({ block: 'start' }));
}
const partnerMenu=document.createElement('details');partnerMenu.className='partner-menu';
const partnerSummary=document.createElement('summary');partnerSummary.textContent='Writing Partner';
const partnerActions=document.createElement('div');partnerActions.className='partner-actions';
const changeConnection=document.createElement('button');changeConnection.textContent='AI Connection';changeConnection.onclick=()=>openSettings('connection');
partnerActions.append(el('ai-controls'),historyButton,changeConnection,el('selected-paragraph'),selectionButton);
partnerMenu.append(partnerSummary,partnerActions);document.querySelector('.handoff-controls')!.append(partnerMenu);
partnerActions.addEventListener('click',()=>{partnerMenu.open=false;});
document.addEventListener('pointerdown',event=>{if(!partnerMenu.contains(event.target as Node))partnerMenu.open=false;});
partnerMenu.addEventListener('keydown',event=>{if(event.key==='Escape'){partnerMenu.open=false;partnerSummary.focus();}});
el('generation-history-close').onclick = () => el<HTMLDialogElement>('generation-history').close();
async function buildWritingContext(model:string,passageInstructions:string,edit?:PassageEdit,target?:{from:number;to:number}) {
  const source=manuscript,revision=source.revision,settings=writingControls.snapshot(),config=contextControls.config();
  const refs=references.snapshot(),memories=memory.snapshot(),headers=connection.headers();
  const stateSignature=()=>JSON.stringify({connection:connection.headers(),model:el<HTMLSelectElement>('model').value,settings:writingControls.snapshot(),notes:el<HTMLTextAreaElement>('story-notes').value,thinking:el<HTMLSelectElement>('thinking').value,collaboration:[el<HTMLSelectElement>('collaboration-mode').value,el<HTMLInputElement>('human-characters').value,el<HTMLInputElement>('ai-characters').value],refs:references.snapshot(),memory:memory.snapshot(),config:contextControls.config()});
  const signature=stateSignature();
  const pending={id:`prepare-${++generationNumber}`,controller:new AbortController(),phase:'Preparing story context'};
  current=pending;el('stop').hidden=false;el('continue').setAttribute('disabled','');showActivity();
  const request={model,manuscript:'',notes:el<HTMLTextAreaElement>('story-notes').value,length:el<HTMLSelectElement>('length').value as 'brief'|'balanced'|'detailed',writing:settings.writing,direction:edit?undefined:settings.direction,edit,passageInstructions,
    collaboration:{mode:el<HTMLSelectElement>('collaboration-mode').value as 'roleplay'|'co-writing',humanCharacters:el<HTMLInputElement>('human-characters').value,aiCharacters:el<HTMLInputElement>('ai-characters').value},signal:pending.controller.signal};
  try {
    const context=await fitMeasuredContext(scale=>assembleContext(source,refs,memories,request,config,target,scale),async candidate=>{
      try {
        const response=await fetch('/api/count-tokens',{method:'POST',headers:{'Content-Type':'application/json','X-SRP-Request':'studio',...headers},signal:AbortSignal.any([pending.controller.signal,AbortSignal.timeout(10000)]),body:JSON.stringify({model,system:instructions({...request,edit:candidate.edit,memoryContext:candidate.memoryContext,contextTruncated:true}),manuscript:candidate.manuscript})});
        if(!response.ok)return;const result=await response.json();return result.supported?result.tokens:undefined;
      }catch{pending.controller.signal.throwIfAborted();return;}
    },pending.controller.signal);
    if(current!==pending||manuscript!==source||source.revision!==revision||stateSignature()!==signature)throw new Error('The story or settings changed while preparing context. Continue again when ready.');
    return context;
  } finally {if(current===pending){current=null;el('stop').hidden=true;el('continue').removeAttribute('disabled');}}
}
function startRecord(action: string, passageInstructions: string, edit?: PassageEdit, context?: ContextReport): GenerationRecord {
  const settings = writingControls.snapshot();
  const record: GenerationRecord = { id: crypto.randomUUID(), time: Date.now(), sourceRevision: manuscript.revision, provider: connection.identity().provider,
    model: el<HTMLSelectElement>('model').value, action, status: 'running', output: '', sourceChanged: false, context,
    settings: JSON.stringify({ outputTokens:context?.reserve, writing: settings.writing, direction: edit ? undefined : settings.direction, length: el<HTMLSelectElement>('length').value, reasoning: el<HTMLSelectElement>('thinking').value,
      collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value, humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value },
      passageInstructions, edit: edit ? { action: edit.action, scope: edit.scope, instruction: edit.instruction } : undefined }, null, 2) };
  generations.push(record); markChanged(); return record;
}
el('find-open').onclick = () => { if(el('find-panel').hidden) { setFocus(false); search.open(); } else search.close(); };
el('references-open').onclick = el('reference-workspace-open').onclick = () => references.open();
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
    if (node.type === schema.nodes.heading) sections.push({ pos, name: node.textContent || (node.attrs.level===1?'Untitled chapter':'Untitled scene'), chapter: node.attrs.level===1 });
  });
  for (const section of sections) {
    const button = document.createElement('button'); button.className = `scene-link${section.chapter ? ' chapter-link' : ''}`; button.textContent = section.name; button.onclick = () => jumpTo(section.pos); outline.append(button);
  }
  const selection = manuscript.state.selection;
  const index = sections.findLastIndex(s => s.pos <= selection.from); const active = sections[Math.max(0, index)];
  const end = sections[index + 1]?.pos ?? manuscript.state.doc.content.size;
  el('current-section').textContent = `${active.chapter ? 'Chapter · ' : 'Scene · '}${active.name}`;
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
  document.querySelectorAll<HTMLButtonElement>('button[data-theme]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.theme === a.theme)));
  for (const [id, value, property, unit] of [
    ['text-size', a.size, '--prose-size', 'px'], ['leading', a.leading, '--leading', ''], ['page-margin', a.margin, '--page-margin', 'px'], ['paragraph-spacing', a.paragraph, '--paragraph-spacing', 'em'],
  ] as const) {
    el<HTMLInputElement>(id).value = String(value); el<HTMLOutputElement>(`${id}-value`).value = `${value}${unit ? ` ${unit}` : ''}`; document.body.style.setProperty(property, `${value}${unit}`);
  }
  el<HTMLSelectElement>('prose-font').value = a.font; document.body.style.setProperty('--prose-font', a.font === 'georgia' ? 'Georgia, serif' : '"Libre Baskerville", Baskerville, Georgia, serif');
  el<HTMLInputElement>('typewriter').checked = a.typewriter;
  document.body.classList.toggle('typewriter-mode', a.typewriter);
  el<HTMLSelectElement>('reading-width').value = a.width ?? 'comfortable';
  document.body.dataset.readingWidth = a.width ?? 'comfortable';
  el<HTMLInputElement>('authorship').checked = a.authorship !== false;
  document.body.classList.toggle('hide-authorship', a.authorship === false);
  syncReadingControls();
}
function snapshotAppearance(): StorySnapshot['appearance'] {
  return {
    theme: document.body.dataset.theme === 'paper' ? 'paper' : 'midnight', size: Number(el<HTMLInputElement>('text-size').value), leading: Number(el<HTMLInputElement>('leading').value), margin: Number(el<HTMLInputElement>('page-margin').value),
    paragraph: Number(el<HTMLInputElement>('paragraph-spacing').value), font: el<HTMLSelectElement>('prose-font').value as 'literary' | 'georgia', typewriter: el<HTMLInputElement>('typewriter').checked,
    width: el<HTMLSelectElement>('reading-width').value as 'comfortable' | 'wide' | 'full', authorship: el<HTMLInputElement>('authorship').checked,
  };
}
function snapshotStory(): StorySnapshot {
  const settings = writingControls.snapshot();
  const records = references.snapshot();
  const memories=memory?.snapshot()??[];
  return { format: 1, title: el<HTMLInputElement>('title').value, editor: manuscript.serialize([...records.flatMap(r => [r.anchorId, r.discovery?.sourceAnchorId].filter((id): id is string => !!id)),...memories.map(m=>m.sourceAnchorId).filter(Boolean)]), notes: el<HTMLTextAreaElement>('story-notes').value,
    collaboration: { mode: el<HTMLSelectElement>('collaboration-mode').value as 'roleplay' | 'co-writing', humanCharacters: el<HTMLInputElement>('human-characters').value, aiCharacters: el<HTMLInputElement>('ai-characters').value },
    writing: settings.writing, length: el<HTMLSelectElement>('length').value as StorySnapshot['length'], direction: settings.direction,
    mode: handoff.mode, paused: handoff.paused, references: records, generations: structuredClone(generations), discoveryScans: discovery?.snapshot() ?? [], memory:memories, appearance: snapshotAppearance() };
}
function openSavedStory(story: SavedStory) {
  const s = validateStory(story.snapshot);
  loadingStory = true;saving!.adopt(story);
  paragraphTools.close(); selectionTools.close(); pinnedNotes.reset(); resetThinking();
  if (el<HTMLDialogElement>('references').open) el<HTMLDialogElement>('references').close();
  manuscript = StudioDocument.load(s.editor, [shortcuts, searchPlugin, xrayPlugin]); bindDocument(); view.updateState(manuscript.state);
  generations = (s.generations ?? []).map(g => ({ ...g, status: g.status === 'running' ? 'interrupted' : g.status }));
  el<HTMLInputElement>('title').value = s.title; updateStoryTitle(); el<HTMLTextAreaElement>('story-notes').value = s.notes;
  el<HTMLSelectElement>('collaboration-mode').value = s.collaboration.mode; el<HTMLInputElement>('human-characters').value = s.collaboration.humanCharacters; el<HTMLInputElement>('ai-characters').value = s.collaboration.aiCharacters; updateCollaboration();
  writingControls.load(s.length, s.writing, s.direction); references.load(s.references); memory.load(s.memory); pinnedNotes.refresh(); discovery?.load(s.discoveryScans); applyAppearance(s.appearance); xray.reset();
  handoff.newStory(); handoff.mode = s.mode; handoff.paused = s.paused; updateHandoffControls();
  dirty = false; search.close(); loadingStory = false;
  el('word-count').textContent = `${words(manuscript.text).toLocaleString()} words`; el('selection-count').textContent = ''; el('activity').textContent = 'Story reopened. Ready when you are.';
  updateOutline(); el('editor').scrollTop = 0; view.focus();
}
saving = new Autosave(snapshotStory, (message, failed) => {
  if (failed) rendererDiagnostics.record('save-failed', 'storage');
  el('save-status').textContent = message; el('save-status').classList.toggle('save-failed', failed); el('save-retry').hidden = !failed;
  if (saving && !saving.dirty) dirty = false;
}, storyRequest, id => { try { localStorage.setItem('srp.last-story.v1', id);references.rekey();memory.rekey(); } catch { /* Stories remain available in the library. */ } });
const library = setupLibrary({ current: () => ({ id: saving!.id, revision: saving!.revision }), snapshot: snapshotStory,
  flush: () => saving!.flush(), open: openSavedStory, beforeSwitch: () => { if(!references.preserve()||!memory.preserve())throw new Error('Draft storage failed. Retry before switching stories.'); if (current) stopWriting('Saving this story before switching.'); }, copy: () => saving!.copy(), exportManuscript:story=>manuscriptExport.open({title:story.title,doc:story.editor.doc}),
  deleted: id => { if (saving!.id === id) { resetStory(); try { localStorage.removeItem('srp.last-story.v1'); } catch { /* Optional preference. */ } el('activity').textContent = 'Story deleted. Start writing whenever you’re ready.'; } } });
el('open-library').onclick = () => library.open();
el('save-retry').onclick = () => void saving!.retry().catch(() => {});
// The compact panel shares the Appearance controls' values and event handlers.
// It changes only display preferences, never document formatting or AI context.
const readingIds = ['reading-width','prose-font','text-size','leading','paragraph-spacing','authorship'];
const readingPanel = document.createElement('div'); readingPanel.className='reading-controls';
for (const id of readingIds) {
  const source=el<HTMLInputElement|HTMLSelectElement>(id);
  const field=document.createElement('label');field.htmlFor=`reading-${id}`;
  const caption=document.createElement('span');caption.textContent=document.querySelector(`label[for="${id}"]`)?.childNodes[0]?.textContent?.trim() || 'Authorship markers · gold: you, blue: AI';
  const output=document.createElement('output');output.id=`reading-${id}-value`;
  const control=source.cloneNode(true) as HTMLInputElement|HTMLSelectElement;control.id=`reading-${id}`;
  control.addEventListener('input',()=>{source.value=control.value;if(source instanceof HTMLInputElement&&control instanceof HTMLInputElement)source.checked=control.checked;source.dispatchEvent(new Event('input',{bubbles:true}));});
  field.append(caption,output,control);if(id==='authorship')field.className='reading-check';readingPanel.append(field);
}
el('formatting').append(readingPanel);
function syncReadingControls() {
  for(const id of readingIds){const source=el<HTMLInputElement|HTMLSelectElement>(id),control=el<HTMLInputElement|HTMLSelectElement>(`reading-${id}`);control.value=source.value;if(source instanceof HTMLInputElement&&control instanceof HTMLInputElement)control.checked=source.checked;el(`reading-${id}-value`).textContent=document.getElementById(`${id}-value`)?.textContent??'';}
}
syncReadingControls();
for (const id of [...readingIds,'page-margin','typewriter']) el(id).addEventListener('input', () => { preserveReadingPosition(()=>applyAppearance(snapshotAppearance())); markChanged(); });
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
  window.desktop.onClose(async exportBackup => {
    if (loadingStory) return { ok: false, error: 'The story is still opening. Try closing again in a moment.' };
    if (!references.preserve()) return { ok: false, error: 'Reference draft storage failed. Retry before closing.' };
    if (!memory.preserve()) return {ok:false,error:'Memory draft storage failed. Retry before closing.'};
    if (pinnedNotes.hasUnsaved()) return { ok: false, error: 'Pin or discard your note before closing.' };
    el('app').inert = true;
    try {
      discovery?.stop(); if (current) stopWriting('Saving before closing…');
      if (exportBackup) {
        const snapshot = snapshotStory();
        const signature = JSON.stringify(snapshot);
        const exported = await downloadStory({ format: 'simple-roleplay-story', version: 1, snapshot, history: [] }, snapshot.title);
        if (!exported) return { ok: false, error: 'Export canceled. Your writing is still open.', canExport: true };
        // An export is not permission to discard subsequent edits or background changes.
        if (signature !== JSON.stringify(snapshotStory()) || !references.preserve() || !memory.preserve() || pinnedNotes.hasUnsaved())
          return { ok: false, error: 'Your draft changed during export. Return to writing or export the latest version before quitting.', canExport: true };
      } else await saving!.flush();
      return { ok: true };
    }
    catch { return { ok: false, error: exportBackup ? 'Backup export failed. Your writing is still open. Choose another destination or return to writing.' : 'Saving failed. Your writing is still here. Retry saving or export a backup and quit.', canExport: true }; }
    finally { el('app').inert = false; }
  });
}
