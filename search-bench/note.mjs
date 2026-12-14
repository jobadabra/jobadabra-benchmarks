// The one Telegram message a scheduled search round ends with (owner, 27 Oct 2026: "I want job search benchmarks to run on the CI and me
// getting telegram notifications"; "every 3 days"). Relevant jobs (right role AND in place) per tool, ours per persona, each against the
// previous run and the 27 Oct baseline round. Only counts, tool names and the made-up personas' title and city: no job, no URL.
// Usage: node search-bench/note.mjs <work dir> --round YYYY-MM-DD [--build abc1234] [--baseline search-bench/results/2026-10-27]
//          [--last <dir of earlier notes>] [--out note.json] [--url <run url>]
// Telegram: $CI_ALERTS_TELEGRAM_BOT_TOKEN and $CI_ALERTS_TELEGRAM_CHAT_ID (the Engineering bot, owner 12 Nov 2026); unset: printed only, and a failure in GitHub Actions. Guard: test/search-note.test.mjs.
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
import {NAME} from './tools.mjs';
import {CHIP, adminLink, delta, esc, link} from '../lib/telegram.mjs'; import {sendNote} from '../lib/telegram.mjs';

const rj = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const key = row => [row.title, row.company, row.location].map(part => (part || '').trim().toLowerCase()).join('|');
const relevant = row => row.role === 'yes' && row.place === 'yes';

/** rowsByPersona: {N: judged rows of persona N} (judge.py's rows) -> {round, build, tools: {tool: {relevant, found}}, personas: {N: {label, relevant, found}}} (personas: ours only) */
export function noteOf(rowsByPersona, {round = '', build = '', tiers = '', engines = {}, labels = {}, missing = [], notServed = [], rivalsOff = false} = {}) {
  const tools = {}, personas = {};
  for (const [n, rows] of Object.entries(rowsByPersona)) {
    for (const row of rows) { const t = (tools[row.tool] ||= {relevant: 0, found: 0}); t.found++; if (relevant(row)) t.relevant++; }
    const ours = rows.filter(row => row.tool === 'ours');
    personas[n] = {label: labels[n] || `Persona ${n}`, relevant: ours.filter(relevant).length, found: ours.length};
  }
  tools.ours ||= {relevant: 0, found: 0};
  return {round, build, ...(tiers ? {tiers} : {}), ...(Object.keys(engines).length ? {engines} : {}), tools, personas, ...(rivalsOff ? {rivalsOff} : {})};
}

/** Reads judged<N>.json (a work dir) or persona-<N>.json (a results/<round> dir) into {N: rows}. */
export function readRound(dir) {
  const out = {};
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) { const m = f.match(/^(?:judged|persona-)(\d+)\.json$/); if (m) out[m[1]] = rj(path.join(dir, f))?.rows || []; }
  return out;
}

/**
 * Which answers the broker marked as its paid lane's (13 Nov 2026, sa for the owner): judge batches from judged<N>.json `paid_calls` and `paid_usd` (the broker's top-level `paid` and `usd`), ours' calls from the relay lines of work/ours/p<N>.log.
 * Read defensively: a missing field or file is "not paid"; a relay line counts only with the words `paid yes` or `paid true`, its cost from a `usd <number>` pair on the same line when there is one.
 * @returns {string[]} labels like "ours p8 (12 calls, $0.4100)", "judge p3 (2 batches, $0.0600)"
 */
export function paidOf(work) {
  const out = [];
  for (const f of fs.existsSync(work) ? fs.readdirSync(work) : []) {
    const m = f.match(/^judged(\d+)\.json$/), n = m && rj(path.join(work, f))?.paid_calls;
    if (m && n > 0) out.push(`judge p${m[1]} (${n} ${n === 1 ? 'batch' : 'batches'}, $${(Number(rj(path.join(work, f)).paid_usd) || 0).toFixed(4)})`);
  }
  const dir = path.join(work, 'ours');
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const m = f.match(/^p(\d+)\.log$/), paidLines = m ? fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(l => l.startsWith('relay: ') && /\bpaid (yes|true)\b/.test(l)) : [];
    if (paidLines.length) out.push(`ours p${m[1]} (${paidLines.length} calls, $${paidLines.reduce((sum, l) => sum + (Number((l.match(/\busd ([0-9.]+)/) || [])[1]) || 0), 0).toFixed(4)})`);
  }
  return out.sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
}

