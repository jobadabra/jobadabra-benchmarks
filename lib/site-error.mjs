// A run of ours that ended on the site's own error page did not run: the extension's site_broken end state (its fixed page state on <html data-jobpilotto-fill>,
// jobadabra extension/ladder/site-broken.js, #4584) is read at the run's end, never the page's words. Why (10 Dec 2026, owner via coordinator 27: "2 small PRs (Recommended)";
// round 48392923843, form 102 run 3: Greenhouse's "something went wrong" page, 0 fields, scored as 11 fields not reached). Guard: test/site-error.test.mjs.
import fs from 'node:fs'; import path from 'node:path';

export const SITE_ERROR = 'the site answered with an error';

// context: a browser context (or anything with pages()). -> {kind, status} when a web page carries the extension's site_broken end state, else null.
export async function siteErrorOf(context) {
  for (const page of context?.pages?.() || []) {
    if (!/^https?:/.test(page.url())) continue;
    let state = null;
    try { state = JSON.parse(await page.evaluate(() => document.documentElement?.dataset.jobpilottoFill) || 'null'); } catch { continue; }   // a closed page, or no state
    if (state?.state === 'error' && state.why === 'site_broken') return {kind: String(state.kind || ''), status: Number(state.status) || 0};
  }
  return null;
}

// dir: one run's folder. -> why the run is left out of judging (its result's site error), else ''.
export function skippedRun(dir) {
  try { const result = JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8')); return result.siteError ? String(result.error || SITE_ERROR) : ''; } catch { return ''; }
}
