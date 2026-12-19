# Omega diff-review — gated OFF for official run (Claude 7th plan)

Built by Tirion 19 Dec (sess_dbd7f8cc344bb2b6): `src/core/diff-review.js`
+ janitor `omega.review` log + reject→needs-human/restore + Omega wiring.
Fail-open: reviewer error/unparseable ⇒ approve (logged `fallback:true`).
Planted tests: 6/6 (3 bad rejectable, 3 good approvable) + fail-open,
`tests/diff-review.test.js`.

**Gate NOT met:** live e2e impossible before freeze — Gemini free-tier
RPD (500/day) exhausted 19 Dec evening (provider error, retry ~18.5 h,
reset 13:30 IST 20 Dec); no Gemini spend after 13:30 IST 20 Dec before
the run. So reviewer ships **OFF by default** (`--diff-review` opt-in
only, flag default flipped by Muse, disclosed). Enable only after a
live e2e rehearsal post-run / retry slot 21 Dec. Untested veto in the
official window would risk rejecting good fixes.
