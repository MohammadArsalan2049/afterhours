# SonarQube before/after proof — baseline (19 Dec 2026)

Baseline pulled **2026-12-19T00:43:45Z** (06:13 IST) from the SonarQube
Cloud **public API, no token**, before any live shakedown or official
unattended run. Full raw responses are saved in
[`reports/sonar-baseline-19dec.json`](../reports/sonar-baseline-19dec.json).
Re-pull the exact URLs below after the run and diff against that file —
that is the before/after proof. Do not hand-edit the numbers.

Organisation: `mohammadarsalan2049` · Analysis mode: automatic analysis
(no coverage measure is returned under automatic analysis, so no coverage
number is claimed anywhere).

## Baseline numbers

| | `MohammadArsalan2049_afterhours` | `MohammadArsalan2049_afterhours-target` |
|---|---|---|
| Quality gate | **OK (passed / green)** | **ERROR (failed / red)** |
| Open issues | **0** | **32** |
| Bugs / vulnerabilities / code smells | 0 / 0 / 0 | 0 / 32 / 0 |
| Security hotspots | 0 | 0 |
| NCLOC | 1128 | 684 |
| Duplicated lines density | 0.0% | 0.0% |
| Reliability / security / maintainability rating | 1.0 / 1.0 / 1.0 | 1.0 / **4.0** / 1.0 |
| Latest analysis | 2026-12-19T00:25:27+0000 | 2026-12-19T00:36:51+0000 |
| Analysed revision | `845c0f461487498a911109475c66c1acf6fef3c4` | `4054284c171f544e72681d78d5db8447b061109e` |
| Analyses to date | 14 | 3 |

Gate conditions: afterhours passes all five (new reliability 1, new
security 1, new maintainability 1, new duplication 0.0 ≤ 3, hotspots
reviewed 100%). The target fails exactly one: **new security rating 4 >
threshold 1** — the seeded security flaws doing their job. Its gate is
supposed to be red before the run; turning it green by fixing issues (not
by weakening the gate) is the point of the overnight janitor.

## Target open issues by rule and severity (32 total, all vulnerabilities)

| Rule | Count | What it is |
|---|---:|---|
| `javascript:S5852` | 8 | Regex vulnerable to exponential backtracking (ReDoS) |
| `javascript:S5443` | 6 | Publicly writable directories used unsafely |
| `javascript:S4036` | 6 | `PATH` may contain writable directories |
| `javascript:S4790` | 4 | Weak hash algorithm in a sensitive context |
| `javascript:S2245` | 4 | Pseudorandom number generator in a security context |
| `javascript:S1523` | 4 | Dynamic code injection/execution (`eval`-style) |

Severity: **22 CRITICAL, 4 MAJOR, 6 MINOR** (0 BLOCKER, 0 INFO).
By file: `src/reports.js` 12, `src/orders.js` 6, `src/billing.js` 5,
`src/users.js` 5, `src/auth.js` 4. The full issue list (keys, lines,
messages) is in the baseline JSON under
`projects.MohammadArsalan2049_afterhours-target.open_issues`.

Disclosure: this legacy code was **written to contain realistic
Sonar-detectable flaws** (see both READMEs). The Sonar issues themselves
are real — genuinely detected by SonarQube Cloud on the pushed code, with
real rule keys — and the fixes have to be real code changes that pass the
target's behaviour tests and the PR quality gate. Expected outcome is
**15–20 of the 32 fixed** in the official run, the rest honestly parked
as needs-human (see README "What failed / what happens then").

## Exact API URLs to re-pull after the run

For each project `P` in `MohammadArsalan2049_afterhours` and
`MohammadArsalan2049_afterhours-target`:

