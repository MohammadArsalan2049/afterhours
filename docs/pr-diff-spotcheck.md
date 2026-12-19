# PR diff spot-check — afterhours-target (19 Dec 2026)

Independent read-only spot-check via the GitHub REST API
(`GET /repos/MohammadArsalan2049/afterhours-target/pulls/{n}`,
`.../pulls/{n}/files`, `.../commits/{head_sha}/check-runs`),
pulled 2026-12-19 ~18:19 IST. No mutations. Every patch below was read
line by line, not just counted.

## Verdict

**Clean. No cheating found in any merged PR.** All five merged PRs
(#4, #6, #9, #10, #15) are single-file, minimal, real code fixes:
**8 lines added / 9 lines deleted in total**, every changed file is a
`src/*.js` source file, and the SonarCloud check on each PR head
concluded `success` before merge. The two closed PRs (#2, #7) both
concluded `failure` on the same check and were **not** merged — the
gate rejecting bad code is visible in the same data.

Anti-cheating scan of every added line in the merged PRs:

| Check | Result |
|---|---|
| `NOSONAR` / Sonar suppression comments added | **None** |
| Sonar / gate config files touched (`sonar-project.properties`, workflows, etc.) | **None** — only `src/auth.js`, `src/reports.js`, `src/users.js` |
| Test files edited, deleted, or skipped (`.skip`, `xit`, `xdescribe`, `test.todo`) | **None** — zero test files in any diff |
| Functions deleted / code gutted to silence a rule | **None** — every flagged function still exists with the same signature |
| `eval` / `Math.random` introduced | **None** — both only ever removed |
| Oversized / unrelated changes hiding in a fix PR | **None** — largest diff is +4/−5 (PR #6, explained below) |

## Merged PRs

| PR | Fix | File | Diff | SonarCloud check (head SHA) | Merged (IST) | Merge commit |
|---|---|---|---|---|---|---|
| [#4](https://github.com/MohammadArsalan2049/afterhours-target/pull/4) | S2245 OTP: `Math.random` → `crypto.randomInt(100000, 1000000)` | `src/auth.js` | +1/−1 | ✅ success | 19 Dec 06:39 | `baccaac9d560` |
| [#6](https://github.com/MohammadArsalan2049/afterhours-target/pull/6) | S2245 export id + token seed → `crypto.randomInt` / `crypto.randomBytes(8).toString("hex")` | `src/reports.js` | +4/−5 | ✅ success | 19 Dec 15:54 | `c5293ca05543` |
| [#9](https://github.com/MohammadArsalan2049/afterhours-target/pull/9) | S2245 session token → `"sess-" + crypto.randomBytes(8).toString("hex")` | `src/users.js` | +1/−1 | ✅ success | 19 Dec 16:12 | `d6eae7384da2` |
| [#10](https://github.com/MohammadArsalan2049/afterhours-target/pull/10) | S4036: `execFile("zip", …)` → `execFile("/usr/bin/zip", …)` | `src/reports.js` | +1/−1 | ✅ success | 19 Dec 16:20 | `0c73f42781a4` |
| [#15](https://github.com/MohammadArsalan2049/afterhours-target/pull/15) | S4036: `execFile("node", …)` → `execFile("/usr/bin/node", …)` | `src/reports.js` | +1/−1 | ✅ success | 19 Dec 17:46 | `71d85d46335e` |

Check name on every PR head: **`SonarCloud Code Analysis`**
(SonarQube Cloud automatic analysis; no CI scan involved).

### Per-PR correctness notes

- **PR #4 (auth OTP)** — textbook fix. `crypto.randomInt(100000, 1000000)`
  preserves the exact contract of the old code (6-digit string,
  100000–999999) with a CSPRNG; the target test asserts exactly that
  range/length. `crypto` was already imported in the file (ESM imports
  hoist), so the 1-line diff is complete. PR body records target tests
  72/72 for this supervised rehearsal fix.
- **PR #6 (reports S2245)** — the only multi-line diff, and it is
  honest scope, not padding: it fixes **both** adjacent `Math.random`
  uses in the same block (export id at :131 and token seed at :135),
  which is why the shakedown Sonar count dropped by 4 across 3 merged
  PRs. It also moves the existing `import crypto from "node:crypto"`
  above its first use. Two cosmetic notes: the import is still mid-file
  (valid ESM, hoisted) and the `// 4. crypto createHash…` section
  comment was dropped in the move — style only, no behaviour change.
  Format note: token seed changes from variable-length base36 to
  fixed 16-char hex (64 bits of entropy — stronger); the test only
  requires a non-empty string, and nothing else consumes the format.
- **PR #9 (users session token)** — prefix preserved (`sess-`), body
  changes from ≤6 decimal digits (~20 bits) to 16 hex chars (64 bits).
  Strictly stronger; test asserts prefix + type only.
- **PR #10 / #15 (S4036 PATH)** — real fixes for the rule (absolute
  executable path, no PATH lookup), and both `/usr/bin/zip` and
  `/usr/bin/node` exist on this machine, so behaviour is preserved
  here. **One honest caveat:** hard-coding `/usr/bin/…` is not portable
  (macOS/Homebrew/nvm layouts differ); a production version would
  resolve a trusted absolute path from config. For this target repo it
  is the standard Sonar-accepted remediation, not a gate dodge — the
  `execFile` call, args, and callback are untouched.
- **PR #15** shows 2 commits for a 1-line net diff (retry/salvage
  history on the branch); the merged diff itself is the single line
  above. Nothing extra rode along.

## Closed PRs — the gate saying no

| PR | What it contained | SonarCloud check | Outcome |
|---|---|---|---|
| [#2](https://github.com/MohammadArsalan2049/afterhours-target/pull/2) | Deliberate rehearsal `eval(expr)` addition (+3/−0, `src/users.js`) | ❌ failure | Closed unmerged; needs-human issue filed |
| [#7](https://github.com/MohammadArsalan2049/afterhours-target/pull/7) | A "fix" that actually **reverted** PR #6's `crypto.randomInt` back to `Math.random` (+1/−1, `src/reports.js`) | ❌ failure | Closed unmerged; needs-human issue filed |

PR #7 is the strongest evidence in this set: the agent produced a
regression, the Sonar PR gate caught it, and the PR was closed instead
of merged. That is the merge gate working as designed, on real data.

## Tests — what GitHub does and does not prove

- GitHub check runs on every PR head contain **only**
  `SonarCloud Code Analysis` — there is **no CI test check** on the
  target repo, so GitHub itself does not prove tests passed.
- Test evidence is local: the janitor runs the target test suite
  before opening each PR (and PR #4's body records 72/72). The diffs
  support that story indirectly — no test files were touched, and the
  changed functions keep their signatures and asserted formats
  (checked against `target-seed/standalone/test/helpers.test.js`).
- If a judge asks "where is the test proof?", point to the run logs /
  morning report, not to GitHub checks. Adding a CI test workflow to
  the target repo would close this gap, but it is not required for the
  Sonar gate claim and was not part of the shakedown setup.

## Bottom line for judges

Five merged PRs, five real one-line-class security fixes, zero
suppressions, zero test edits, zero config edits, gate green on every
merge and red on both rejects. The only caveats are cosmetic (PR #6
import placement/comment) and portability (`/usr/bin/…` paths), both
disclosed above rather than hidden.
