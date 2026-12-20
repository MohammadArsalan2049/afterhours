# Preflight — early run, 20 Dec 2026 ~00:10 IST (zero Gemini)

Ran before freeze to catch blockers while there's still slack.
Re-run at 11:00 freeze on the tagged commit; this does not replace it.

## Result: ALL PASS (after one fix)
- `node scripts/preflight.mjs` → exit 0
  - PASS node>=22 (v24.22.1)
  - FAIL→PASS home not group/other-writable: was mode 770 (Tirion
    would refuse), fixed with `chmod go-w ~` → 750. Launcher also
    does this, but perms regress — recheck at freeze.
  - PASS tirion binary present
  - PASS github token file exists, mode 600 (contents never read)
  - PASS diff-review OFF by default
  - Sonar (public API): afterhours open=0, gate=OK;
    afterhours-target open=22 (≥18 queue preserved), gate=ERROR
    (expected — seeded target, turns green issue by issue)
- `npm test` → **52/52 pass**
- `node scripts/verify-run.mjs runs/mock-shakedown-19dec.jsonl` →
  hashChainValid=true, 31 lines, 3 fixed (rehearsal, 0.09 h span —
  not official evidence, just chain sanity)

## Still owed before/at freeze (11:00 IST)
- [ ] Tag `pre-official-20dec`, record head SHA + rollback choice
- [ ] Re-run preflight + tests + zero-token kill/resume on the tag
- [ ] Branch-protection screenshot (owner step)
- [ ] Demo fallback recording (assets ready: `docs/demo-assets/`,
      `docs/demo-voiceover.txt`, captions SRT)
- [ ] Observe: keys validated or ship OFF (`docs/observe-setup-prep.md`)
- [ ] 13:30 RPD reset → ONE smoke fix → no Gemini until 19:00
- [ ] 18:30 no-touch freeze both repos; Arsalan go-ahead; 19:00 start
      `scripts/run-official.sh` (6.5 h, diff-review OFF)

No Gemini spent, no official run started, no registration/keys.
