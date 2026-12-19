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

## AI tools used (honest list)

- **Tirion** (Sonar) — **main builder / coding agent**. Every `src/` code
  change is written by Tirion headless (`tirion --prompt`), including fixes
  to this repo's own Sonar issues.
- **Omega** (Future AGI, `@future-agi/omega-*` 1.4.2) — agent workflow
  runtime the agents run on.
- **Gemini Flash-Lite** (free tier) — model behind Tirion; key lives only in
  Tirion's protected credential store, never in this repo.
- **Claude** — architecture review only (19 Dec review + second review
  pending); writes no code.
- **Muse** — orchestration, docs, tests, evidence; writes no `src/` code.
- **SonarQube Cloud** — issue queue + quality gate = merge gate. Gate is
  never weakened; diff guard rejects `NOSONAR`, Sonar/gate config edits,
  test deletions/skips and oversized diffs.

## Status (19 Dec 2026, pre-second-review)

- SonarQube Cloud: org `mohammadarsalan2049`, project
  `MohammadArsalan2049_afterhours`, automatic analysis, **quality gate
  PASSED** on main; 1 minor issue (S4036) fixed locally by Tirion, pending
  re-scan after push.
- Tests: 21/21 core+hardening, 6/6 seeded target.
- Dry-run + kill/resume rehearsals done with real logs in `runs/`.
- **Not yet:** live shakedown and the genuine ≥6h unattended run — both wait
  for Claude's second review go-ahead. No faked logs, ever.

## Fixture / target disclosure

`target-seed/sample-app/` is a **disclosed seeded fixture** with deliberately
planted code smells for local/dry rehearsals. Fixture mode is labelled
`fixture-local` in logs and is **never** used in the official run. The
official run targets real SonarQube-reported issues. Plan: move the seeded
app to its own repo + Sonar project so Sonar genuinely flags it (see
`target-seed/TARGET-REPO-SETUP.md`); that step needs the repo owner's
authorization.

## Run it

```bash
# prerequisites: Node >= 22.18, Git, Tirion CLI installed + model key in
# Tirion protected store (tirion auth set google)
npm install
npm run doctor        # node/git/tirion/omega/sonar/key/queue check
npm test              # 21 tests incl. kill/resume, diff guard, PR gate
npm run scout         # ranked fixture queue (labelled)
npm run night         # dry-run night (checkpoint + runs/*.jsonl)
npm run night:omega   # same inside Omega workflow (scout→triage→janitor→report)
npm run report        # morning report from latest checkpoint+log
# live (only after review go-ahead):
node src/cli.js night --live --pace-ms 720000 --duration-ms 21600000
```

## Verifying a run log

Each `runs/<id>.jsonl` line is timestamped JSON with `prevHash`/`hash`
(SHA-256 chain). Verify with `verifyLogChain` from `src/core/state.js`, and
cross-check timestamps against GitHub commit/PR times and SonarQube analysis
times. Checkpoint: `runs/<id>.checkpoint.json`. Morning report:
`reports/<id>-morning-report.md`.

## Submission evidence

- SonarQube Cloud: https://sonarcloud.io/summary/overall?id=MohammadArsalan2049_afterhours&branch=main
- Run logs: `runs/` · Morning reports: `reports/`
- Demo video (≤3 min): pending recording of real runs

## Licence

MIT — see LICENSE
