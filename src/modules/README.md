# Modules — build only after core kill-test passes
- pr-babysitter/: Watcher→Diagnoser→Tirion→Verifier, max 3 attempts/PR.
- flaky-hunter/: Runner matrix→Statistician→Tirion→100x rerun verify.
Both reuse core checkpoint/log/report plumbing; neither blocks 6h core log.
