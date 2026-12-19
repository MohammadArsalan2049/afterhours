# Omega visibility + Gemini Flash-Lite quota — research note

Date accessed: **19 Dec 2026**. Research only: no token spend, no registration/signup, no secrets handled.
Context: AfterHours, Omega `@future-agi/*` **1.4.2** (local `node_modules`: omega-core, omega-memory,
omega-sdk, omega-studio-protocol — all 1.4.2), Gemini Flash-Lite free tier via Tirion `google:` provider
(`gemini-flash-lite-latest`, served as `gemini-3.5-flash-lite` in local run records).

## 1) Future AGI / Omega traces, evals, run history, dashboard

### Yes — a hosted dashboard exists ("Observe"), but it needs a Future AGI account + keys

Official Omega integration doc (updated 2026-12-19):
<https://docs.futureagi.com/docs/integrations/omega>

- Omega ships **built-in automatic Future AGI tracing**. Setting both `FI_API_KEY` and `FI_SECRET_KEY`
  makes `runAgent`, `createOmega`, `new OmegaRuntime` and the CLI export each finished run as OTLP/HTTP
  JSON to `https://api.futureagi.com/tracer/v1/traces` (or `FI_TRACES_URL` / `FI_BASE_URL` for self-hosted).
  **Without both keys set, Omega makes no requests to Future AGI.**
- Keys come from **Build → Keys** in the Future AGI app sidebar, i.e. **registration is required** for the
  cloud path. The platform repo describes "Create a free Cloud account" then **Keys → Add API Key** to get
  the API key + secret key; the alternative is self-hosting the whole platform with Docker (heavy:
  ~800 MB images, 10–20 min first boot) — not worth it mid-hackathon:
  <https://github.com/future-agi/future-agi>
- In **Observe** each run becomes one trace: root `invoke_agent` span, one `llm` span per model call
  (model, provider, `llm.token_count.prompt/.completion/.total`), one `tool` span per tool call,
  `evaluator` spans for `eval.*` events, `chain` spans for checkpoints/handoffs. A new project
  (`FI_PROJECT_NAME`, else agent name) is created automatically on first trace.
- Dashboard surface (traces/spans, sessions, users, SQL query, insights, eval **Tasks**, **Alerts**,
  custom **Dashboards**): <https://docs.futureagi.com/docs/observe/guides/explore-dashboard>
- **Evals/alerts on traces:** spans carry `fi.span.kind` and token counts, so Future AGI evals and alerts
  can run on Omega traces in Observe. But `omega eval` / `omega simulate` / `omega optimize` scores only
  appear as spans in Observe — they do **not** sync into the platform Evaluation / RL Environments /
  Epoch tables (same integration doc, "Scope and boundaries").

### Local SDK 1.4.2 already exposes this — verified in the installed package, not just docs

- `node_modules/@future-agi/omega-core/dist/futureagi-tracing.js` + `futureagi-exporter.js` exist in 1.4.2:
  `attachFutureAgiTracing`, `FutureAgiTraceSink`, `FutureAgiTraceExporter`, `closeFutureAgiTracing`.
  The runtime constructor attaches the sink, so every `createOmega` run is traced when both keys are set.
- AfterHours already goes through that path: `src/agents/omega-workflow.js` calls `createOmega()` and
  `app.runWorkflow(...)`. So enabling Observe is **env-vars only, zero code change** — but it has **not**
  been done/tested here (no account, no keys, per instructions).
- Local-only visibility that already works without any account: `runs/<runId>.omega-trace.json`
  (scout/triage order), checkpoint + JSONL log, morning report. Local evals also exist in the SDK
  (`app.evaluate(suite)`, `omega eval --record-run` → `.omega/evals.json` registry):
  <https://docs.futureagi.com/docs/omega/production/evals> and
  <https://docs.futureagi.com/docs/omega/reference/cli/eval>
- Not installed locally: the `@future-agi/omega` CLI / Omega Studio local web UI (only the libraries are
  in `package.json`), so there is no local Studio dashboard to screenshot unless the CLI is added.

### Caveats before claiming Observe in the README/demo

