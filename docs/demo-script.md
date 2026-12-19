# Demo script — AfterHours (≤3 min, target 2:40)

Split: **20s / 40s / 60s / 40s = 160s**, leaving 20s of buffer under the
3-minute cap. Pre-record from real artefacts only. **Never present a
dry-run as proof** — rehearsal footage, if used at all, is labelled
"dry-run rehearsal" on screen; the proof shots come from the shakedown /
official run logs, PRs and SonarQube.

Disclosure is visible, not buried: the seeded-target disclosure appears
on screen in the first 20 seconds and again when the target repo is shown.

## 0:00–0:20 — Problem + disclosure (20s)

- **Shot 1 (0:00):** Title card: "AfterHours — the Sonar debt night
  janitor · Team 404 Sleep Not Found".
- **Shot 2 (0:05):** SonarQube target dashboard, gate red, 32 issues.
  On-screen caption, held ≥5s: *"Disclosure: afterhours-target is legacy
  code written to contain realistic Sonar-detectable flaws. The Sonar
  issues are real; so are the fixes."*
- **Voiceover:** "Every repo has a boring chore nobody does: the Sonar
  issue queue. Ours is a disclosed seeded target — legacy code written
  with realistic flaws, so Sonar genuinely flags 32 real issues. AfterHours
  works that queue overnight, unsupervised."

## 0:20–1:00 — How it works (40s)

- **Shot 3:** Architecture flow (README diagram/text): Omega Scout reads
  the Sonar API → Triage ranks → Janitor hands one issue at a time to
  Tirion → diff guard + tests → PR → Sonar PR gate → merge only on green.
- **Shot 4:** Terminal: `npm run doctor` output, then the run starting
  (live mode line visible), heartbeat lines ticking in the run log.
- **Shot 5:** One issue end-to-end, sped up: Sonar issue key → Tirion fix
  diff → tests pass → PR opened.
- **Voiceover:** "Omega agents read the queue and triage it. Every code
  fix is written by Tirion. A diff guard rejects cheating — no NOSONAR, no
  gate-config edits, no test deletions. Nothing merges until tests pass
  and the Sonar PR quality gate is green."

## 1:00–2:00 — Proof it held up unsupervised (60s)

- **Shot 6:** The ≥6h run log scrolling: timestamps, heartbeats,
  hash-chain fields (`prevHash`/`hash`), pacing gaps. Caption: run ID +
  start/end times. If a quota wait happened, show the logged quota
  backoff line as-is — do not stage one.
- **Shot 7:** Kill/resume: process killed mid-issue, restarted, resumes
  from checkpoint without redoing finished work (label clearly if this is
  the rehearsal clip).
- **Shot 8:** GitHub PR list from the run: merged PRs with green Sonar
  checks; one closed PR / needs-human example if there is one.
- **Shot 9:** Sonar before/after: baseline 32 issues / gate red
  (`docs/sonar-proof.md`) next to the after-run pull — issue count down,
  gate state whatever it honestly is.
- **Voiceover:** "It ran unattended for over six hours — checkpoint after
  every issue, hash-chained log you can verify, kill it and it resumes
  without redoing work. Fifteen to twenty of thirty-two fixed is a good
  night; the rest are parked needs-human with reasons, not silently
  dropped. Here's the Sonar before and after, pulled from the API."

## 2:00–2:40 — Morning report + honest close (40s)

- **Shot 10:** Morning report: fixed / skipped / needs-human counts, gate
  before→after, failed attempts listed.
- **Shot 11:** Target README disclosure again + repo URLs + "AI tools"
  section (Tirion main builder, Omega runtime, Claude review-only, Muse
  orchestration/docs/tests, initial core exception).
- **Voiceover:** "Morning report tells the honest story, failures
  included. Tirion wrote the fixes, Omega ran the crew, Claude only
  reviewed, and the seeded target is disclosed in both READMEs and here.
  That's AfterHours: boring chore done, work that holds up in the
  morning."

## Recording checklist

- [ ] Total ≤3:00 with the 20s buffer intact; captions on.
- [ ] Disclosure caption visible in segment 1 and again in segment 4.
- [ ] Every proof shot traceable: run ID, PR numbers, Sonar analysis
      dates/revisions match `docs/sonar-proof.md` re-pull.
- [ ] Dry-run/rehearsal footage labelled as such; never as official proof.
- [ ] No secrets on screen (no model key, tokens, `.env`); check terminal
      scrollback and browser tabs before recording.
- [ ] Numbers spoken = numbers in the morning report (fixed count,
      needs-human count, gate state) — update voiceover after the run,
      don't record the forecast as fact.
