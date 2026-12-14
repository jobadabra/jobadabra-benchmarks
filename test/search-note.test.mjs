// search-bench/note.mjs: the search round's Telegram message (owner, 27 Oct 2026): relevant jobs per tool and ours per persona, against the
// previous run and the baseline; a failed job is said, not shown as 0; only counts and persona labels, never a job.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import {enginesOf, noteOf, noteText, paidOf, usualOf} from '../search-bench/note.mjs';
const job = (tool, role, place, title = 'Zzyx Role') => ({tool, title, company: 'Co', location: 'Town', role, place});

test('ours against the previous run and the baseline, rivals ranked, a line per persona, missing jobs named', () => {
  const labels = {1: 'Nurse · Townville', 2: 'Coder · Cityburg'};
  const note = noteOf({1: [job('ours', 'yes', 'yes'), job('ours', 'yes', 'no'), job('jobspy', 'yes', 'yes')], 2: [job('eures', 'yes', 'yes'), job('eures', 'yes', 'yes')]}, {round: '2026-10-30', build: 'abc1234', labels});
  assert.deepEqual(note.tools, {ours: {relevant: 1, found: 2}, jobspy: {relevant: 1, found: 1}, eures: {relevant: 2, found: 2}});
  assert.deepEqual(note.personas, {1: {label: 'Nurse · Townville', relevant: 1, found: 2}, 2: {label: 'Coder · Cityburg', relevant: 0, found: 0}});
  const last = {rivalsOff: true, tools: {ours: {relevant: 3}, eures: {relevant: 2}}, personas: {1: {relevant: 3}}}, baseline = {tools: {ours: {relevant: 1}}, personas: {}};
  const text = noteText(note, baseline, last, {missing: ['ours p2'], notServed: ['adzuna p1', 'adzuna p2'], url: 'https://x/run'});
  assert.match(text, /^🔴 <b>Job search: ours 1 relevant of 2 shown<\/b>, ▼2 vs the previous run 3$/m, 'verdict first: a failed job makes it red');
  assert.match(text, /^🏁 Ours 1 · EURES 2 · JobSpy 1$/m, 'every tool on one line, relevant jobs');
  assert.match(text, /^⚠️ 1 of 2 searches found nothing: Coder · Cityburg$/m);
  assert.match(text, /^📈 ▼ Nurse · Townville −2$/m, 'the biggest moves against the nearest reference');
  assert.match(text, /^ℹ️ no data from the rivals for: adzuna p1, adzuna p2 \(not a failure, not a 0\)$/m, 'Gitar on #14: not-served rivals are named apart from failed jobs');
  assert.match(text, /^⚠️ <b>Missing<\/b> \(a job failed, not a 0\): ours p2$/m);
  assert.match(text, /<a href="https:\/\/x\/run">Run ↗<\/a> · <a href="https:\/\/www\.jobadabra\.top\/admin\/job-search\/benchmark\?round=2026-10-30">Review in Admin ↗<\/a>$/);   // owner, 12 Nov 2026: read the round in Admin first, publish it from there
  assert.doesNotMatch(text, /Zzyx|Co\b|https:\/\/y/, 'no job title or employer');
});

test('the chip: green when level or up, yellow when down against the previous run, red when ours found nothing', () => {
  const ref = n => ({rivalsOff: true, tools: {ours: {relevant: n}}, personas: {}});
  const text = (jobs, last) => noteText(noteOf({1: jobs}, {round: 'r'}), null, last);
  assert.match(text([job('ours', 'yes', 'yes')], ref(1)), /^🟢 /);
  assert.match(text([job('ours', 'yes', 'yes')], ref(2)), /^🟡 /);
  assert.match(text([job('ours', 'no', 'yes')], ref(0)), /^🔴 /);
});

