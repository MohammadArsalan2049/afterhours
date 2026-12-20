# Feedback form draft — Tirion + Omega (pre-filled, submit in Arsalan's words)

Exact form fields are login-gated (not public), so this is paste-ready
material per likely prompt: what worked / what broke / what's missing.
Every claim below is from our real 19 Dec rehearsals — edit freely,
don't submit anything here that didn't happen.

## Tirion — what worked
- Headless mode (`tirion --prompt`, max-model-requests cap, reasoning
  level) made it scriptable as the fix engine inside an unattended loop:
  one issue, one file, one rule per call.
- Fix quality on Sonar security rules was real: S2245 (crypto.randomInt),
  S4036 (absolute exec paths), S5852 (ReDoS regex `/^(c+)+c$/` → `/^c+c$/`,
  PR #17) all merged through the Sonar PR gate with target tests green.
- Isolated single-file workspace cut cost ~12×: ~799k input tokens per
  merged fix in the first shakedown → 65,342 (PR #15) → ~53.8k average
  in the mock shakedown. Context discipline matters more than model size.
- Protected credential store for the provider key worked; key never
  touched the repo.

## Tirion — what broke / hurt
- Exit code 75 (quota) sometimes arrived *after* the fix was already
  applied to disk; naive retry redid the work and burned quota. We had
  to build exit-75 salvage (diff-check → straight to tests/PR).
- It refuses to run when `$HOME` is group/other-writable — correct
  security instinct, but the failure is silent-ish in a loop and cost us
  a false needs-human (#16) before we added it to preflight.
- Free-tier Gemini Flash-Lite via Tirion: 250k input TPM and ~500 RPD
  are the real ceilings; a whole-repo context blows TPM in one call.
  Per-call token/request usage in the result JSON helped us build the
  budget guard — keep that, make it impossible to miss.
- Wiring sessions (multi-file) cost 180–460k input tokens each; a
  "context budget" warning before a session starts would help students
  on free tiers plan.

## Tirion — missing / wish list
- A dry-run/plan mode that prints intended file edits without model spend.
- Structured "applied but quota-stopped" status distinct from failure.
- Sonar-aware prompt template (rule key → fix constraints) out of the box.

## Omega — what worked
- `defineWorkflow` + `toolStep` graph (Scout → Triage → Janitor →
  Reporter) ran the real crew; Scout reads SonarQube itself and
  Triage's ranking measurably changes the order the Janitor processes
  (local trace `runs/mock-shakedown-19dec.omega-trace.json`).
- Checkpoint/resume around the workflow survived a real `kill -9`
  rehearsal with zero redo.
- Observe tracing being env-only (`FI_API_KEY`/`FI_SECRET_KEY`,
  content capture off) in SDK 1.4.2 is the right design — zero code
  change to light up. (Not yet enabled by us: no Future AGI account;
  we claim no hosted traces.)

## Omega — what broke / hurt
- No durable tool journal warning on dry runs — we mitigated with
  per-issue checkpoints + idempotent queue, but a built-in journal
  would make unattended runs much safer by default.
- Deterministic steps can look like "just a script runner" to judges;
  the agent-ness has to be proven via the triage decision trace. More
  visible decision/eval surfaces in the local SDK would help.
- No local Studio/CLI in the library packages we installed, so there's
  no local dashboard to show; local trace JSON is the evidence.

## Omega — missing / wish list
- Local trace viewer (even a static HTML export) without an account.
- First-class "decision step" primitive whose choice + reason is logged
  and replayable.
- Evals on tool-step outcomes (fix merged / gate red / needs-human)
  surfaced in the same trace, not a separate registry.

## One-line summary (if the form asks)
Tirion did every code fix and Omega ran the crew overnight; the hard
parts were quota economics and proving unattended integrity, and both
tools gave us just enough hooks (headless caps, workflow trace) to
solve them honestly.
