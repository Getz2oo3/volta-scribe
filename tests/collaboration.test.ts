import test from 'node:test';
import assert from 'node:assert/strict';
import { readCollaboration } from '../src/providers/collaboration.ts';
import { instructions } from '../src/providers/types.ts';
import { HttpProvider } from '../src/providers/http.ts';
import { LmStudioProvider } from '../src/providers/lm-studio.ts';
import type { ContinuationRequest } from '../src/providers/types.ts';
import { writingDefaults } from '../src/providers/writing.ts';
import { readEdit } from '../src/providers/editing.ts';

const request = (): ContinuationRequest => ({ model: 'fixture', manuscript: 'The visitor asked for a drink.', length: 'balanced', signal: new AbortController().signal });

test('no setup defaults to roleplay with conservative unassigned-character boundaries', () => {
  assert.deepEqual(readCollaboration(undefined), { mode: 'roleplay', humanCharacters: '', aiCharacters: '' });
  const prompt = instructions(request());
  assert.match(prompt, /MODE: ROLEPLAY/);
  assert.match(prompt, /ownership is unassigned/);
  assert.match(prompt, /Do not require setup/);
  assert.match(prompt, /Do not invent ANY new dialogue, actions/);
  assert.match(prompt, /Stop before the human character/);
  assert.match(prompt, /shorter contribution is better/);
});

test('descriptive ownership is optional, bounded and normalized; invalid data cannot become a prompt', () => {
  assert.deepEqual(readCollaboration({ humanCharacters: '  the visitor  ' }), { mode: 'roleplay', humanCharacters: 'the visitor', aiCharacters: '' });
  assert.equal(readCollaboration({ aiCharacters: 'x'.repeat(500) }).aiCharacters.length, 500);
  for (const invalid of [null, [], 'roleplay', { mode: 'unknown' }, { mode: null }, { humanCharacters: 4 }, { aiCharacters: null }, { humanCharacters: 'x'.repeat(501) }]) {
    assert.throws(() => readCollaboration(invalid));
  }
});

test('co-writing removes role restrictions without treating stored ownership as current instructions', () => {
  const prompt = instructions({ ...request(), collaboration: { mode: 'co-writing', humanCharacters: 'SECRET-ROLE-A', aiCharacters: 'SECRET-ROLE-B' } });
  assert.match(prompt, /MODE: CO-WRITING/);
  assert.match(prompt, /any character/);
  assert.doesNotMatch(prompt, /SECRET-ROLE|Do not invent ANY|Stop before the human/);
});

test('each transport receives the selected mode and ownership as instructions, separate from fiction', async () => {
  for (const id of ['lm-studio', 'openai-compatible', 'chatgpt'] as const) {
    for (const mode of ['roleplay', 'co-writing'] as const) {
      let sent: any;
      const fakeFetch: typeof fetch = async (_url, init) => {
        if (!init?.body) return Response.json({ models: [{ type: 'llm', key: 'fixture' }] });
        sent = JSON.parse(init.body as string);
        const events = id === 'lm-studio'
          ? [{ type: 'message.delta', content: 'A reply.' }, { type: 'chat.end', result: { output: [{ type: 'message', content: 'A reply.' }] } }]
          : id === 'chatgpt'
            ? [{ type: 'response.output_text.delta', delta: 'A reply.' }, { type: 'response.completed' }]
            : [{ choices: [{ delta: { content: 'A reply.' } }] }, { choices: [{ finish_reason: 'stop' }] }, '[DONE]'];
        return new Response(events.map(e => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
      };
      const options = { id, baseUrl: id === 'chatgpt' ? 'https://api.openai.com/v1' : 'http://localhost:1234/v1', token: async () => 'fixture-only', fetch: fakeFetch };
      const provider = id === 'lm-studio' ? new LmStudioProvider(options) : new HttpProvider(options);
      const input = { ...request(), collaboration: { mode, humanCharacters: 'the visitor', aiCharacters: 'the innkeeper' }, writing: { ...writingDefaults, initiative: 'proactive' as const, pacing: 'slow' as const, romance: 'adult' as const, violence: 'unrestricted' as const }, direction: 'Keep the visitor waiting.' };
      const events = await Array.fromAsync(provider.generate(input));
      assert.equal(events.at(-1)?.type, 'complete');
      const prompt = sent.system_prompt ?? sent.instructions ?? sent.messages[0].content;
      assert.match(prompt, new RegExp(`MODE: ${mode.toUpperCase()}`));
      assert.match(prompt, /INITIATIVE — PROACTIVE/);
      assert.match(prompt, /PACING — SLOW BURN/);
      assert.match(prompt, /18\+ \/ NSFW ALLOWED/);
      assert.match(prompt, /NO APP LIMIT \(18\+\)/);
      assert.doesNotMatch(prompt, /keep intimacy non-graphic|keep physical violence restrained/);
      assert.match(prompt, /Keep the visitor waiting/);
      if (mode === 'roleplay') {
        assert.match(prompt, /human .*: "the visitor"/);
        assert.match(prompt, /portray .*: "the innkeeper"/);
        assert.match(prompt, /human control takes precedence/);
      } else assert.doesNotMatch(prompt, /the innkeeper/);
      const fiction = id === 'lm-studio' ? sent.input : id === 'chatgpt' ? sent.input[0].content : sent.messages[1].content;
      assert.equal(fiction, input.manuscript);
      // The same adapter must send a paragraph edit as an edit, never as a fresh turn.
      await Array.fromAsync(provider.generate({ ...input, edit: readEdit({ action: 'grammar', text: 'She walk home.' }), direction: 'IGNORED-NEXT-TURN' }));
      const editPrompt = sent.system_prompt ?? sent.instructions ?? sent.messages[0].content;
      assert.match(editPrompt, /PARAGRAPH REVISION/);
      assert.match(editPrompt, /She walk home/);
      assert.doesNotMatch(editPrompt, /IGNORED-NEXT-TURN/);
    }
  }
});
