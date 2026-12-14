// lib/site-error.mjs: a run of ours that ended on the site's own error page (the extension's site_broken end state on <html data-jobpilotto-fill>) did not run:
// its result says why, the blind judge skips it, and the note counts it like a missing form. Why (10 Dec 2026, owner via coordinator 27, "2 small PRs (Recommended)";
// round 48392923843, form 102 run 3: Greenhouse's error page, 0 fields, scored as 11 fields not reached).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import {SITE_ERROR, siteErrorOf, skippedRun} from '../lib/site-error.mjs';
import {scoreRound} from '../score-round.mjs'; import {noteOf, noteText, readFailures} from '../lib/weekly-note.mjs';

const pageWith = (url, state) => ({url: () => url, evaluate: async () => (state == null ? undefined : JSON.stringify(state))});
const contextOf = (...pages) => ({pages: () => pages});

test('the extension\'s own site_broken end state is read; any other state, a page without one, or a broken read is not', async () => {
  assert.deepEqual(await siteErrorOf(contextOf(pageWith('https://jobs.example/a?error=true', {state: 'error', why: 'site_broken', kind: 'error', status: 503, error: 'x'}))), {kind: 'error', status: 503});
  assert.equal(await siteErrorOf(contextOf(pageWith('https://jobs.example/a', {state: 'done', filled: 4}))), null);
  assert.equal(await siteErrorOf(contextOf(pageWith('https://jobs.example/a', {state: 'error', error: 'a fill failed'}))), null, 'a fill error is not the site\'s');
  assert.equal(await siteErrorOf(contextOf(pageWith('https://jobs.example/a', null), pageWith('about:blank', {state: 'error', why: 'site_broken'}))), null, 'only web pages count');
  assert.equal(await siteErrorOf(contextOf({url: () => 'https://jobs.example/a', evaluate: async () => { throw new Error('closed'); }})), null);
});

test('a site-error run is skipped by the judge, left out of the score, and the note says it did not run, with why', () => {
  const pool = fs.mkdtempSync(path.join(os.tmpdir(), 'site-error-'));
  const put = (dir, file, value) => { fs.mkdirSync(dir, {recursive: true}); fs.writeFileSync(path.join(dir, file), JSON.stringify(value)); };
  const broken = path.join(pool, '102', 'extension', '3'), good = path.join(pool, '101', 'extension', '1');
  put(broken, 'fields.json', {fields: []}); put(broken, 'result.json', {tool: 'extension', error: SITE_ERROR, siteError: {kind: 'error', status: 503}});
  put(good, 'fields.json', {fields: [{question: 'Name', value: 'A'}]}); put(good, 'result.json', {tool: 'extension'}); put(good, 'judged.json', [{question: 'Name', value: 'A', verdict: 'right'}]);
  assert.equal(skippedRun(broken), SITE_ERROR); assert.equal(skippedRun(good), '');
  const scored = scoreRound(pool, {rows: true}), failed = readFailures(pool, 'extension');
  assert.deepEqual(scored.rows.map(r => r.form), ['101'], 'the broken run is not scored');
  assert.equal(failed.byForm['102'], SITE_ERROR);
  const text = noteText(noteOf(scored, {round: 'fixed', missingForms: failed.byForm}), null, null, '');
  assert.match(text, /🚫 102: did not run \(the site answered with an error\)/);
  assert.doesNotMatch(text, /102: \d+ field/);
});
