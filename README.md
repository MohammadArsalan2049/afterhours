# AfterHours

> WeMakeDevs Night Shift (17–23 Dec 2026) · Team **404 Sleep Not Found**
> Mohammad Arsalan Mohammad Rafi · Shivangi Kulkarni · Samruddhi Pokharne

AI agents that do a boring dev chore overnight, unsupervised — and the work
holds up in the morning.

**Core — Sonar Debt Night Janitor:** Omega agents read the SonarQube Cloud
issue queue, triage it, hand every code fix to Tirion, verify with tests +
diff guard + Sonar PR quality gate, and merge only when the gate is green.
A morning report tells the honest story, including failures.

Per architecture review on 19 Dec, the PR Babysitter and Flaky Test Hunter
modules are **skipped** — core polish first. PR-gate polling already covers
the useful part of babysitting.

> **Omega is the runtime, visibly:** Omega's `defineWorkflow` graph
> (Scout → Triage → Janitor → Reporter) orchestrates the live run;
> Scout reads SonarQube itself, Triage's ranking **changes the queue
> order the Janitor actually processes** (see
> `reports/triage-mock-shakedown-19dec.md` and
> `runs/mock-shakedown-19dec.omega-trace.json`), and checkpoints resume
> the workflow after a kill. Honest limit: Future AGI Observe hosted
> tracing was **not enabled** (no Future AGI account/keys), so no
> hosted dashboard traces are claimed — local trace + hash-chained log
> are the evidence. See `docs/omega-visibility-and-quota.md`.

> **Sonar trend (target, API-pulled): 32 → 31 → 27 → 26 → 25 → 22 open**
> (baseline → PR test → shakedown → supervised fix → hard calibration →
> mock shakedown). Target gate red is expected until the queue clears;
> this repo's gate is green, 0 open. Proof: `docs/sonar-proof.md`.
>
> **Rehearsal vs official:** shakedown, calibration and mock shakedown
> are **rehearsals** — evidence of capability, never presented as the
> official ≥6 h unattended run (planned 20 Dec 19:00 IST, log kept
> distinct).

## How it works

Omega `defineWorkflow`: input → **Scout** (reads SonarQube public API itself)
→ **Triage** (model ranking via Tirion headless in live mode; deterministic,
clearly labelled, in dry-run) → **Janitor** (one issue at a time → Tirion
headless fix → diff guard → tests, rerun once → PR → Sonar PR gate poll →
merge only on OK, else close + needs-human) → **Reporter** (morning report).

Checkpoint after every issue (atomic tmp+fsync+rename); kill it mid-job,
restart, it resumes without redoing finished work. Run log is append-only,
fsynced, hash-chained (each line carries `prevHash` + `hash`), with
heartbeats. Single-instance lock, per-Tirion-call hard timeout (process-group
kill), 429/quota backoff with jitter, ~12 min pacing, daemon re-poll/idle
until the configured duration ends.

## Seeded target disclosure (plain)

