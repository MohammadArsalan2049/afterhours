# Branch protection proof — afterhours-target + afterhours (19 Dec 2026)

Read-only GitHub REST API check, pulled 2026-12-19 ~18:19 IST;
**re-verified 19 Dec ~18:55 IST: target `protected: true` head
`45d2992c9885`, afterhours `protected: false` head `e05730d651bf`;
Sonar same pull: afterhours gate OK / 0 open, target ERROR / 22 open.**
No settings were changed. Screenshot-ready summary first, raw API
evidence and the one honest limitation below it.

## Screenshot-ready summary

| | `MohammadArsalan2049/afterhours-target` | `MohammadArsalan2049/afterhours` |
|---|---|---|
| Branch checked | `main` | `main` |
| **Branch protected (API `protected` flag)** | ✅ **`true`** | ❌ `false` |
| Protection type | Classic branch protection rule (rulesets list is empty) | None |
| Rulesets (`GET …/rulesets`) | `[]` — none | `[]` — none |
| Rules applying to `main` (`GET …/rules/branches/main`) | `[]` — no ruleset rules | `[]` |
| Detailed rule fields via API | ⚠️ 403 — see limitation below | ⚠️ 403 — see limitation below |
| `main` head at check time | `45d2992c9885` (re-verified) | `e05730d651bf` |

**What this proves:** `afterhours-target` `main` — the repo the
overnight janitor merges into — **is branch-protected**, via a classic
branch protection rule (not a ruleset). The janitor's own repo
(`afterhours`) `main` is **not** protected; that was always the
optional second step in `docs/branch-protection.md`, and it is still
open. Nothing here is dressed up: one repo protected, one not.

## Raw API evidence

```text
GET /repos/MohammadArsalan2049/afterhours-target/branches/main
→ 200, "protected": true, head 71d85d46335e44a2fa50f7f11123869daccb6fd7

GET /repos/MohammadArsalan2049/afterhours/branches/main
→ 200, "protected": false, head eb37e1b09f6ae166e70c5e157c589d792af1e1b9

GET /repos/MohammadArsalan2049/afterhours-target/rulesets          → 200 []
GET /repos/MohammadArsalan2049/afterhours/rulesets                 → 200 []
GET /repos/MohammadArsalan2049/afterhours-target/rules/branches/main → 200 []
GET /repos/MohammadArsalan2049/afterhours/rules/branches/main        → 200 []

GET /repos/MohammadArsalan2049/afterhours-target/branches/main/protection
→ 403 {"message":"Resource not accessible by personal access token", …}
GET /repos/MohammadArsalan2049/afterhours/branches/main/protection
→ 403 {"message":"Resource not accessible by personal access token", …}
(same 403 on …/protection/required_status_checks and
 …/protection/enforce_admins, and FORBIDDEN on the GraphQL
 branchProtectionRules field)
```

## The limitation, plainly

The fine-grained token the janitor runs with is deliberately
least-privilege (contents / pull-requests / issues on the two repos).
Reading classic branch-protection **details** — required status
checks, required PR reviews, admin-enforcement ("do not allow
bypassing") — needs the **Administration: read** permission, which
that token does not have. So the API returns 403 for the detail
endpoints, and this doc does **not** claim API proof of the individual
settings (require-PR, require `SonarCloud Code Analysis`, no admin
bypass). What the API does prove, with a token that cannot fake it,
is the `protected: true` flag on `afterhours-target` `main` and
`protected: false` on `afterhours` `main`.

That least-privilege split is itself part of the design: the agent
that merges overnight cannot read — let alone weaken — the protection
rule that constrains it.

## To capture the full detail (owner, ~1 minute, before the official run)

Either of these turns the ⚠️ rows above into hard proof:

1. **Screenshot:** repo owner opens
   `https://github.com/MohammadArsalan2049/afterhours-target/settings/branches`,
   opens the `main` rule, and screenshots it showing: require a pull
   request, require status checks (`SonarCloud Code Analysis`), and
   "Do not allow bypassing the above settings" ticked. Save next to
   this file. This is the screenshot to show judges.
2. **API:** re-run the `…/branches/main/protection` GET with a token
   that has Administration: read on the repo (owner-created, used
   once for evidence, then deleted) and paste the JSON here.

Also still open from `docs/branch-protection.md`: apply the same rule
to `afterhours` `main` if the janitor's own repo should be equally
protected — currently `protected: false`, verified above. Any change
must happen **before** the official unattended window starts, never
mid-run.

## Screenshot shot spec (for demo/judges, owner, 1 minute)

Open the rule page, zoom 125%, capture one frame showing ALL of:
branch pattern `main` · "Require a pull request before merging" ✓ ·
"Require status checks" ✓ with `SonarCloud Code Analysis` listed ·
"Do not allow bypassing the above settings" ✓. Crop out any
notification/account chrome. Save as `docs/branch-protection.png`
and link it from README Submission evidence. Do this **before**
18:30 IST 20 Dec freeze; never adjust protection mid-run.