```text
https://sonarcloud.io/api/qualitygates/project_status?projectKey=P
https://sonarcloud.io/api/issues/search?componentKeys=P&resolved=false&ps=500&facets=rules,severities,types
https://sonarcloud.io/api/measures/component?component=P&metricKeys=ncloc,bugs,vulnerabilities,code_smells,security_hotspots,coverage,duplicated_lines_density,reliability_rating,security_rating,sqale_rating,alert_status,violations
https://sonarcloud.io/api/project_analyses/search?project=P&ps=100
https://sonarcloud.io/api/components/show?component=P
```

Per-PR gate (the merge gate; replace `N` with the PR number):

```text
https://sonarcloud.io/api/qualitygates/project_status?projectKey=MohammadArsalan2049_afterhours-target&pullRequest=N
```

Re-pull commands (same shape as the baseline pull):

```bash
for P in MohammadArsalan2049_afterhours MohammadArsalan2049_afterhours-target; do
  curl -sS "https://sonarcloud.io/api/qualitygates/project_status?projectKey=$P"
  curl -sS "https://sonarcloud.io/api/issues/search?componentKeys=$P&resolved=false&ps=500&facets=rules,severities,types"
  curl -sS "https://sonarcloud.io/api/measures/component?component=$P&metricKeys=ncloc,bugs,vulnerabilities,code_smells,security_hotspots,coverage,duplicated_lines_density,reliability_rating,security_rating,sqale_rating,alert_status,violations"
  curl -sS "https://sonarcloud.io/api/project_analyses/search?project=$P&ps=100"
  curl -sS "https://sonarcloud.io/api/components/show?component=$P"
done
```

## How to read the after-run proof

1. Target open-issue total should drop from 32 by the number of merged
   fixes; every drop should match a merged PR and a closed issue key in
   the morning report. A drop with no matching PR is a red flag, not a win.
2. Target gate should move ERROR → OK only if the new-security-rating
   condition actually clears; if some CRITICAL issues remain needs-human,
   the gate may honestly stay red — report that, don't weaken the gate.
3. Afterhours gate should stay OK with 0 open issues throughout.
4. Analysis dates/revisions must line up with the run window and the
   merged commit SHAs; cross-check against the hash-chained run log.
5. Save the after-run pull as `reports/sonar-after-<date>.json` in the
   same shape as the baseline file.

## Rehearsal update — supervised live PR test (19 Dec 2026, ~06:32–06:40 IST)

Sonar **does analyze PRs under automatic analysis** (no CI scan needed):
check run name **`SonarCloud Code Analysis`** on afterhours-target.