test('values are HTML-escaped', () => {
  const note = noteOf({1: [job('ours', 'yes', 'yes')]}, {round: 'r', labels: {1: 'R&D <Lead> · Town'}});
  assert.match(noteText(note, null, {rivalsOff: true, tools: {ours: {relevant: 0}}, personas: {1: {relevant: 0}}}, {missing: ['a<b']}), /R&amp;D &lt;Lead&gt; · Town[\s\S]*a&lt;b/);
});

test('the first run has no previous note: its baseline had every source on, so ours is not diffed against it', () => {
  const note = noteOf({1: [job('ours', 'yes', 'yes')]}, {round: 'r'});
  const text = noteText(note, {tools: {ours: {relevant: 0}}, personas: {1: {relevant: 0}}}, null);
  assert.match(text, /^ℹ️ no earlier run with the rivals' sources off yet$/m);
  assert.match(text.split('\n')[0], /^🟢 <b>Job search: ours 1 relevant of 1 shown<\/b>$/, 'no arrow: the old baseline had every source on');
});

// Gitar on #24 (12 Nov 2026): the verdict and the 📈 moves must use the same reference: the previous note when it ran with the rivals' sources off, else the baseline when that did.
test('the moves line uses the same reference as the verdict line', () => {
  const note = noteOf({1: [job('ours', 'yes', 'yes')]}, {round: 'r', labels: {1: 'Nurse · Townville'}, rivalsOff: true});
  const oldLast = {tools: {ours: {relevant: 9}}, personas: {1: {relevant: 9}}};   // an old note: every source on
  const offBaseline = {rivalsOff: true, tools: {ours: {relevant: 4}}, personas: {1: {relevant: 4}}};
  const text = noteText(note, offBaseline, oldLast);
  assert.match(text.split('\n')[0], /▼3 vs baseline 4$/); assert.match(text, /^📈 ▼ Nurse · Townville −3$/m);
  assert.doesNotMatch(noteText(note, oldLast, oldLast), /📈/, 'no reference that ran the same way: no verdict delta, no moves');
});

test('a round the judge did not judge says so, shows no 0 and no delta', () => {
  // Why (12 Nov 2026, owner's Telegram screenshot after run 43297527466): "ours 0 relevant of 0 shown, ▼108 vs the previous run 108" with the judge failed on all 10 people.
  const note = noteOf({}, {round: 'r'});
  const text = noteText(note, null, {rivalsOff: true, tools: {ours: {relevant: 108}}, personas: {1: {relevant: 108}}}, {missing: ['judge p1', 'judge p2'], url: 'https://x/run'});
  assert.match(text, /^🔴 <b>Job search round not judged<\/b>: the judge failed/m);
  assert.doesNotMatch(text, /0 relevant|▼|vs the previous run/);
  assert.match(text, /judge p1, judge p2/); assert.match(text, /https:\/\/x\/run/);
});

test('one arm of ours: the note has no "with every source" line and no "beyond" line, and an old reference with ours-all is ignored for that', () => {
  // Why (13 Nov 2026, owner: "It doesn't make sense to have a benchmark where we include rivals in our solution"): the "ours with every source" arm is gone.
  const note = noteOf({1: [job('ours', 'yes', 'yes'), job('eures', 'yes', 'yes', 'Other Role')]}, {round: 'r', rivalsOff: true});
  assert.equal(note.beyond, undefined);
  const oldLast = {rivalsOff: true, tools: {ours: {relevant: 1}, 'ours-all': {relevant: 9}}, personas: {1: {relevant: 1}}};
  const text = noteText(note, null, oldLast);
  assert.doesNotMatch(text, /every source|➕|beyond/);
  assert.match(text.split('\n')[0], /ours 1 relevant of 1 shown/);
});

// Why (13 Nov 2026, sa for the owner): the broker gets a paid lane (`paid: true` in a reply); a round with answers from it is a mixed round and the note says which people. Absent = not paid.
test('paid lane: judged paid_calls and ours relay lines marked paid are named; an unmarked round shows no line', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'note-paid-'));
  fs.mkdirSync(path.join(work, 'ours'));
  fs.writeFileSync(path.join(work, 'judged3.json'), JSON.stringify({paid_calls: 2, paid_usd: 0.0615, rows: []})); fs.writeFileSync(path.join(work, 'judged4.json'), JSON.stringify({rows: []}));
  fs.writeFileSync(path.join(work, 'ours', 'p8.log'), 'relay: small total 1 paid yes usd 0.0100 status 200\nrelay: mid total 2 status 200\nrelay: mid total 3 paid true usd 0.4000 status 200\nnot a relay line paid yes\n');
  fs.writeFileSync(path.join(work, 'ours', 'p9.log'), 'relay: small total 1 sent yes status 200\n');
  assert.deepEqual(paidOf(work), ['judge p3 (2 batches, $0.0615)', 'ours p8 (2 calls, $0.4100)']);
  const note = noteOf({1: [job('ours', 'yes', 'yes')]}, {round: 'r', labels: {1: 'A · B'}});
  assert.match(noteText(note, null, null, {paid: paidOf(work)}), /^💳 <b>Paid lane<\/b> .*: judge p3 \(2 batches, \$0\.0615\); ours p8 \(2 calls, \$0\.4100\)$/m);
  assert.doesNotMatch(noteText(note, null, null, {paid: []}), /Paid lane/);
  assert.deepEqual(paidOf(path.join(work, 'nothing-here')), []);
});

