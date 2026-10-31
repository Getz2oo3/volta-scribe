import test from 'node:test';
import assert from 'node:assert/strict';
import { reportPayload, technicalDetails, ReportSender, reporting, versionInformation } from '../src/bug-report.ts';
import { externalLink } from '../desktop/policy.ts';
const info = { version: '0.0.0-fixture', build: 'fixture', builtAt: '2026-10-31T00:00:00Z', os: 'win32 fixture (x64)' };
const model = { provider: 'LM Studio', model: 'fixture-model' };
const draft = { title: 'Test issue', category: 'Editor', happened: 'Synthetic test only.', steps: '', expected: '', email: '', technical: false, model: false, website: '' };

test('report sharing is opt-in and excludes unrelated story/account fields', () => {
  const input = { ...draft, manuscript: 'PRIVATE PROSE', token: 'SECRET', profile: 'private@example.com', logs: 'PRIVATE LOGS' };
  const payload = reportPayload(input, info, model);
  assert.deepEqual(Object.keys(payload).sort(), ['access_key', 'botcheck', 'category', 'expected_behavior', 'from_name', 'issue_title', 'steps_to_reproduce', 'subject', 'what_happened'].sort());
  assert.doesNotMatch(JSON.stringify(payload), /PRIVATE|SECRET|fixture|private@/);
  assert.deepEqual(technicalDetails({ technical: true, model: false }, info, model), { version: info.version, build: info.build, build_date: info.builtAt, os: info.os });
  assert.deepEqual(technicalDetails({ technical: false, model: true }, info, model), { ai_provider: model.provider, ai_model: model.model });
  const shared = reportPayload({ ...draft, technical: true, model: true, email: 'writer@example.com' }, info, model);
  assert.equal(shared.email, 'writer@example.com');
  for (const [key, value] of Object.entries(technicalDetails({ technical: true, model: true }, info, model))) assert.equal(shared[key as keyof typeof shared], value);
  assert.match(versionInformation(info), /0.0.0-fixture/);
});

test('report validation rejects missing fields, oversized input, bad email/category and honeypot', () => {
  for (const change of [{ title: ' ' }, { happened: '' }, { title: 'a'.repeat(121) }, { happened: 'a'.repeat(8001) }, { email: 'bad@' }, { category: 'invalid' }, { website: 'bot' }]) assert.throws(() => reportPayload({ ...draft, ...change }, info, model));
  assert.equal(externalLink(reporting.privacy), true);
  for (const url of [reporting.privacy + '?redirect=evil', 'https://web3forms.com/privacy/else', 'https://web3forms.com.evil/privacy', 'http://web3forms.com/privacy']) assert.equal(externalLink(url), false);
});

test('report sender uses only fixed HTTPS destination without cookies or redirects and requires acknowledgement', async () => {
  let captured: RequestInit | undefined;
  const sender = new ReportSender(async (url, options) => {
    assert.equal(url, reporting.endpoint); captured = options;
    return Response.json({ success: true });
  });
  await sender.send(reportPayload(draft, info, model));
  assert.equal(captured?.credentials, 'omit'); assert.equal(captured?.redirect, 'error'); assert.equal(captured?.referrerPolicy, 'no-referrer');
  assert.equal(JSON.parse(String(captured?.body)).what_happened, draft.happened);
  for (const response of [Response.json({ success: false }), Response.json({ success: true }, { status: 400 }), Response.json({ message: 'ok' }), new Response('not json', { status: 500 })]) {
    await assert.rejects(new ReportSender(async () => response).send(reportPayload(draft, info, model)), /did not confirm/);
  }
  await assert.rejects(new ReportSender(async () => new Response('', { status: 429 })).send(reportPayload(draft, info, model)), /allowance/);
  await assert.rejects(new ReportSender(async () => { throw new TypeError('network'); }).send(reportPayload(draft, info, model)), /Could not confirm delivery/);
});

test('report sender prevents concurrent requests and repeated clicks without automatic retry', async () => {
  let clock = 0; let calls = 0; let complete!: (response: Response) => void;
  const sender = new ReportSender(async () => { ++calls; return new Promise(resolve => { complete = resolve; }); }, () => clock);
  const payload = reportPayload(draft, info, model);
  const pending = sender.send(payload);
  await assert.rejects(sender.send(payload), /already/);
  complete(Response.json({ success: true })); await pending;
  await assert.rejects(sender.send(payload), /30 seconds/); assert.equal(calls, 1);
  clock = 31000; const second = sender.send(payload); complete(Response.json({ success: true })); await second; assert.equal(calls, 2);
});

test('timeout gives an uncertain-delivery message and never retries', async () => {
  let calls = 0;
  const sender = new ReportSender(async (_url, options) => {
    ++calls;
    return new Promise((_resolve, reject) => options?.signal?.addEventListener('abort', () => reject(options.signal?.reason)));
  }, Date.now, 10);
  // Keep the test alive while AbortSignal's unref'ed timer expires.
  const timer = setTimeout(() => {}, 1000);
  try { await assert.rejects(sender.send(reportPayload(draft, info, model)), /Could not confirm delivery/); assert.equal(calls, 1); }
  finally { clearTimeout(timer); }
});
