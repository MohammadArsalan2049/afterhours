# AfterHours

> WeMakeDevs Night Shift (17–23 Dec 2026) · Team **404 Sleep Not Found**
> Arsalan · Shivangi Kulkarni · Samruddhi Pokharne

AI agents that do a boring dev chore overnight, unsupervised — and the work
holds up in the morning.

**Core — Sonar Debt Night Janitor:** Omega agents read the SonarQube issue
queue, hand every fix to Tirion, verify with tests + re-scan, and merge only
when the quality gate is green. Morning report tells the honest story.

**Modules (after core end-to-end):** PR Babysitter (keeps PRs green) ·
Flaky Test Hunter (reruns, isolates, patches flaky tests).

## How it works
Scout → Fixer (Tirion headless) → Verifier (tests/coverage/gate) → Reporter.
Checkpoint after every issue; kill it mid-job, restart, it resumes the same
issue without redoing finished work. See `docs/architecture.md`.

## Tools
- **Tirion** (Sonar) — main builder / coding agent, headless `tirion --prompt`
- **Omega** (Future AGI) — agent workflow runtime, checkpoint/resume
- **SonarQube Cloud** — issue queue + quality gate = merge gate
- Other AI tools used honestly: Muse (planning/scaffold), Claude (support:
  architecture, hard bugs, review — limited tokens)

## Status (19 Dec 2026)
Working locally, dry-run: deterministic Scout (25 seeded issues in
`target-seed/sample-app/`, disclosed), checkpoint/resume per issue,
timestamped JSONL run log + heartbeat, Verifier (target tests + gate rule),
Reporter, Tirion worker with dry-run plan mode, and a real Omega
`defineWorkflow` graph (scout → janitor → report) that runs end-to-end with
zero model quota. Dry-run claims **nothing fixed**.
Not live yet: Tirion CLI + model key (Gemini Flash-Lite planned), SonarQube
Cloud project/gate, and the genuine 6h unattended run. No faked logs, ever.

## Run it
```bash
# prerequisites: Node >= 22.18, Git >= 2.42
cp .env.example .env   # fill SonarQube + model keys, never commit .env
npm install            # pinned @future-agi/omega-* 1.4.2
npm run doctor         # node/git/tirion/sonar/key/queue check
npm test               # core tests incl. kill/resume
npm run scout          # ranked seeded queue
npm run night          # dry-run night (checkpoint + runs/*.jsonl)
npm run night:omega    # same loop inside the Omega workflow
npm run report         # morning report from latest checkpoint+log
# live (needs GEMINI_API_KEY + Tirion installed):
node src/cli.js night --live --pace-ms 600000   # paced for the 6h run
```

## Submission evidence
- SonarQube Cloud project: <LINK — gate Passed on main>
- 6h+ unattended run log: `runs/`
- Demo video (≤3 min): <LINK>
- Morning report sample: `reports/`

## Licence
MIT — see LICENSE
