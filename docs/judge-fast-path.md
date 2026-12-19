# Judge fast path (2 minutes, no setup)

1. **Gate green:** https://sonarcloud.io/summary/overall?id=MohammadArsalan2049_afterhours&branch=main
2. **Target trend 32 → 22, gate red expected:** https://sonarcloud.io/summary/overall?id=MohammadArsalan2049_afterhours-target&branch=main · proof `docs/sonar-proof.md`
3. **Merged fixes:** target PRs #15 (65k tokens), #17 (hard S5852, 35k), #18–#20 (mock rehearsal 3/3) · red handled PR #7 closed + issue #8
4. **Verify a log yourself:** `node scripts/verify-run.mjs runs/mock-shakedown-19dec.jsonl` (hash chain, span, counts; swap official log after run)
5. **Post-run eval:** `node scripts/eval-run.mjs <runId>` (per-family, tokens, requests — offline)
6. **Omega:** triage report `reports/triage-mock-shakedown-19dec.md`, trace `runs/mock-shakedown-19dec.omega-trace.json`; Observe not enabled (no account/keys — `docs/omega-visibility-and-quota.md`)
7. **Honesty:** seeded disclosure + AI-tools + rehearsal labels in README; authorship `docs/authorship-audit.md`; branch protection `docs/branch-protection-proof.md`
8. **Bot identity / cross-links:** merges are authored under Arsalan's GitHub account via scoped token `afterhours-janitor` (2 repos, contents/PR/issues, expires 26 Dec, deleted after); PR bodies carry `Issue: <Sonar key>`; needs-human issues filed on target repo; Sonar check `SonarCloud Code Analysis` required, no bypass.
