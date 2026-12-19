# Branch protection — investigation + Arsalan's browser step (19 Dec 2026)

Goal (Claude second review): on `afterhours-target` main, require the
SonarQube check before merge, with **no admin bypass**, so the overnight
janitor physically cannot merge past a red gate.

## Investigation result: connector cannot do this

Checked the GitHub connector's live tool list
(`/opt/hatch/bin/github list-tools`, 47 tools) on 19 Dec 2026. **No tool
can read or set branch protection or rulesets.** The closest tools are
`list_branches` / `create_branch` / `update_pull_request_branch` (branch
CRUD, not protection) and `run_secret_scanning` (unrelated). There is no
`get_branch_protection`, ruleset, or repository-settings tool, read or
write.

So the current protection state of either repo is **unknown from the
connector** — not "unprotected", just unverifiable here — and setting it
is a manual browser step for Arsalan (repo owner). This doc is that step.

## Exact browser step (Arsalan, ~3 minutes)

Do this **after** the supervised throwaway PR has shown the exact Sonar
check name (step 0), and **before** the official unattended run.

0. **Learn the exact check name first.** Open the supervised/throwaway PR
   on `afterhours-target`, look at its checks list, and note the exact
   SonarQube Cloud check name as GitHub displays it. Do not guess the
   name — if the required check never reports on PRs (possible under
   automatic analysis), requiring it would block every merge, which is
   exactly what the second review wants tested first. If no Sonar check
   appears on the PR at all, stop and use the fallback (CI-based Actions
   scan on the target repo only) instead of enabling a check that never
   reports.
1. Go to
   `https://github.com/MohammadArsalan2049/afterhours-target/settings/branches`
   (repo → **Settings** → **Branches**).
2. Under **Branch protection rules**, click **Add branch protection rule**
   (or **Add rule**). If GitHub offers rulesets instead:
   **Settings** → **Rules** → **Rulesets** → **New ruleset** →
   **New branch ruleset**, target branch `main`, same settings below.
3. **Branch name pattern:** `main`.
4. Tick **Require a pull request before merging** (the janitor already
   works branch-per-issue → PR; this blocks direct pushes to main).
   Required approvals: **0** (an unattended run cannot wait for a human
   approval; the Sonar check is the gate, not a person).
5. Tick **Require status checks to pass before merging**, click
   **Add checks**, search and select the exact SonarQube check name from
   step 0. Optionally tick **Require branches to be up to date before
   merging**.
6. Tick **Do not allow bypassing the above settings** (classic rules) /
   leave the bypass list **empty** (rulesets) — no admin bypass, including
   for Arsalan's own account during the run window.
7. Tick **Block force pushes** and **Restrict deletions** if shown.
8. Click **Create** / **Save changes**.
9. Verify: open any PR against main (or the throwaway PR) and confirm
   GitHub shows the Sonar check as required and merge is blocked until it
   passes. Screenshot it for the submission evidence.

Repeat the same for `MohammadArsalan2049/afterhours` main (Settings →
Branches → pattern `main` → require PR + Sonar check, no bypass) so the
janitor's own repo is equally protected; the target repo is the mandatory
one for the run.

## Notes

- Any touch inside the official run window restarts the unattended clock
  (second review), so protection must be set **before** the window starts
  — never mid-run to unblock a merge.
- If a merge is blocked because the Sonar check is red, that is the system
  working: the PR closes and the issue parks as needs-human. Do not
  disable protection to force it through.
- After setting it, tell Muse the exact check name used so it can be
  recorded here and in the morning-report evidence.