/**
 * How many of ours' AI calls each engine answered, from the relay lines of work/ours/p<N>.log (`engine <name>`, written by the product's relay for an answered call).
 * Why (14 Nov 2026, owner: "first try claude plan, then try codex plan"): ours may now be answered by Codex when the Claude plan is out, and such a round is not like-for-like with the Claude-only rounds; the note and the stored round say how many calls each engine took.
 * @returns {Record<string, number>} e.g. {claude: 310, codex: 42}; {} when no log names an engine
 */
export function enginesOf(work) {
  const out = {}, dir = path.join(work, 'ours');
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (!/^p\d+\.log$/.test(f)) continue;
    for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const m = line.startsWith('relay: ') && line.match(/ engine ([a-z-]+)/); if (m) out[m[1]] = (out[m[1]] || 0) + 1; }
  }
  return out;
}

const SWING = 0.2;   // a round under 80% of the usual number is a fall; less is the search's own swing
/**
 * Earlier notes, newest last -> {middle, low, high} of ours over the last 6 rounds that ran the same way (rivals' sources off, something found), or null with fewer than 3.
 * Why (15 Dec 2026, round 49036657241, "369, ▼63 vs the previous run 432" read as an error): each round is one search per person, and which boards a first search reads is found on the web anew
 * each time, so ours moves by 50-100 jobs on an unchanged search (21 Nov - 12 Dec: 303-432). One round against one round is noise; the middle of the last 6 is not.
 */
export function usualOf(notes) {
  const n = notes.filter(note => note?.rivalsOff && note.tools?.ours?.relevant > 0).slice(-6).map(note => note.tools.ours.relevant).sort((a, b) => a - b);
  return n.length < 3 ? null : {middle: Math.round((n[(n.length - 1) >> 1] + n[n.length >> 1]) / 2), low: n[0], high: n.at(-1)};
}

/**
 * note, baseline and last (notes or null), {missing: ["ours p3"], notServed, url, usual (usualOf)} -> the message, Telegram HTML.
 * Why (12 Nov 2026, owner: "Not very clear to me"; the shape of the form note, chosen via AskUserQuestion, "Yes, this shape"): a verdict line, one line with every tool's number,
 * the searches that found nothing and the biggest moves, and what to know (failed jobs, rivals without data); the per-search table and the build lines are gone.
 */