The overnight queue lives in a separate repo,
[`afterhours-target`](https://github.com/MohammadArsalan2049/afterhours-target).
**That legacy code was written to contain realistic Sonar-detectable
flaws** — weak hashes, `eval`-style dynamic execution, ReDoS-prone
regexes, unsafe temp/PATH handling, pseudorandom tokens — so there is a
real queue to work overnight. **The Sonar issues themselves are real:**
SonarQube Cloud genuinely detects them on the pushed code (32 open
vulnerabilities, gate red — baseline in `docs/sonar-proof.md`), with real
rule keys, and every fix must be a real code change that keeps the
target's behaviour tests green and passes the Sonar PR quality gate.
Nothing about the detection, the gate, or the fixes is faked; what is
seeded is the flawed legacy code itself, and it is disclosed here, in the
target README, and in the demo. A local `target-seed/sample-app/` fixture
also exists for dry rehearsals, labelled `fixture-local` in logs and
never used in the official run.

## AI tools used (honest list, with exceptions)

Full commit-by-commit audit: `docs/authorship-audit.md`. Note that every
commit shows Arsalan's GitHub account as author because pushes go through
it — attribution below is from commit messages and project docs, not the
git author field.

- **Tirion** (Sonar) — **main builder / coding agent**. Post-core `src/`
  fixes and wiring are written by Tirion headless (`tirion --prompt`),
  including fixes to this repo's own Sonar issues, and every fix in the
  overnight run goes through Tirion. It also expanded the seeded target.
- **Exception — initial scaffold/core:** the first core commit (`71932e3`,
  scout/janitor/verifier/report) was built by **Muse** on 19 Dec 2026,
  before Tirion took over `src/`. An earlier version of this README
  claimed every `src/` change was Tirion's; that was wrong for the core
  commit and is corrected here.
- **Muse** — orchestration, config files, tests, docs, evidence, this
  audit, and manual git operations (repo creation, chunked pushes, moving
  the target copy out) via the GitHub connector under Arsalan's account.
- **Omega** (Future AGI, `@future-agi/omega-*` 1.4.2) — agent workflow
  runtime the agents run on.
- **Gemini Flash-Lite** (free tier) — model behind Tirion; key lives only in
  Tirion's protected credential store, never in this repo.
- **Claude** — architecture review only (19 Dec review + second review,
  both done); writes no code, makes no commits.
- **SonarQube Cloud** — issue queue + quality gate = merge gate. Gate is
  never weakened; diff guard rejects `NOSONAR`, Sonar/gate config edits,
  test deletions/skips and oversized diffs.

## Run disclosure (honest, all attempts)

Demo: https://youtu.be/lMA5eXHPhUk

- Attempt 1 (`official-20dec`, 20 Dec): aborted about 16 minutes in,
  cause unconfirmed, consistent with an external kill / memory pressure.
  0 PRs merged, 1 needs-human. Log archived in the repo.
- 21 Dec relaunches: two short aborted starts (Gemini DNS via missing
  proxy env, then an expired proxy falling back to a fixture queue —
  stopped immediately, never counted as official), then
  `official-21dec-c` on a cloud VM. The VM was replaced roughly hourly,
  so that run resumed many times with gaps; its wall-clock span is NOT
  claimed as 6 consecutive active hours. It did merge PR #25 (target
  Sonar queue 21 → 19) and is kept as crash-resume evidence.
- Clean run (`official-22dec-laptop`, 22 Dec): same frozen v1.1.1 code,
  run on a laptop instead. 6.72 hours unattended, hash chain valid,
  19 issues triaged, 0 fixed, 19 needs-human with reasons, 0 queued.
  Log, supervisor log, Omega trace and morning report are in `runs/`
  and `reports/`. Nothing in the generated log/report was hand-edited.
- Rerun (`official-23dec-laptop`, 23 Dec): v1.1.3 with one-screen
  summary built into the Reporter and diff-guard feedback retry.
  6.61 hours unattended, hash chain valid (243 lines), no resumes,
  19 triaged, 0 fixed, 19 needs-human, target gate ERROR by design,
  afterhours gate OK. Log/report in `runs/` and `reports/`, generated
  by the run, not hand-edited. The >=6h unattended evidence is the
  22 Dec and 23 Dec laptop runs; the only official-window merge is
  PR #25 from the VM run.

## Status (19 Dec 2026, after shakedown + context optimization)

> **Target gate red is expected** — `afterhours-target` is seeded with
> realistic flaws (disclosed below); its Sonar gate starts red and the
> janitor turns it green issue by issue. **This repo's gate is green.**
> **Branch protection IS enabled** on `afterhours-target` main: pull
> request required, required status check **SonarCloud Code Analysis**,
> **no bypass** (including admins) — merges cannot skip the gate.

- **Shakedown done:** 3 merged PRs (#6, #9, #10), 3 needs-human honestly
  handled, kill/resume proven, target 31 → 27 open.
- **Context optimization done** (judge review,
  `docs/claude-judge-review-19dec.md`): isolated single-file Tirion
  workspace, ≤6 model requests/fix, exit-75 salvage without redo,
  budget guard (80% daily cap computes pace), easy-family queue order,
  family defer (3-slot cooldown, retries — not permanent) + circuit breaker, RPD request counting with 400/500 guard, idempotent PR reuse, Omega trace
  (`runs/<runId>.omega-trace.json`, `reports/triage-<runId>.md`).
- **Supervised fix:** PR #15 merged, **65,342 input tokens** (shakedown
  was ~799k/merged incl. retries), target 27 → 26 open, gate OK/0 here.
