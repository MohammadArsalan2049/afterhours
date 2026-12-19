# Target repo setup (needs Arsalan authorization — not done yet)

Goal (Claude review): seeded issues must be genuinely flagged by SonarQube,
not a local fixture, in the official run.

Steps for Arsalan:
1. Create public GitHub repo `afterhours-target` (or approve Muse creating it).
2. Copy `target-seed/sample-app/` contents to repo root + add README disclosing
   seeded smells + MIT licence.
3. SonarQube Cloud: authorize ONLY `afterhours-target` in SonarQubeCloud
   GitHub app, import as free public project, automatic analysis.
4. Tell Muse the Sonar project key; janitor then targets that project,
   afterhours main stays green.
5. Branch protection on afterhours main: require Sonar check, no force push.
