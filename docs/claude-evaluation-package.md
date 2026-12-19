# Claude evaluation package — precise context (19 Dec 2026 evening)

Benchmark to beat: Claude 9th precise review 78–80 now, 85–88 projected,
~90 with Observe. Arsalan asks: implement 8th+precise reviews, remove all
flaws, worst-case test, push above 80–90. Evaluate ONLY from facts below +
repos; flag any claim you cannot verify.

## Event / judging
WeMakeDevs Night Shift 17–23 Dec 2026, submit 23 Dec 23:59 IST, team
404 Sleep Not Found (3). Mandatory: Tirion main builder, Omega runs agents,
SonarQube Cloud gate passing on afterhours main, ≥6h truly unattended
timestamped log, pull-the-plug resume, public repo+licence+README,
demo ≤3min, feedback form. Judging: Tirion/Sonar 25, Omega 25,
Together 20, Real-team 20, Demo 10.

## Repos / current verified state (19 Dec ~19:05 IST)
- github.com/MohammadArsalan2049/afterhours main head aacb905 (+ this
  package commit), Sonar gate OK, 0 open (preflight API-verified).
- github.com/MohammadArsalan2049/afterhours-target main protected:
  PR required, SonarCloud Code Analysis required, no bypass incl admins.
  Sonar gate ERROR expected (legacy target), 22 open:
  S5852×7 S5443×6 S4790×4 S1523×4 S4036×1. Trend 32→31→27→26→25→22.
- Tests 52/52 afterhours, 72/72 target. Secret scan clean (known canary only).

## Shakedown / rehearsal observations (exact)
- PR test: green #1 merged, red #2 gate ERROR closed + needs-human #3,
  real S2245 #4 merged (38,651 in tokens).
- Shakedown: 3 merged (#6/#9 S2245, #10 S4036), 3 needs-human (#7 gate
  ERROR closed+issue #8, quota exit75, transient PR failure), 10 attempts
  2,397,512 in tokens (~799k/merged incl retries) — pre-optimization.
- Optimization: isolated single-file Tirion, ≤6 req/attempt, exit75 salvage.
  Supervised #15 S4036 merged 65,342 in, 1 attempt. Hard S5852 #17 merged
  34,660 in. Mock shakedown Omega-live 3/3 merged #18/#19/#20,
  161,426 in (~53.8k/merged), exit75 salvage live on #19, target 25→22.
- Kill/resume: live rehearsal + zero-token prefreeze rehearsal
  (runs/killresume-prefreeze-19dec.jsonl, chainValid, 0 model calls).
- Gemini Flash-Lite RPD ~500 exhausted 19 Dec evening; reset 13:30 IST
  20 Dec. No calibration S4790/S1523/S5443 possible tonight.

## Flaws fixed in this pass (8th + precise/9th)
1. Family defer was move-to-end on a reassigned array the loop wasn't
   iterating — effectively broken/permanent-risk. Now slot cooldown:
   2 fails → defer 3 slots (`family.deferred permanent:false resumeSlot`),
   other families run, then retry; only-deferred-remaining resumes earliest
   (`family.cooldown_expired`). Test proves order A1 A2 B1 B2 B3 A3.
2. Needs-human report explanations: per-issue rule/file/attempts/reason +
   concrete human next step by failure class (gate/diff-guard/quota/tests/
   reviewer) in morning report.
3. RPD counting: checkpointed estimate, ≤6/attempt, guard parks explained
   at 400/500 before provider ceiling; official already-used=9
   (smoke≤6 + triage≤3); worst case 9+22×2×6=273<400.
4. Preflight/rollback/smoke: scripts/preflight.mjs (zero-Gemini, all PASS
   19 Dec incl Sonar API), freeze 11:00 IST 20 Dec tag pre-official-20dec,
   rollback-to-tag if red by 13:00, ONE smoke fix after 13:30 reset then
   no Gemini spend until 19:00 official (6.5h, pace 12min, diff-review OFF).
5. Worst-case zero-token simulations (scripts/worst-case-sim.mjs,
   docs/worst-case-19dec.md): all-fail 12/12 needs-human, quota-exit75,
   tests-always-fail, RPD-exhausted (model never called), only-deferred
   family, crash-resume — all terminate, 0 queued left, chains valid,
   explanations present. PASS.

## Known remaining gaps (honest)
- Omega: defineWorkflow scout(Sonar)→triage(changes queue)→janitor→report,
  local trace+triage report; Future AGI Observe NOT enabled (needs FI
  account/keys, Arsalan step, +3–5 pts if smoke-tested before freeze).
- Omega diff-review: planted 6/6 + fail-open, gated OFF (live e2e unmet).
- Demo: fallback cut script/captions/cards ready, NOT recorded (owner step).
- S4790/S1523/S5443 unproven live; family cooldown + needs-human explain.
- Branch-protection screenshot: owner step (API protected:true verified).

## Ask
Rescore per criterion now / projected clean official+demo / with Observe.
What remaining flaw costs most points, is anything above overclaimed,
and final GO/NO-GO for 20 Dec 19:00 IST official run?