- **Hard-family calibration:** S5852 (ReDoS regex, auth.js:110) fixed
  correctly in 1 attempt, PR #17 merged, **34,660 input tokens**,
  target 26 → 25 open. Hard families are not more expensive under
  isolated context; S4790 weak-hash fixes may still park needs-human
  because target tests assert old hash lengths (32/40) and test edits
  are diff-guard-rejected — honest failure, not a silent pass.
- **Official run config:** start ~19:00 IST 20 Dec, `--live --omega
  --pace-ms 720000 --duration-ms 23400000`; budget guard slows pace if
  measured cost requires it (65k/fix → ~15 min pace spans 6 h within
  80% of the self-imposed 2M token budget guard — our guard, not a
  Google quota; see `docs/omega-visibility-and-quota.md`); max 2
  attempts/issue, ≤6 model requests/fix so ≤~150 requests/run vs
  ~500 RPD free tier; freeze checklist in
  `docs/pre-run-freeze-checklist.md`. Tests 52/52, target 72/72.
  RPD resets midnight Pacific = 13:30 IST 20 Dec; exactly one
  supervised smoke fix right after reset proves the frozen tag live,
  then no Gemini spend until the 19:00 official start (run shares
  that day's pool; see `docs/preflight-rollback-smoke-plan.md`).
- **Omega visibility:** Omega runs locally via `@future-agi/omega-core`
  1.4.2; run history is the local checkpoint, JSONL log,
  `runs/*.omega-trace.json` and morning report. Future AGI Observe
  tracing is supported by the SDK but was not enabled for this run
  (no Future AGI account/keys), so no hosted dashboard traces are
  claimed. An Omega diff-review step exists behind `--diff-review`
  but ships **OFF** for the official run: its live end-to-end gate
  was not met before quota exhaustion (planted tests 6/6 + fail-open
  pass; see `docs/omega-reviewer-gate.md`).

- **Target repo done:** `afterhours-target` is its own repo + SonarQube
  project (`MohammadArsalan2049_afterhours-target`), gate **red (ERROR)**,
  **32 open at baseline, 22 open after rehearsals** (see trend above).
  Baseline pulled from the public API:
  `docs/sonar-proof.md` + `reports/sonar-baseline-19dec.json`.
- **This repo:** SonarQube project `MohammadArsalan2049_afterhours`,
  automatic analysis, **quality gate PASSED, 0 open issues**, 1128 NCLOC
  (same baseline pull).
- **Second review done** (`docs/claude-second-review-19dec.md`):
  shakedown is a **conditional GO** — one supervised live PR end-to-end
  first, confirm Sonar actually analyses PRs under automatic analysis and
  that the gate evaluates the fixed file; official ≥6h run is **NO-GO
  until a clean shakedown with ≥3 merged fixes**.
- Tests: 52/52 (core, hardening, diff guard/review, triage, scrub, cooldown, RPD guard); seeded target 72/72;
  behaviour tests in `afterhours-target/test/app.test.js`.
- Dry-run + kill/resume rehearsals done with real logs in `runs/`
  (labelled rehearsals, never presented as the official run).
- **Mock shakedown (rehearsal):** Omega live, 3/3 merged (PR #18/#19/#20,
  all S4036), 161,426 input tokens (~53.8k/merged), exit-75 salvage
  proven live, target 25 → 22 open. **Official ≥6 h run not yet done.**
  No faked logs, ever.
- **Expected outcome, honestly:** of the 22 issues left after
  rehearsals (mostly hard families S5852/S5443/S4790/S1523), expect
  **8–14 merges** in the official run; the rest park as
  **needs-human** with rule/attempts/reason/next-step in the morning
  report. That is a forecast, not a promise — the morning report
  will state the real numbers.

## Incident: our own gate went red, then green again

AfterHours' own Sonar gate has already failed once and been fixed without
weakening anything. From the Sonar analysis history: the gate went
**Red at `b5ece93`** (18 Dec 21:53 UTC, "Duplicated Lines (%) on New Code
> 3") while a standalone copy of the seeded target still lived inside this
  repo, stayed red through the wiring commits, and returned to **Green at
  `1f6fd35`** (19 Dec 00:24 UTC) as that copy was moved out into the
  separate `afterhours-target` repo. Separately, Tirion fixed this repo's
  own flagged issues (`bcb9a29` S8786 regexes, `6a60c4f` crypto jitter /
  absolute exec paths / dedupe). Current state: gate passed, 0 open
  issues. The target repo's gate is red on purpose (seeded flaws, above);
  the janitor's job is to turn it green by fixing issues, never by
  loosening the gate.

## What failed / what happens then

- **Diff guard rejects a fix** (`NOSONAR`, Sonar/gate/CI config edits,
  test edits/skips/deletions, oversized diff, non-whitelisted rule): the
  issue parks as **needs-human** with the rejection reasons logged; no PR
  is merged from a rejected diff.
- **Tests fail after a fix:** verifier reruns once (flake guard); still
  failing counts as a failed attempt. Max 2 attempts per issue, then
  needs-human — the loop moves on instead of grinding one issue all night.
- **Sonar PR gate not OK** (red or timeout): PR is closed, not merged,
  issue parks as needs-human. Merge only ever happens on gate OK.
- **Tirion/provider error or quota (429):** the worker reports
  retry-later, the janitor backs off with jitter; a token limiter
  (250k TPM, 30% headroom, rolling 60s window) logs explicit
  `quota_wait` and waits instead of failing. ~12 min pacing between fixes keeps the free-tier token budget
  (TPM is the binding limit) from being blown in the first hour.
- **Crash / kill mid-issue:** checkpoint after every issue (atomic
  tmp+fsync+rename); restart resumes and never redoes finished work.
  Single-instance lock stops two janitors running at once.
- **Needs-human queue:** unfinished issues end with status + reason in
  checkpoint/morning report and are filed as GitHub issues (rule,
  attempts, diff-guard/gate reason) when a GitHub client is wired;
  filing is once-only across resumes.
- **Any human touch inside the official window restarts the unattended
  clock.** Branch protection requiring the Sonar check (no admin bypass)
  is set before the window, never adjusted mid-run to unblock a merge
  (see `docs/branch-protection.md`).

## Run it

```bash
# prerequisites: Node >= 22.18, Git, Tirion CLI installed + model key in
# Tirion protected store (tirion auth set google)
npm install
npm run doctor        # node/git/tirion/omega/sonar/key/queue check
npm test              # 52 tests incl. kill/resume, diff guard, PR gate, triage, scrub canary
npm run scout         # ranked fixture queue (labelled)
npm run night         # dry-run night (checkpoint + runs/*.jsonl)
npm run night:omega   # same inside Omega workflow (scout→triage→janitor→report)
npm run report        # morning report from latest checkpoint+log
# live (only after review go-ahead):
node src/cli.js night --live --pace-ms 720000 --duration-ms 23400000
```

## Verifying a run log

Each `runs/<id>.jsonl` line is timestamped JSON with `prevHash`/`hash`
(SHA-256 chain). Verify with `verifyLogChain` from `src/core/state.js`, and
cross-check timestamps against GitHub commit/PR times and SonarQube analysis
times. Checkpoint: `runs/<id>.checkpoint.json`. Morning report:
`reports/<id>-morning-report.md`.

## Submission evidence

- SonarQube Cloud: https://sonarcloud.io/summary/overall?id=MohammadArsalan2049_afterhours&branch=main
  and target https://sonarcloud.io/summary/overall?id=MohammadArsalan2049_afterhours-target&branch=main
- Sonar before/after proof: `docs/sonar-proof.md` (baseline
  `reports/sonar-baseline-19dec.json`, exact API URLs to re-pull)
- Authorship audit: `docs/authorship-audit.md` · Branch protection:
  `docs/branch-protection.md` · Demo script: `docs/demo-script.md`
- Run logs: `runs/` · Morning reports: `reports/`
- Demo video (≤3 min): fallback cut script, captions, voiceover and
  title/disclosure/end cards ready (`docs/demo-fallback-cut.md`,
  `docs/demo-fallback-captions.srt`, `docs/demo-voiceover.txt`,
  `docs/demo-assets/`), pending recording; official footage swaps
  in after the run
- Feedback form draft (Tirion + Omega): `docs/feedback-form-draft.md`
- Observe prep (not enabled, no account/keys): `docs/observe-setup-prep.md`

## Licence

MIT — see LICENSE

Judge fast path: `docs/judge-fast-path.md` · Verify: `node scripts/verify-run.mjs runs/<runId>.jsonl` · Eval: `node scripts/eval-run.mjs <runId>`