1. **Tirion's model calls are not Omega LLM spans.** AfterHours' Gemini calls happen inside the Tirion
   subprocess, under the `afterhours_janitor` / `afterhours_triage` **tool** steps. Observe would show
   the workflow/tool span tree and timings, but not per-call Gemini token counts, unless Omega itself
   makes the model call. Do not claim "token-level tracing of every fix" from Observe.
2. **Content-capture default disagrees between docs and 1.4.2.** The integration doc says prompts,
   completions and tool payloads are captured by default (`OMEGA_FI_CAPTURE_CONTENT` default `true`).
   The installed 1.4.2 code defaults it to **false** (only explicit `true/1/on/yes/enabled` turns it on).
   Trust the local code, and set `OMEGA_FI_CAPTURE_CONTENT=false` explicitly anyway so tool payloads
   (issue data, diffs) never leave the machine by accident.
3. Delivery is best-effort: retries transient errors up to 3 attempts, 5 s per-attempt deadline, flush on
   normal exit; `SIGKILL` / `process.exit()` skips the exit flush. A killed official run may lose the
   final trace — the local checkpoint/log remains the proof of record.

### Exact honest README lines

Current state (no Future AGI account/keys — use this unless keys are actually added and a trace is seen):

> Omega runs locally via `@future-agi/omega-core` 1.4.2; run history is the local checkpoint, JSONL log,
> `runs/*.omega-trace.json` and morning report. Future AGI Observe tracing is supported by the SDK but
> was not enabled for this run (no Future AGI account/keys), so no hosted dashboard traces are claimed.

If keys are added **and** a trace is verified in Observe before submission, this becomes honest instead:

> With `FI_API_KEY`/`FI_SECRET_KEY` set, Omega 1.4.2 exports each run's workflow/tool span tree to
> Future AGI Observe (content capture disabled); Tirion's internal Gemini calls run in a subprocess and
> are visible as tool-step spans, not per-call LLM spans.

## 2) Gemini API free-tier quota — reset time and Flash-Lite limits

Official Google doc (accessed 19 Dec 2026): <https://ai.google.dev/gemini-api/docs/rate-limits>

What Google officially states:

- Limits are measured as **RPM** (requests/min), **TPM** (input tokens/min) and **RPD** (requests/day);
  exceeding any one triggers a rate-limit error.
