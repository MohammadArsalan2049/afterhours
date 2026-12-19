# Pre-run freeze checklist — official run ~19:00 IST 20 Dec 2026

Freeze = no manual repo work after the clock starts; any touch restarts
the 6-hour unattended window.

- [ ] Secret scan clean (no token/key in repo, logs, checkpoints; scrub
      canary test green)
- [ ] Checkpoint scrub verified (`tests/second-review.test.js` canary)
- [ ] Authorship audit current (`docs/authorship-audit.md`)
- [ ] README current: branch protection enabled, target gate red expected,
      seeded disclosure, AI tools honest list, run config/pace
- [ ] afterhours Sonar gate OK / 0 open; target open count recorded
      (`docs/sonar-proof.md`)
- [ ] Supervised test fix ≤150k input tokens/attempt (or budget spans 6 h)
- [ ] Pace from budget guard logged (`budget.guard`); attempt cap set
- [ ] Token scoped to the two repos only, expiry after submission;
      delete token + rotate Gemini key after the hackathon
- [ ] Laptop/demo copy ready; demo script (`docs/demo-script.md`)
- [ ] Arsalan go-ahead received ("ask me before run")
- [ ] Start: `node src/cli.js night --live --omega --pace-ms 720000
      --duration-ms 21600000 --run-id official-20dec`
- [ ] Do not touch for ≥6 h; verify after: hash chain, GitHub PR times,
      Sonar analysis times, morning report
- [ ] `chmod go-w ~` verified (Tirion refuses otherwise — bit us in
      calibration, 0 tokens, false needs-human)
- [ ] No Gemini spend 20 Dec after 13:30 IST before run (RPD pool)
