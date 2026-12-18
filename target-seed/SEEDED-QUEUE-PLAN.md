# Seeded issue queue plan (disclosed, honest)
Target repo = own sample app, seeded during hackathon, disclosed in README.
Goal: 40+ real SonarQube issues = natural 6h queue at ~5-10 min/issue.
Mix: unused imports/vars, duplicated blocks, cognitive complexity,
missing tests (coverage), security hotspots (hardcoded demo creds in seed
only), naming/style, dead code, empty catch blocks.
Rules: seeded issues are real code smells with real fixes; never fake logs;
seed commit separate + labelled so judges see before-state gate red.
Shivangi owns seed + verifier tests; Arsalan agent loop; Samruddhi report/demo.

Implemented 19 Dec: `sample-app/` with 25 scanner-detected seeded issues
(3 hard-coded demo creds, unused vars/imports, empty catches, duplication,
complexity, naming, dead code) + 6 behaviour tests that must stay green.
Local Scout (`src/core/scout.js`) emits Sonar-style rules until SonarQube
Cloud scan replaces it with real issue keys.
