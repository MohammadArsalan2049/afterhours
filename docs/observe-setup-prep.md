# Observe setup prep — ready to execute, NOT registered, no keys

Status 20 Dec ~00:10 IST: prep only. No Future AGI account created,
no keys requested/stored, nothing enabled. Worth +3–5 Omega points
only if validated before the 11:00 IST freeze; otherwise ship OFF
with the honest README line (current state). Never half-on, never
first-enabled inside the official window.

## Why it's low-risk if done right
- SDK 1.4.2 already installed; `createOmega` attaches Future AGI
  tracing when both keys are in env — **zero code change**
  (verified in `node_modules/@future-agi/omega-core`, see
  `docs/omega-visibility-and-quota.md`).
- `scripts/run-official.sh` already exports
  `OMEGA_FI_CAPTURE_CONTENT=false` and `FI_PROJECT_NAME=afterhours`,
  so tool payloads (issue data, diffs) don't leave the machine.
- Child-env scrub already strips FI vars from Tirion subprocesses.
- Delivery is best-effort (≤3 retries, 5 s deadline, flush on normal
  exit); local checkpoint/JSONL log stays the proof of record.
- Honest limit: Observe shows workflow/tool spans; Tirion's internal
  Gemini calls are subprocess tool steps, not per-call LLM spans.
  Never claim token-level tracing of every fix.

## Arsalan's step (~5 min, only if he chooses)
1. Sign up (free cloud account) at Future AGI.
2. **Build → Keys → Add API Key** → copy `FI_API_KEY` + `FI_SECRET_KEY`.
3. Share both one-time into the protected store (never chat/README/
   repo/screenshots). Rotate/delete after the hackathon, same as the
   Gemini key and GitHub token.

## Muse's step once keys exist (zero Gemini spend)
```bash
# keys loaded from protected store into env only, never written to repo
export FI_API_KEY=… FI_SECRET_KEY=…   # from protected store
export FI_PROJECT_NAME=afterhours OMEGA_FI_CAPTURE_CONTENT=false
node src/cli.js night --omega --run-id observe-smoke-20dec   # DRY run, 0 model calls
```
Then the three validation checks (Claude 10th review) — all must pass:
- [ ] A trace/span tree actually appears in Observe for project
      `afterhours` (root workflow + scout/triage/janitor/reporter spans).
- [ ] Run survives with network to Future AGI blocked (exporter
      failure must not fail or hang the workflow).
- [ ] Keys absent → cleanly off (no requests, no errors) — re-run dry
      with FI vars unset and confirm identical behaviour.
- [ ] Secret scan: keys appear in no log/checkpoint/report/repo file
      (scrub canary test already covers log+checkpoint).
- [ ] Screenshot the Observe trace for the demo (shot 2 swap-in) —
      check no key/payload content visible in frame.

## Decision rule
- All checks pass **before 11:00 IST freeze** → keep enabled for the
  official run, swap README to the "Observe live" line in
  `docs/omega-visibility-and-quota.md`, demo shot 2 shows the trace.
- Any check fails or keys don't arrive by freeze → unset FI vars,
  ship OFF, README keeps the current honest line. No debugging
  Observe after freeze; the run matters more than the dashboard.
- Either way: no Gemini spend is involved in any of this.