export function noteText(note, baseline, last, {missing = [], notServed = [], url = '', paid = [], usual = null} = {}) {
  // Why (12 Nov 2026, owner's Telegram screenshot: "ours 0 relevant of 0 shown, ▼108 vs the previous run 108" after the judge failed on all 10 people): no verdicts is not a 0. Say the judge failed, nothing else.
  if (!Object.keys(note.personas).length && missing.some(m => m.startsWith('judge '))) return [`${CHIP.bad} <b>Job search round not judged</b>: the judge failed, so this round has no numbers`, `⚠️ <b>Missing</b> (a job failed, not a 0): ${esc(missing.join(', '))}`, ...(url ? [link(url)] : [])].join('\n');
  const ours = note.tools.ours, searches = Object.keys(note.personas).length, empty = Object.entries(note.personas).filter(([, p]) => p.relevant === 0);
  // Why (27 Oct 2026, gitar-bot, #9): "ours" runs with the rivals' sources off; the baseline and the notes saved before ran with everything on, so ours is compared only with a reference that has rivalsOff.
  const same = ref => ref?.rivalsOff ? ref.tools.ours : undefined;
  const vs = (ref, label) => { const r = same(ref)?.relevant; return r === undefined ? '' : `${delta(note.tools.ours.relevant, r, 0)} vs ${label} ${r}`; };
  const ref = same(last) ? last : same(baseline) ? baseline : null, down = usual ? ours.relevant < usual.middle * (1 - SWING) : ref && ours.relevant < ref.tools.ours.relevant;   // 🟡: under the usual number by more than its swing; with too few rounds, down against the nearest reference that ran the same way
  const chip = missing.length || ours.relevant === 0 ? CHIP.bad : down ? CHIP.warn : CHIP.good;
  const versus = ref ? `, ${vs(ref, ref === last ? 'the previous run' : 'baseline')}` : '';
  const lines = [`${chip} <b>Job search: ours ${ours.relevant} relevant of ${ours.found} shown</b>${versus}`];
  const rivals = Object.entries(note.tools).filter(([t]) => t !== 'ours').sort((a, b) => b[1].relevant - a[1].relevant);
  lines.push(`🏁 ${[`Ours ${ours.relevant}`, ...rivals.map(([t, s]) => `${esc(NAME[t] || t)} ${s.relevant}`)].join(' · ')}`);
  const moves = Object.entries(note.personas).map(([n, p]) => [p, ref?.personas?.[n]?.relevant == null ? 0 : p.relevant - ref.personas[n].relevant]).filter(([, d]) => d)   // the verdict line's reference (Gitar on #24)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map(([p, d]) => `${d > 0 ? '▲' : '▼'} ${esc(p.label)} ${d > 0 ? '+' : '−'}${Math.abs(d)}`);
  lines.push(empty.length ? `⚠️ ${empty.length} of ${searches} searches found nothing: ${empty.slice(0, 4).map(([, p]) => esc(p.label)).join('; ')}${empty.length > 4 ? ' …' : ''}` : `✅ ${searches === 1 ? 'the search' : `all ${searches} searches`} found something`);
  if (moves.length) lines.push(`📈 ${moves.join('; ')}`);
  const info = [];
  if (usual) info.push(`${down ? 'a real fall, under' : ours.relevant > usual.middle * (1 + SWING) ? 'above' : 'within'} the usual swing (last rounds ${usual.low}–${usual.high}, middle ${usual.middle})`);
  if (!ref) info.push(`no earlier run with the rivals' sources off yet`);
  if (notServed.length) info.push(`no data from the rivals for: ${esc(notServed.join(', '))} (not a failure, not a 0)`);
  if (info.length) lines.push(`ℹ️ ${info.join('; ')}`);
  const answered = Object.entries(note.engines || {}).sort((a, b) => b[1] - a[1]);
  // Why (14 Nov 2026, owner: Claude plan first, then the Codex plan): said only when another engine than Claude answered, so a Claude-only round reads as before
  if (answered.some(([engine]) => engine !== 'claude')) lines.push(`🤖 <b>Mixed AI</b> (not like-for-like with the Claude-only rounds): ${esc(answered.map(([engine, calls]) => `${engine} ${calls} calls`).join(' · '))}`);
  if (paid.length) lines.push(`💳 <b>Paid lane</b> (the broker's paid answers, not the plan; a mixed round): ${esc(paid.join('; '))}`);
  if (missing.length) lines.push(`⚠️ <b>Missing</b> (a job failed, not a 0): ${esc(missing.join(', '))}`);
  const review = [link(url), adminLink('search', note.round)].filter(Boolean).join(' · ');   // the owner reads the round in Admin first, then publishes it from there
  if (review) lines.push(review);
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const work = process.argv[2], arg = n => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : ''; };
  const personas = rj(path.join(import.meta.dirname, 'personas.json')).personas;
  const labels = Object.fromEntries(personas.map((p, i) => [i + 1, `${p.title} · ${p.city}`]));
  const missingNow = rj(path.join(work, 'missing.json')) || [], notServedNow = rj(path.join(work, 'notserved.json')) || [];
  const note = noteOf(readRound(work), {round: arg('round'), build: arg('build'), tiers: arg('tiers') || '', engines: enginesOf(work), labels, missing: missingNow, notServed: notServedNow, rivalsOff: true});
  const baseline = arg('baseline') ? noteOf(readRound(arg('baseline')), {labels}) : null;
  const lastDir = arg('last'), lastFile = lastDir && fs.existsSync(lastDir) ? fs.readdirSync(lastDir).filter(f => f.endsWith('.json')).sort().at(-1) : '';
  const last = lastFile ? rj(path.join(lastDir, lastFile)) : null;
  const usual = usualOf(lastFile ? fs.readdirSync(lastDir).filter(f => f.endsWith('.json')).sort().map(f => rj(path.join(lastDir, f))) : []);
  const unjudged = personas.map((_, i) => i + 1).filter(n => !fs.existsSync(path.join(work, `judged${n}.json`))).map(n => `judge p${n}`);
  const text = noteText(note, baseline, last, {missing: [...missingNow, ...unjudged], notServed: notServedNow, url: arg('url'), paid: paidOf(work), usual});
  // Why (12 Nov 2026): a round the judge did not finish is never the "previous run" of the next one; run 43297527466 saved an all-zero note that the next real round would have been compared with.
  if (arg('out') && unjudged.length) console.log(`note not saved: ${unjudged.length} persona(s) have no verdicts`);
  else if (arg('out')) { fs.mkdirSync(path.dirname(arg('out')), {recursive: true}); fs.writeFileSync(arg('out'), JSON.stringify(note, null, 1) + '\n'); }
  console.log(text);
  await sendNote(text, process.env, fetch, 'search-benchmark-note');
}