// Why (14 Nov 2026, owner: "first try claude plan, then try codex plan"): a round where Codex answered part of ours is said as mixed, with the calls per engine; a Claude-only round shows no line.
test('mixed AI: the calls each engine answered are counted from the relay lines and said only when Codex took some', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'note-engines-'));
  fs.mkdirSync(path.join(work, 'ours'));
  fs.writeFileSync(path.join(work, 'ours', 'p1.log'), 'relay: small total 1 status 200 engine claude\nrelay: mid total 2 status 200 engine codex why x\nrelay: mid total 3 status 503\nnot a relay line engine codex\n');
  fs.writeFileSync(path.join(work, 'ours', 'p2.log'), 'relay: small total 1 status 200 engine claude\n');
  assert.deepEqual(enginesOf(work), {claude: 2, codex: 1});
  const mixed = noteOf({1: [job('ours', 'yes', 'yes')]}, {round: 'r', engines: enginesOf(work)});
  assert.deepEqual(mixed.engines, {claude: 2, codex: 1}, 'the stored round carries it');
  assert.match(noteText(mixed, null, null), /^🤖 <b>Mixed AI<\/b> \(not like-for-like with the Claude-only rounds\): claude 2 calls · codex 1 calls$/m);
  assert.doesNotMatch(noteText(noteOf({1: [job('ours', 'yes', 'yes')]}, {round: 'r', engines: {claude: 5}}), null, null), /Mixed AI/);
  assert.equal('engines' in noteOf({}, {round: 'r'}), false);
});

// 15 Dec 2026, round 49036657241: "369, ▼63 vs the previous run 432" read as an error, on a search nothing had changed.
test('a move inside the usual swing is not a fall; a round far under it is', () => {
  const round = relevant => ({rivalsOff: true, tools: {ours: {relevant}}, personas: {}}), past = [400, 303, 318, 369, 418, 180, 394, 432].map(round), usual = usualOf(past);
  assert.deepEqual(usual, {middle: 382, low: 180, high: 432}, 'the last 6');
  const say = relevant => noteText({round: 'r', tools: {ours: {relevant, found: 508}}, personas: {1: {label: 'A', relevant, found: 508}}}, null, round(432), {usual});
  assert.match(say(369), /^🟢 .*▼63 vs the previous run 432$/m); assert.match(say(369), /within the usual swing \(last rounds 180–432, middle 382\)/);
  assert.match(say(180), /^🟡 /); assert.match(say(180), /a real fall/);
  assert.equal(usualOf(past.slice(0, 2)), null, 'too few rounds: compared with the previous one, as before'); assert.equal(usualOf([round(400), round(0), {tools: {ours: {relevant: 9}}}, round(300)]), null);
});
