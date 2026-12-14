# jobadabra-benchmarks: rules

Two benchmarks in one repo (owner, 27 Oct 2026): form filling at the root (`run.mjs`, `judge-blind.mjs`), job search in `search-bench/`.
Public page: jobadabra.top/benchmark (site repo `jobadabra-web`); the full runs stay on /admin.

- **The fair round is the one score every filling fix is judged by** (owner via 6e, 27 Oct 2026: "Yes: fixed set + weekly new set"):
  - **Fixed set:** the 6 forms of run 40440347913 (`forms-objective.json`). A form whose job was taken down is not visited and not scored (`lib/feeds.mjs`); the note names it: retire it there and add a live one. A fix is measured before/after on it, by hand on CI
    (ours alone, 3 runs, ~$0.08); it counts only if the fair score moves. Rivals' scores on it stay frozen from that day: `rounds/fixed/`
    (their judged runs and verdicts); the judge reuses those verdicts and asks only for new answers (`lib/verdict-cache.mjs`).
    `publish=fixed` puts the new runs in place of the same tool's; a side check of an OLDER build stays unpublished (the page shows ours' newest).
  - **Weekly new set** (owner, 27 Oct 2026: "All 4, 1 repeat"): 6 unseen forms drawn each week on a CI schedule, all 4 tools, one run each
    (~$0.77, ~$3.30/month under the Benchmarks key's $5 limit); same rules (never a company we tested or fixed on, nor an earlier set).
    `form-weekly.yml` (Monday 06:00 UTC): `tools/excluded.sh` + earlier weeks on the tag `weekly-picks`, ids YYWW*100+1.., then the form round.
  - **Regression check every 3 days** (owner, 27 Oct 2026, via 5b: "Weekly, ours only (Recommended)", then "I wan you to change CI job from
    weekly to every 3 days"; in 4e's window: "Both (Recommended)"): ours alone on the fixed set x3 (~$0.08, ~$0.82 a month), published as `fixed`;
    its note compares with "the previous run". A daily cron and a `when` job on days since 1970 mod 3 (cron's */3 restarts each month).
    A full round with rivals on the fixed set stays by hand.
  - **Each weekly round ends with one Telegram note** (owner: "It should send to telegram, as notification the results, and compare with a
    baseline"): ours per form vs `rounds/fixed/baseline.json` (the by-hand round of 27 Oct: ours 97%, Browser Use 87.3%) and the previous note
    (tag `weekly-picks`, notes/). Scores and counts only, never an answer or a fact. Bot: the Engineering bot, secrets CI_ALERTS_TELEGRAM_BOT_TOKEN / _CHAT_ID (owner, 12 Nov 2026: "let's move to Engineering"); both notes are Telegram HTML (`lib/telegram.mjs`), and a missing secret fails the step, never a fall back to the old BENCH_TELEGRAM_* (those can be deleted). Both notes go through the owner's Notifications switchboard first (events `form-benchmark-note`, `search-benchmark-note`; secret SELFHEAL_PUBLISH_KEY, the site's key, not BENCHMARK_PUBLISH_KEY; owner, 13 Nov 2026: "move all the messages from CI alerts"); the Engineering bot above is only the fail-open fallback.
  - Every round publishes its own scores to /admin as its last step. One score line per run: right / wrong / empty-but-answerable /
    not reached (`score-round.mjs`). A page's leftover copy of a field (an empty file box beside the uploaded CV, an empty box named like a
    filled one) is no miss, for every tool (`markTwins`, lib/holds.mjs). Each run folder of ours keeps `fill.log`: why a box stayed empty,
    the fill-summary lines only, never a value (lib/fill-log.mjs; the artifacts are public).
  - **The judge sees the job** (owner, 27 Oct 2026: "Show title + company"): each posting's title, company and place, the same for every
    tool (`--forms`); an answer may draw on the job, every claim about the applicant must be in the facts. A new judge rule applies to
    answers judged from then on: never re-judge old verdicts (it moved scores by judge noise, 27 Oct 2026).
- **Search round every 3 days** (owner, 27 Oct 2026: "I want job search benchmarks to run on the CI and me getting telegram notifications";
  "not weekly, but every 3 days"): `search-round.yml` (07:00 UTC) calls `search-ours.yml` (main, 1 search per persona) and `search-rivals.yml`
  (JobSpy, EURES, Adzuna), judges on the plan (`judge.py`), publishes (`publish.mjs`) and sends one Telegram note (`search-bench/note.mjs`:
  ours per persona vs the previous run and `search-bench/results/2026-10-27`). A failed job is named in the note, never shown as 0.
  career-ops stays by hand. $0 (plan only).
  **Our arm runs on the app's own tiers** (owner, 13 Nov 2026, asked in his pane: "Yes, switch to app tiers (Recommended)"): small Haiku 5.5, main Sonnet, through the AI broker on his plan (`tiers=app`, the default; `tiers=haiku` = every step on Haiku, a side check only).
  **Ours is measured in ONE arm: the rivals' sources off** (owner, 13 Nov 2026: "for now, the benchmarks should be without rivals and that's it", then "It doesn't make sense to have a benchmark where we include rivals in our solution"; scope confirmed in his pane: "Ours only, rivals still shown"): the former second arm "ours with every source" (`ours-all`) is removed, so a round takes about half the time. The rival tools (Jooble, JobSpy, EURES, Adzuna) still run and are shown beside it. Old rounds keep their `ours-all` rows on the site.
  **Our arm's AI order** (owner, 14 Nov 2026: "It should use broker. first try claude plan, then try codex plan. then try to Claude API Key."): `JOBADABRA_CHECK_CHAIN: claude,codex` in `search-ours.yml`, never `claude` alone (that went from the plan straight to the broker's paid key). The paid key as the third step is the broker's part (jobadabra-web); until it lands, both plans out = refused calls, and those people search again. A round where Codex answered is said as "Mixed AI" in the note, with the calls per engine: not like-for-like with the Claude-only rounds.
  The rivals use no AI and stay as they are. Rounds before 13 Nov ran ours on Haiku: not comparable; the stored note carries `tiers` so the page can mark the break (the page's chart is the site repo's job).
  Parallel (owner, 13 Nov 2026: "more parallelization"): the judge runs the 10 people at once; ours runs 2 jobs at a time per run (`max-parallel: 2`: 16 jobs at once starved the old 16-slot broker, ours 59 instead of ~150). By hand, several runs with a `personas` subset may run side by side on the 24-slot broker (10 app-tier searches at once measured clean on 13 Nov: wait p90 under 11 s, 0 non-200); a cell counts only with wait p90 under 20 s and 0 non-200, else it is rerun.
- **Otherwise by hand only, rarely** (owner, 27 Oct 2026: "trigger them manually, from time to time. Maybe once in a half a year"): every
  other workflow starts on `workflow_dispatch` (or is called by one) and nothing else. Guard: `test/workflows.test.mjs`. Exception: the org's PR checks
  (`pr-checks.yml`, the PR-description check and "All checks passed"; owner, 2 Nov 2026: the same workflow on every repo) start on `pull_request` and hold no secret.
- **Cost:** a whole round (both benchmarks) costs at most ~$3, or $0 (owner, 27 Oct 2026). Every tool on one model in the form round
  (`BENCH_MODEL`, Haiku 5.5 in the objective round); judges on the Claude plan. Measure a one-form trial before a full round.
- **Fair:** forms drawn by seed (`pick-forms.mjs`) from a list we did not make, minus every company we tested or fixed on; all tools the
  same day, 3 runs each (the weekly set: 1); the judge never sees the tool (`judge-blind.mjs`), a correction applies to the same answer for every tool.
  - **Honest draft = right** (owner via 5b, 27 Oct 2026: "Honest draft = right (Recommended)"): for a question the facts don't answer, a value
    is right when every claim is a stated fact (an openly hedged "the closest I can point to is <fact>" counts), wrong when it claims more or
    holds a drafting note ("Add: ..."); empty stays right. Each answer judged on its own, never against the pool.
  - **Judge prompt: a fixed case set** (`judge-cases.json`): a PROMPT change adds its case and replays all of them,
    `node judge-blind.mjs --cases judge-cases.json` ($0), before its PR. A verdict the big batch gets wrong goes to `rounds/fixed/corrections.json`.
  - **Same place, same AI for every contestant** (owner, 27 Oct 2026: "If using locally, then locally ours and theirs. If using CI, then CI
    ours and theirs. If using Haiku then haiku ours and theirs"): both rounds on CI. Form round: every AI contestant on Haiku 5.5 (the Benchmarks API key).
    Search round: ours on the app's own tiers (owner, 13 Nov 2026, see above), the judge on Sonnet, both through the AI broker on the owner's Claude plan; the rivals have no AI.
    No extra "as shipped" row. A local run is a side note, never the scoreboard.
    Guarded by test/workflows.test.mjs.
  - **A re-run is the whole round, same day** (27 Oct 2026): when ours must run again (a known bug fixed after the round), re-run
    every contestant of that round the same day; never one contestant alone. The earlier result stays as a labelled "before" row.
- **Safe:** never submit a live form (the guard in `lib/guard.mjs`), fake applicant only, no captcha or login wall. The Mac allows 3 visits
  a site a day (the product's site ledger): a full round runs on CI with its own one-day limit (owner's yes, 27 Oct 2026).
- **Keys:** create the API keys a benchmark needs yourself, in Claude in Chrome (owner, 27 Oct 2026), inside an account the owner is already
  signed into; a new sign-up, a password or a payment stays his. The value goes straight to the Keychain and a GitHub secret here, never
  into a message, log, file or PR.
  - How (27 Oct 2026): a key's own Copy button (or a hidden selected textarea + cmd+c) → `pbpaste` → Keychain + `gh secret set` from stdin,
    then clear the clipboard. A CLI that prints a token (`claude setup-token`) runs in a pty writing to a 600 file; read back only status
    lines, never the lines around the token: terminals wrap it, and a mask on one line printed its tail once. Wipe the file after.
  - Which: the agents' API calls use the Benchmarks workspace key ($5/month limit; owner: "a separate API Key for the benchmarks");
    the search round's ours arm and its judge go through the AI broker with the run's GitHub OIDC token, no stored secret (owner, 12 Nov 2026: "Broker, Claude plan,
    Haiku"; `id-token: write` only on those jobs, never on a rival's: test/form-round-token.test.mjs); career-ops' docs run alone uses the owner's plan token, and
    only Claude Code sees it (its scripts run as another Linux user; test/workflows).
    The plan token stays a GitHub secret for career-ops' by-hand run (owner, 27 Oct 2026: "Keep the plan token", "Keep it standing"); revoke it only if it leaks
    (claude.ai → Settings → Claude Code). It expires 27 Oct 2027.
- Tests: `node --test test/<file>.test.mjs`, one file at a time on the Mac.
- Watch a round: Monitor on `tools/watch-runs.sh <run id>...` (ends, failed jobs and steps, gh errors). Pass `product_ref` as a
  commit or a branch: the workflow resolves it once (`build` job), so a merge mid-round cannot break or split it.
