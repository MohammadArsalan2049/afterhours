# Authorship audit — AfterHours + afterhours-target (19 Dec 2026)

Honest audit requested by the Claude second review
(`docs/claude-second-review-19dec.md`). Method: GitHub connector read tool
`list_commits` (`/opt/hatch/bin/github call-read-tool --name list_commits`)
for `MohammadArsalan2049/afterhours` (16 commits) and
`MohammadArsalan2049/afterhours-target` (5 commits), cross-checked against
the project docs (`docs/claude-review-19dec.md`,
`docs/claude-second-review-packet.md`, README history). No live PR, run or
push was made for this audit.

## The caveat that matters

**Git author proves almost nothing here.** Every commit in both repos shows
author/committer `MohammadArsalan2049`, because pushes went through Arsalan's
GitHub account / the Muse GitHub connector. That includes code written by
Tirion headless and docs written by Muse. So authorship below is attributed
from (a) commit messages that say "Tirion fix", (b) the wiring notes in the
review packets ("all src/ written by Tirion headless"), and (c) the known
exceptions — not from the git author field. Anyone verifying should read it
that way.

## Exceptions, plainly

- **Initial scaffold / core was built by Muse on 19 Dec 2026**
  (`71932e3`, "AfterHours core: scout, janitor loop, verifier and morning
  report"). The old README line "every `src/` change is written by Tirion /
  Muse writes no `src/` code" was **wrong for that first core commit** and
  has been corrected in the README.
- **After that core, `src/` fixes and wiring were written by Tirion
  headless** (`tirion --prompt`), per commit messages and the second-review
  packet. Tirion is the main builder/coding agent from that point on, and
  every fix in the overnight run is meant to go through Tirion.
- **Config files** (`package.json`, `sonar-project.properties`, licence,
  repo settings) were set up by Muse / Arsalan, not Tirion.
- **Tests, docs, evidence and this audit** were written by Muse.
- **Target seed:** the seeded legacy app was prepared under Muse
  orchestration and **expanded by Tirion** (the two "Grow …" commits);
  target README/docs are Muse's. The seeded flaws are disclosed in both
  READMEs — see the seeded disclosure there.
- **Manual git operations** (repo creation, chunked pushes, moving the
  standalone target copy out of `afterhours`) were done by Muse via the
  GitHub connector under Arsalan's account. That is why several commits
  repeat the same message minutes apart: they are push chunks, not separate
  pieces of work.
- **Claude was review-only** (19 Dec review + second review): architecture
  critique and go/no-go conditions, no code, no commits.
- **Omega** (`@future-agi/omega-*`) is the agent workflow runtime;
  **Gemini Flash-Lite** (free tier) is the model behind Tirion. Neither is a
  commit author.

## `MohammadArsalan2049/afterhours` — 16 commits

Times are UTC as returned by GitHub (IST = UTC+5:30, so the 18 Dec evening
UTC commits are 19 Dec IST).

| Commit | Date (UTC) | Message | Attributed authorship |
|---|---|---|---|
| `d3bd865` | 2026-12-18T20:09:30Z | Initial commit | Repo creation — Muse manual git op (exception) |
| `71932e3` | 2026-12-18T20:09:32Z | AfterHours core: scout, janitor loop, verifier and morning report | **Muse — initial scaffold/core (exception, see above)** |
| `bcb9a29` | 2026-12-18T20:43:24Z | Tirion fix: simplify scout regexes flagged by SonarQube S8786 | Tirion headless (message says so) |
| `b5ece93` | 2026-12-18T21:53:50Z | AfterHours wiring: tests, rehearsal logs and target setup | Mixed bundle: `src/` wiring by Tirion headless per docs; tests/logs/docs by Muse; pushed by Muse |
| `e832aa8` | 2026-12-18T21:53:58Z | AfterHours wiring: tests, rehearsal logs and target setup | Same mixed bundle, second push chunk (same attribution) |
| `c4c3320` | 2026-12-19T00:13:48Z | AfterHours wiring: diff guard, PR gate and hardened janitor loop | `src/` by Tirion headless per second-review packet; pushed by Muse |
| `b23f574` | 2026-12-19T00:13:58Z | Update README and add review notes and official rules checklist | Muse docs |
| `6a60c4f` | 2026-12-19T00:20:53Z | Tirion fix: crypto jitter, absolute exec paths, dedupe janitor helpers | Tirion headless (message says so) |
| `e0cd9b7` | 2026-12-19T00:24:05Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (move/delete chunk 1/8) |
| `2acf1c1` | 2026-12-19T00:24:29Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 2/8) |
| `2801a36` | 2026-12-19T00:24:37Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 3/8) |
| `1f6fd35` | 2026-12-19T00:24:45Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 4/8) |
| `2ab97f7` | 2026-12-19T00:24:56Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 5/8) |
| `32b3604` | 2026-12-19T00:25:04Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 6/8) |
| `07f28cd` | 2026-12-19T00:25:11Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 7/8) |
| `845c0f4` | 2026-12-19T00:25:21Z | Move standalone target copy out of afterhours (separate target repo) | Muse manual git op (chunk 8/8; current main head at audit time) |

## `MohammadArsalan2049/afterhours-target` — 5 commits

| Commit | Date (UTC) | Message | Attributed authorship |
|---|---|---|---|
| `cbd1cf9` | 2026-12-19T00:23:32Z | Initial commit | Repo creation — Muse manual git op |
| `bd2dc16` | 2026-12-19T00:23:33Z | Add seeded legacy sample app for AfterHours overnight cleanup | Seeded legacy app prepared under Muse orchestration (disclosed seed, not a Tirion "fix") |
| `1e4464f` | 2026-12-19T00:27:00Z | Grow seeded legacy app so Sonar flags a real overnight queue | Tirion-expanded seed |
| `8509575` | 2026-12-19T00:34:40Z | Note Sonar project key in README | Muse docs |
| `4054284` | 2026-12-19T00:36:44Z | Grow legacy helpers in the seeded sample app | Tirion-expanded seed (current main head at audit time) |

## What this audit does and does not claim

- It does **not** claim Tirion wrote the initial core, the config, the
  tests, the docs, or the seed scaffold. It does claim Tirion wrote the
  post-core `src/` fixes/wiring and expanded the target seed, based on
  commit messages and the review-packet wiring notes.
- Bundled wiring commits (`b5ece93`, `e832aa8`, `c4c3320`) mix Tirion `src/`
  changes with Muse tests/docs/logs in single pushes, so per-file
  attribution inside those commits rests on the docs, not on git metadata.
  Future run commits should stay one-issue-per-PR so this stays auditable.
- No commit in either repo is attributed to Claude (review-only) or to
  Omega/Gemini directly (runtime/model, not authors).

## Addendum — supervised PR rehearsal (19 Dec 2026)
- Target PR #1 green throwaway: Muse comment change, merged ba2992d.
- Target PR #2 red throwaway: Muse deliberate eval, closed, needs-human issue #3.
- Target PR #4 real S2245 fix: Tirion session sess_75b2103cc82b2640 wrote the 1-line change; Muse inspected diff, opened/merged PR after gate OK, squash baccaac9.
- AfterHours diff-guard whitelist extension: Tirion session sess_fb003257c6f686b8.
