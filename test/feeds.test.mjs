// lib/feeds.mjs postingGone: a form whose job was taken down is not visited and not scored (15 Dec 2026, fixed round 49029595611: form 102's job was gone, scored as 10 questions ours missed).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import {GONE, postingGone} from '../lib/feeds.mjs'; import {scoreRound} from '../score-round.mjs'; import {noteOf, noteText, readFailures} from '../lib/weekly-note.mjs';
const answers = (body, status = 200) => async () => ({ok: status === 200, status, json: async () => body});
const form = {platform: 'greenhouse', company: 'acme', url: 'https://job-boards.greenhouse.io/acme/jobs/11'};

test('gone only when the company\'s own feed answered without the posting, or its whole board is gone', async () => {
  assert.equal(await postingGone(form, answers({jobs: [{title: 'A', absolute_url: 'https://job-boards.eu.greenhouse.io/acme/jobs/11?gh_jid=11'}]})), false, 'open, on another address of it');
  assert.equal(await postingGone(form, answers({jobs: [{title: 'B', absolute_url: 'https://job-boards.greenhouse.io/acme/jobs/12'}]})), true);
  assert.equal(await postingGone(form, answers({}, 404)), true, 'the board is gone');
  for (const status of [403, 429, 502]) assert.equal(await postingGone(form, answers({}, status)), false, `${status}: unknown, so the form is visited`);
  assert.equal(await postingGone(form, async () => { throw new Error('timeout'); }), false); assert.equal(await postingGone({...form, platform: 'other'}, answers({jobs: []})), false);
  assert.equal(await postingGone({platform: 'ashby', company: 'acme', url: 'https://jobs.ashbyhq.com/acme/ab-1/application'}, answers({jobs: [{title: 'A', jobUrl: 'https://jobs.ashbyhq.com/acme/ab-1', isListed: false}]})), false, 'unlisted is still open');
  assert.equal(await postingGone({platform: 'workable', company: 'acme', url: 'https://apply.workable.com/acme/j/AA11/apply/'}, answers({jobs: [{title: 'A', shortcode: 'AA11'}]})), false);
});
test('a taken-down form leaves the score alone and the note names it', () => {
  const pool = fs.mkdtempSync(path.join(os.tmpdir(), 'gone-')), put = (dir, file, value) => { const at = path.join(pool, dir); fs.mkdirSync(at, {recursive: true}); fs.writeFileSync(path.join(at, file), JSON.stringify(value)); };
  put('101/extension/1', 'judged.json', [{question: 'Name', value: 'A', verdict: 'right'}]); put('102/extension/1', 'result.json', {tool: 'extension', error: GONE});
  put('102/browser-use/1', 'judged.json', [{question: 'Name', value: 'A', verdict: 'right'}]);
  const scored = scoreRound(pool, {rows: true}); assert.equal(scored.tools.extension.score, 100);
  assert.match(noteText(noteOf(scored, {round: 'fixed', missingForms: readFailures(pool, 'extension').byForm}), null, null), /🚫 102: did not run \(the job was taken down/);
});