- Green throwaway PR [#1](https://github.com/MohammadArsalan2049/afterhours-target/pull/1): gate **OK**, check success, 0 new issues, merged `ba2992d`.
- Red throwaway PR [#2](https://github.com/MohammadArsalan2049/afterhours-target/pull/2) (deliberate eval): gate **ERROR** (new security rating 4), check failure, closed by pr-gate logic, needs-human [issue #3](https://github.com/MohammadArsalan2049/afterhours-target/issues/3) filed live.
- Real fix PR [#4](https://github.com/MohammadArsalan2049/afterhours-target/pull/4): S2245 `AaKLux9HadCyEqbCssBK` auth.js:122, Tirion 1-line fix, gate **OK**, merged `baccaac9`.
- Target main re-analysis 2026-12-19T01:09:14Z: **32 → 31 open issues** (Sonar API).
- Fix cost: 38,651 input + 305 output tokens, 5s Tirion session `sess_75b2103cc82b2640`.

## Shakedown update — token-wired Omega live run (19 Dec 2026, 15:46–17:04 IST)

GitHub access moved from connector approvals to a fine-grained token
(repo-scoped, read from `~/.afterhours/github-token`, never logged/committed)
used via GitHub REST API in `src/core/github-client.js`. Approval-free proof:
wiring push `e5e66a8` to afterhours main, Sonar gate OK / 0 open after.

- First attempt `shakedown-19dec` failed instantly: duplicate `--result-file`
  argv (Tirion wiring bug), needs-human issue #5 filed. Fixed by Tirion
  (`62a2dfe`), log kept as evidence.
- Shakedown `shakedown-19dec-b` (Omega live, max 6, pace 5 min):
  **3 merged** — PR #6 (S2245 reports.js:131), PR #9 (S2245 users.js:117),
  PR #10 (S4036 reports.js:122); **3 needs-human** — PR #7 gate ERROR closed
  + issue #8, S4036 reports.js:126 quota exit 75 twice (needs-human filing
  hit a transient fetch failure), S4036 orders.js:129 fix verified locally
  but PR creation failed transiently and resume closed it as needs-human.
- Target Sonar open issues: **31 → 27** (API pull after run; drop of 4 vs
  3 merged PRs — one merged fix also cleared an adjacent issue).
  AfterHours gate **OK, 0 open** throughout.
- Cost reality: 10 Tirion attempts, 2,397,512 input tokens
  (~799k per merged fix incl. quota retries). First attempts often exit 75
  (Gemini free-tier rate limit) after applying the fix, forcing a redo —
  official run must pace ~12 min and expect fewer fixes than 15–20 unless
  per-session context shrinks.
- Kill/resume rehearsal `killresume-19dec`: `kill -9` mid-run, restart
  resumed from checkpoint (`run.resume`), zero redo of finished work,
  PR #12 gate-closed + needs-human filed, run completed. Hash chains verify
  for all three logs.

## Context optimization + supervised fix (19 Dec evening)

- Judge-review fixes implemented (`docs/claude-judge-review-19dec.md`):
  isolated single-file Tirion workspace, max 6 model requests, exit-75
  salvage (no redo, attempt not counted), budget guard, easy-family queue
  order, family defer + circuit breaker, idempotent PR reuse, Omega trace.
- Supervised fix `supervised-opt-19dec`: S4036 src/reports.js:126,
  **PR #15 merged**, 1 attempt, **65,342 input tokens** (vs ~799k/merged
  in shakedown incl. retries; ≤150k GO gate passed).
- Target Sonar open issues: **27 → 26** (API pull after merge).
  AfterHours gate **OK, 0 open**.
- Budget math: 65k/fix, 80% of 2M daily cap = 1.6M → ~24 budget slots;
  6 h at 12 min pace = 30 time slots, budget guard will slow pace to
  ~15 min to span the window. Attempt cap 2/issue.

## Hard-family calibration (19 Dec evening)

- First calibration attempt failed instantly: Tirion refused because
  home directory permissions had regressed (`chmod go-w ~` needed),
  0 tokens, false needs-human issue #16 filed and then closed with
  explanation. Freeze checklist now includes this preflight.
- Retry `calibration-hard-19dec-b`: S5852 `AaKLux9HadCyEqbCssBI`
  auth.js:110, regex `/^(c+)+c$/` → `/^c+c$/` (equivalent: ≥2 c's),
  1 attempt, **34,660 input + 205 output tokens**, target tests pass,
  PR #17 merged through Sonar PR gate.
- Target Sonar open issues: **26 → 25** (API pull after main
  re-analysis). AfterHours gate OK/0 to verify after evidence push.
- S4790 note: weak-hash fixes change digest length (md5 32 / sha1 40 →
  sha256 64); target tests assert old lengths and diff guard rejects
  test edits, so S4790 may honestly park needs-human in official run.

## Mock shakedown after judge-review changes (19 Dec evening)

Omega live, max 3, pace 60s, run `mock-shakedown-19dec`:
**3/3 merged** — PR #18 (56,390 tokens), PR #19 (33,086, exit-75
salvage applied live, no redo), PR #20 (71,950); all S4036.
Total 161,426 input tokens (~53.8k/merged). Target Sonar
**25 → 22 open** (S5852 7, S5443 6, S4790 4, S1523 4, S4036 1).
Morning report per-family table generated.