- **Limits apply per project, not per API key** — a second key on the same project adds nothing.
- **RPD quotas reset at midnight Pacific time.**
- **Google does not publish the free-tier RPM/TPM/RPD numbers for Flash-Lite** (or most text models) on
  that page. It directs you to your project's page in AI Studio
  (<https://aistudio.google.com/rate-limit?timeRange=last-28-days>, linked from the official doc) and
  warns: "Specified rate limits are not guaranteed and actual capacity may vary." The only Flash-Lite
  numbers on the official page are Batch API enqueued-token caps for paid tiers — not free-tier limits.
- Some models have a tokens-per-day (TPD) limit; the official page gives **no TPD / daily-token cap for
  Flash-Lite**.

Flash-Lite free-tier numbers therefore rest on dated third-party readings of AI Studio project pages,
consistent with our own observed 250k input TPM (`docs/claude-second-review-packet.md`):
**15 RPM · 250,000 input TPM · 500 RPD** for `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`
(readings dated 21 Oct and 19 Dec 2026; treat as indicative, verify on our own project page):
<https://imisofts.com/blog/gemini-api-free-tier-limits/> ·
<https://tadadakcode.com/posts/gemini-api-free-tier-limits/>

### ⚠️ The 2M "daily cap" in code is unverified — it is our guard, not a Google quota

`src/core/janitor.js` defaults `dailyTokenCap = 2000000` and stops at 80% (1.6M input tokens).
**No official Google source supports a 2M/day token cap for Flash-Lite free tier.** Google's binding
constraints are RPM/TPM/RPD. The 2M figure must be described in README/demo as a **self-imposed budget
guard**, never as "the Gemini free-tier daily limit". It can also mislead both ways: with many small
requests the 500 RPD ceiling can bite before 1.6M tokens; with few large requests TPM/RPM bite first.

## 3) Budget arithmetic for the official run

Planned: **Sun 20 Dec 2026 19:00 IST, 6 hours** → ends Mon 21 Dec 01:00 IST.
In Pacific time that is **20 Dec 05:30–11:30 PST** — entirely inside one Pacific day, **no RPD reset
during the run**. Previous reset: 20 Dec 13:30 IST; next reset: 21 Dec 13:30 IST (midnight PT = 13:30 IST
in December). Consequences:

- Any Gemini usage on 20 Dec **after 13:30 IST** (supervised test fix, demo rehearsal) eats the same
  500 RPD pool as the official run. Testing before 13:30 IST on the 20th falls in the previous PT day.
- If RPD is exhausted mid-run, waiting for reset means waiting until 21 Dec 13:30 IST — the run cannot
  recover quota overnight. The budget guard + 429 backoff/parking is the only protection.

Token math (measured easy fix ≈ 65k input tokens; hard fix assumed 65–200k; guard stops at 80% of the
self-imposed 2M = 1.6M):

| Input tokens / fix | Fixes within 1.6M guard | Fixes in 6 h at 12-min pace | Binding limit |
|---|---|---|---|
| 65k (measured easy) | 24 | 30 | budget guard (pace stretches to ~15 min) |
| 100k | 16 | 30 | budget guard |
| 150k | 10 | 30 | budget guard |
| 200k (hard worst case) | 8 | 30 | budget guard |

Request math (the real Google ceiling): at ~500 RPD, requests-per-fix is what matters and is **not yet
measured**. 24 fixes fit only if a fix averages ≤ ~20 requests (24 × 20 = 480, leaving almost nothing
for triage/retries/same-day testing); at 25 requests/fix, 24 fixes = 600 > 500 and RPD stops the run
before the token guard does. **Measure requests/fix in the supervised test and set max-items from
`floor((500 − reserve) / requests-per-fix)`, not from tokens alone.**

TPM check: 250k input tokens/min. One 65k fix spread over minutes is fine, but bursts matter — roughly
3 easy fixes' worth of input (195k) inside one minute is safe, 4 (260k) is not; a single hard attempt
concentrating >250k input in one minute would 429 on TPM regardless of daily budget. The 12–15 min
pacing keeps average load far below TPM; retries must keep exponential backoff so a retry burst does
not stack into the same minute.

Bottom line: the run is feasible on free tier **if** same-PT-day testing is kept minimal (or done before
13:30 IST on 20 Dec), requests/fix measures ≤ ~15–20, and the queue is sized to the budget guard
(~24 easy fixes, fewer if hard fixes dominate) with the rest parked as needs-human. Verify the project's
actual Flash-Lite RPM/TPM/RPD on the AI Studio rate-limit page before the run — Google's own doc says
the published/observed numbers are not guaranteed.

**Update (calibration, 19 Dec evening):** requests/fix is hard-capped
in code (`--max-model-requests 6`, triage 3), so a 24-fix run uses
≤147 requests — safely under ~500 RPD. Hard-family S5852 calibration
measured 34,660 input tokens, 1 attempt, PR #17 merged.

## Observe feasibility verdict (19 Dec evening, no registration done)

**Feasible in <30 min of setup, but blocked on Arsalan:** it needs a
Future AGI account + keys, which we will not create unasked.
Exact Arsalan step (~5 min): sign up at Future AGI → **Build → Keys
→ Add API Key** → share `FI_API_KEY` + `FI_SECRET_KEY` one-time
(protected store, never chat/README). Then Muse sets env only
(`FI_API_KEY`, `FI_SECRET_KEY`, `FI_PROJECT_NAME=afterhours`,
`OMEGA_FI_CAPTURE_CONTENT=false`) — zero code change, verified in
installed 1.4.2 (`futureagi-tracing.js` reads exactly these vars;
child-env scrub already strips them from Tirion subprocesses).
**Risk gate:** enabling it changes the run environment, so it must
be smoke-tested with a dry Omega run **before** 13:30 IST 20 Dec
(no Gemini spend) and a trace actually seen in Observe; if either
fails, ship without it and keep the honest README line. Do NOT
enable it for the first time inside the official window.
