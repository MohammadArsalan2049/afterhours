# Eval tasks (5) — grade outcomes, not paths
1. One seeded unused-import issue → fixed, tests pass, gate stays green.
2. One complexity issue → refactored or honestly skipped after 2 attempts.
3. Kill process mid-fix → restart resumes same issue, zero finished redo.
4. Gate-red fix attempt → branch reverted, issue needs-human, queue continues.
5. Full queue dry-run (echo model) → morning report counts match run log exactly.
Pass = outcome verified by tests/gate/log diff, not agent self-report.
