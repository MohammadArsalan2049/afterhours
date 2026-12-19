# Demo evidence pack — fallback (recordable tonight, no fake footage)

Use if official run fails; label shakedown/calibration footage as such.
Recordable cut: `docs/demo-fallback-cut.md` + captions `docs/demo-fallback-captions.srt`; script: `docs/demo-script.md` (2:40). All artefacts real, traceable.

## Shots in order
1. Disclosure caption (first 20s): seeded legacy target, Sonar issues real.
   Source: both READMEs + `docs/sonar-proof.md` baseline 32 open.
2. Omega trace: `runs/shakedown-19dec-b.omega-trace.json` +
   `reports/triage-shakedown-19dec-b.md` (scout → triage → final order).
   Honest line: local trace, no Future AGI Observe claimed
   (`docs/omega-visibility-and-quota.md`).
3. Green chain: PR #15 (65,342 tokens) and hard-family PR #17 S5852
   (34,660 tokens) — diff, Sonar check green, merge.
   https://github.com/MohammadArsalan2049/afterhours-target/pull/15
   https://github.com/MohammadArsalan2049/afterhours-target/pull/17
4. Red handled: PR #7 gate ERROR closed + needs-human issue #8;
   rehearsal PR #2 + issue #3.
5. Kill/resume: `runs/killresume-19dec.jsonl` + morning report,
   labelled rehearsal.
6. Sonar count drop from API: 32 → 31 → 27 → 26 → 25 → 22 (mock shakedown PR #18/#19/#20)
   (`docs/sonar-proof.md`, timestamps + revisions).
7. Hash-chained logs: `runs/shakedown-19dec-b.jsonl`,
   `runs/calibration-hard-19dec-b.jsonl`; verify command in README.
8. Morning report with per-family outcomes+cost table
   (`reports/shakedown-19dec-b-morning-report.md`, regenerated).
9. Branch protection proof: `docs/branch-protection-proof.md`.
10. PR diff spot-check: `docs/pr-diff-spotcheck.md`.

## Recording checklist
- [ ] ≤3:00, captions, disclosure visible segment 1 + close
- [ ] No secrets/tokens on screen; check tabs/scrollback
- [ ] Numbers spoken = report numbers; rehearsal labelled rehearsal
- [ ] After official run: replace shots 3/6/7/8 with official artefacts
