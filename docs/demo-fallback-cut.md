# Demo fallback cut — recordable now (≤3:00, target 2:40)

Record this **before** the official run so a bad night can't leave us
with no demo. Every shot is a real artefact; rehearsal footage is
labelled **REHEARSAL** on screen. After the official run, swap shots
6–8 for official-run footage and re-record only the voiceover numbers.
Captions: `docs/demo-fallback-captions.srt` (burn in or upload as SRT;
timings match the table below). Voiceover ≈ 330 words ≈ 2:30 at a
calm pace — do not rush.

## Pre-record setup (5 min)

- [ ] Tabs pre-opened, in shot order: target Sonar summary · triage
      report · PR #17 · PR #7 + issue #8 · morning report · this README.
- [ ] Terminal pre-cleared; **no tokens/keys/.env on screen**; check
      scrollback and notification popups; Do Not Disturb on.
- [ ] 1080p, browser zoom 110–125% so rule keys/PR numbers are legible.
- [ ] Disclosure caption (shot 1) held ≥5 s, large enough to read.

## Shot list + voiceover

| Time | Shot (exact artefact) | On-screen caption | Voiceover |
|---|---|---|---|
| 0:00–0:20 | Title card → target Sonar dashboard (gate red) https://sonarcloud.io/summary/overall?id=MohammadArsalan2049_afterhours-target&branch=main | "Disclosure: seeded legacy target — Sonar issues are real" | "Every repo has a boring chore nobody does: the Sonar issue queue. Ours is a disclosed seeded target — legacy code written with realistic flaws, so Sonar genuinely flags real issues. AfterHours works that queue overnight, unsupervised." |
| 0:20–0:55 | `reports/triage-mock-shakedown-19dec.md` + `runs/mock-shakedown-19dec.omega-trace.json` (scout → triage → final order) | "REHEARSAL · Omega triage reorders the queue" | "Omega runs the crew. Its Scout reads SonarQube itself, Triage ranks the queue — and that ranking changes the order the Janitor actually processes. No hosted dashboard is claimed; this local Omega trace is the evidence." |
| 0:55–1:30 | PR #17 diff + green Sonar check + merge https://github.com/MohammadArsalan2049/afterhours-target/pull/17 (hard S5852, 34,660 tokens); flash PR #15 (65,342) | "Tirion writes every fix · ~35–65k tokens/merge" | "Every code fix is written by Tirion, headless, one file, one rule. A diff guard rejects cheating — no NOSONAR, no gate edits, no test deletions. Tests must pass and the Sonar PR gate must be green, or nothing merges. A hard regex fix cost about thirty-five thousand tokens." |
| 1:30–1:50 | PR #7 (gate ERROR, closed) + needs-human issue #8 | "Red gate → closed, filed needs-human" | "When the gate says no, the PR is closed — never merged — and filed as needs-human with the reason. Failures are explained, not hidden." |
| 1:50–2:20 | `runs/killresume-19dec.jsonl` resume lines + hash fields; verify command from README | "REHEARSAL · kill -9 → resumed, zero redo" | "Kill it mid-job and restart: it resumes from checkpoint without redoing finished work. The log is hash-chained and timestamped — verify it yourself, and cross-check GitHub and Sonar times." |
| 2:20–2:50 | Sonar trend 32 → 22 (`docs/sonar-proof.md`) + `reports/mock-shakedown-19dec-morning-report.md` per-family table + this repo gate green | "Target 32 → 22 · AfterHours gate green, 0 open" | "Sonar's own count: thirty-two down to twenty-two across rehearsals, pulled from its API — not our counters. The morning report shows per-family outcomes and cost, failures included." |
| 2:50–3:00 | README AI-tools section + repo URLs | "Tirion builds · Omega runs · Claude reviewed only" | "Tirion built it, Omega ran it, Claude only reviewed. Boring chore done — work that holds up in the morning." |

## Honesty rules (do not break)

- Never call rehearsal footage the official run; keep REHEARSAL labels.
- Numbers spoken = numbers on screen (34,660 / 65,342 tokens; 32 → 22).
- Target gate red stated up front with the downward trend.
- No dry-run output as proof. No secrets in any frame.

## After the official run (swap-in checklist)

- [ ] Replace shots 6–8 artefacts with official log/report/Sonar pull.
- [ ] Update captions SRT numbers + 6 h window start/end times.
- [ ] Keep disclosure + red-handled + kill/resume shots as-is.
