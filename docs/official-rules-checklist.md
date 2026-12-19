# Night Shift — Official Rules Checklist + Full Event Record (re-verified/expanded 19 Dec 2026)

Team: **404 Sleep Not Found** (Arsalan + Shivangi Kulkarni + Samruddhi Pokharne, 3/4, code EY3W6W). Project: **AfterHours**.
Instruction from Arsalan (19 Dec): remember every official rule/point across the website pages and work only according to that.

## Sources checked (official first)
1. Main page: https://www.wemakedevs.org/hackathons/nightshift (crawled 18 Dec 20:10 UTC)
2. Rules: https://www.wemakedevs.org/hackathons/nightshift/rules
3. Resources: https://www.wemakedevs.org/hackathons/nightshift/resources
4. Official blog walkthrough: https://www.wemakedevs.org/blogs/how-to-build-agents-that-pick-up-after-a-crash
5. Tirion docs: http://www.tirioncode.com/docs/ , Vortex: http://www.tirioncode.com/docs/vortex/ , install: http://www.tirioncode.com/reference/getting-started/install/
6. Vortex update: WeMakeDevs Telegram post 17 Dec (mirror: https://tele.garden/en/telegram/channel/wemakedevs ) + Night Shift update mail reported 18 Dec.
7. Omega: linked from Resources (GitHub, quickstart, cookbook recipes 39/41/45/46/52, npm CLI, PyPI client).

## Dates / timezone (exact)
- [ ] Hacking started **Thu 17 Dec 2026, 12:01 AM IST**.
- [ ] Submissions close **Wed 23 Dec 2026, 11:59 PM IST**. Submit evening of 23rd, not at deadline.
- [ ] Online, free. Tirion free in beta, Omega open source, SonarQube Cloud free for public projects. **Model usage is ours to pay** — or free local Ollama/LM Studio. Plan: free-tier Gemini Flash-Lite, no billing attached, deterministic Omega steps to save quota.

## Eligibility / team
- [ ] Rules/main/FAQ: **open to everyone, anywhere, no particular job title needed**; "built for platform engineers, SREs and developers, and open to everyone."
- [ ] Solo or team **up to 4**; **each person on one team only**; **every team member registers individually** with a WeMakeDevs account.
- ⚠️ **CONFLICT (unchanged):** official blog says "If you're a working professional who graduated in 2026 or earlier, you can register…" Main page + Rules + FAQ impose no such restriction. Treat Rules/FAQ as governing, but a Discord confirmation for students is still the safe closure. Arsalan chose to skip this for now and build first.
- [ ] Blog also says "run **at least two agents** on Omega" — main page says "small team of agents". AfterHours has Scout/Fixer/Verifier/Reporter roles, so satisfied either way.

## The 9 hard rules (Rules page, verbatim substance)
1. Open to everyone. Solo or teams up to 4, each person one team.
2. Hacking 17 Dec 12:01 AM IST → 23 Dec 11:59 PM IST. Planning beforehand OK, but **code, agents and SonarQube project must be created during the hackathon**.
3. **Built with Tirion; agents run on Omega.** Both mandatory — one tool only = cannot win any prize.
4. Repo **public**, **open-source licence**, **README**, **no secrets committed**.
5. **Main branch passes the event's SonarQube quality gate; cannot change/weaken that gate.**
6. Agents **unattended ≥6 hours** during hackathon, **log to show it**.
7. Demo **≤3 minutes** showing Tirion, agents running, pull-the-plug. **Feedback form when submitting.**
8. **No employer's code, data or secrets.** Personal repo / OSS fork / sample fine; must be a real repo we're allowed to use (not necessarily production).
9. **Faked logs, staged demos or recycled projects = disqualification.**

## Mandatory tools — how each must appear
- [ ] **Tirion = main build tool.** Other AI coding tools allowed only if Tirion is main **and listed in README** (FAQ). README must honestly list Muse support (architecture/hard bugs/review) and any other tool.
- [ ] **Omega = runtime.** Agents with clear roles + handoffs, progress saved, no finished work repeated after restart, long run + readable log (25 pts).
- [ ] **SonarQube Cloud connected to public repo; gate passing on main** for final commit. Exact event gate thresholds are **not published** on main/rules/resources pages — do not assume Sonar-way numbers; verify in dashboard once imported. Never weaken gate.
- [ ] Winning tier ("Best", 20 pts together): Omega agents read SonarQube results **and** hand every code change to Tirion (`tirion --prompt` headless, Recipe 52 pattern), nothing merges until SonarQube passes.

## ⚠️ Vortex update (change vs earlier brief)
- Earlier brief: connect Tirion to SonarQube via `/config vortex` / TDM, verify Vortex enabled on free org.
- **Update (17 Dec Telegram + 18 Dec mail): "If you've been stuck getting Vortex access, you don't need it anymore, skip that step completely."** Instead: public GitHub repo → sign up SonarQube Cloud with GitHub (free public) → import repo → submit SonarQube Cloud project link with gate passing on main.
  - Signup: https://www.sonarsource.com/products/sonarqube/cloud/signup-free
  - Guide: https://docs.sonarsource.com/sonarqube-cloud/getting-started/github
- Tirion docs still describe Vortex as optional integration ("prompts go ahead without it" where org doesn't offer it). So: **Vortex/TDM connection is NOT a submission requirement.** Blog's "Use TDM to connect" line is superseded by the update. Optional only if it works easily; never block on it.

## 6-hour unattended run
- [ ] **≥6 hours in a row**, during hackathon, agents untouched. Log with timestamps (save in `runs/` in repo).
- [ ] Agents asking a question is fine, but **answering counts as touching** — run must be configured to never need answers (fail-on-ask / needs-human queue).
- [ ] Machine stays awake, disk persists (blog). Heartbeats/pacing OK; log must be genuine — faked log = DQ.
- [ ] Keep credentials/private checkpoints out of submitted logs (blog: include safe portions).

## Pull-the-plug test
- [ ] Stop program mid-job (e.g. close terminal / kill), restart, agents carry on from last saved step **without redoing finished work**.
- [ ] Show in demo. **Top finalists: judges run it themselves** — must work on a fresh checkout, idempotent side effects (stable IDs), checkpoint after every step/issue.

## Repo / README / licence
- [ ] Public GitHub repo **started during hackathon** (afterhours created 17 Dec ✓, core pushed 19 Dec main `71932e3`).
- [ ] Open-source licence file (MIT in repo ✓).
- [ ] README: what agents do, how to run them, setup steps, `.env.example`, other AI tools listed, seeded target disclosed honestly.
- [ ] No secrets committed, ever. Keys only in local `.env` / protected storage.

## Demo video (≤3 min)
Must show, per main page + blog order:
1. The one chore + outcome/report someone gets.
2. **Tirion building the project** (+ passing SonarQube gate).
3. **Agents at work** on Omega.
4. **Pull-the-plug**: stop mid-job, restart, resume from last saved step (longest segment; show log last completed → next step).
5. **6-hour timestamps + morning report** readable on screen.
- Staged demo = DQ. Record real runs.

## Morning report (bonus: AirPods 5 per member)
- [ ] Agents leave report: what they did, fixed, needs attention; show in demo.
- Judged separately: clear, useful, **honest about failures**, fun. Short beats wins-only.

## Social post prize (Keychron keyboard)
- [ ] Post on **both X and LinkedIn**, say it's for Night Shift, **tag Sonar, Future AGI and WeMakeDevs in both**.
  - X: @SonarSource, @FutureAGI_, @WeMakeDevs. LinkedIn: Sonar, Future AGI, WeMakeDevs pages.
- [ ] **Before submissions close**; add both post links at submission. Best post wins (WeMakeDevs picks).

## Star draw
- [ ] Star Omega on GitHub before close → random registered participant wins Apple HomeView. (Arsalan answered "No" to starring question at registration — starring now is his choice, not assumed.)

## Judging (100 pts, finalists)
| Pts | Criterion | Judge |
|---|---|---|
| 25 | Tirion + SonarQube: Tirion central, issues found/fixed visibly, gate passes on real code not near-empty repo | Sonar |
| 25 | Omega: clear roles/handoffs, checkpointing, no repeat after restart, long run + readable log | Future AGI |
| 20 | Tools together: Good built Tirion/runs Omega → Better Omega reads SonarQube → Best every change via Tirion, merge only on gate pass | Sonar + Future AGI |
| 20 | Would a real team leave it running? Real chore, trustworthy | WeMakeDevs |
| 10 | Demo ≤3 min, both tools + pull-the-plug | WeMakeDevs |
- Stages: basics check (public repo, gate, Omega, 6h log, pull-the-plug, demo, feedback) → shortlist → finalists scored. Tie-break: higher "together" score. Morning report + social judged separately.

## Prizes
- Best use of both tools **$1,500**; Best Tirion **$1,000**; Best Omega **$1,000** (cash). Highest total wins both-tools; Sonar picks Tirion, Future AGI picks Omega.
- **One cash prize per team max**; any qualifying team can also win either bonus (Morning Report AirPods 5/member, or Social Keychron). Shared within team; cash value if shipping impossible.
- Headline "$5,000 in prizes" on Resources/hackathons listing vs itemised $3,500 cash + gadgets — itemised list governs.

## Setup — who does what
### Arsalan (only he can)
1. ✅ GitHub App access to all repos (done 19 Dec; core pushed).
2. Free Gemini API key: https://aistudio.google.com/apikey — create key, **no billing, never paste in chat**, tell Muse "key created" for secure local setup.
3. SonarQube Cloud: sign up with GitHub, import `MohammadArsalan2049/afterhours` (free public), confirm main analysis + gate status. No Vortex step.
4. Optional: star Omega; Discord student-eligibility confirmation; final submit click + feedback form answers in his words.
5. Demo recording presence/voice if wanted; social posts approval (photos/tags rule).
### Muse
1. Install Tirion (Linux: `curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh`, `tirion doctor`), connect free model key securely, use Tirion as main builder from now on — keep evidence/commits.
2. Omega: Node ≥22.18 ✓, packages `@future-agi/omega-core/-sdk/-memory` pinned (never `@omega/*`), workflow + checkpoint + `runs/` log.
3. One live issue end-to-end: Scout reads SonarQube → Tirion `--prompt` fix → tests/coverage → gate check → merge only if green.
4. Genuine ≥6h unattended run with pacing/heartbeats, spend/quota cap, needs-human queue; kill/resume rehearsal.
5. README/licence/.env.example honesty, morning report, demo script, submission packet prep. **Never register/submit/post without Arsalan's go-ahead.**

## Submission checklist (by 23 Dec 11:59 PM IST, target evening)
- [ ] Public repo link (started in hackathon, licence, README, other AI tools listed, no secrets)
- [ ] SonarQube Cloud project link, **gate Passed on main** (final commit SHA matches)
- [ ] Run log ≥6h unattended, timestamps, in `runs/`, safe portions only
- [ ] Demo video ≤3 min (Tirion + agents + pull-the-plug + gate + report)
- [ ] Feedback form: Tirion + Omega — what worked, broke, missing
- [ ] Optional: X + LinkedIn post links (both, tagged, before close)
- [ ] Optional: Omega starred
- [ ] Submit on WeMakeDevs project page

## Conflicts / changes vs night-shift-full-brief.md (17 Dec)
1. **Vortex: brief said connect + verify Day 1 → now explicitly NOT needed** (17 Dec update). Biggest change; removes a blocker.
2. **Eligibility conflict unchanged**: blog "working professional graduated 2026 or earlier" vs Rules/FAQ "open to everyone, no job title". Still unresolved officially; Discord confirm remains optional safety.
3. Blog adds "**at least two agents**" (main: "small team") — AfterHours satisfies both.
4. Resources page as fetched lists Omega links + help channels; no Tirion/Sonar section visible in fetched text — use main page Get Started + Sonar signup/guide links above.
5. Registered count grew (~2,486 → 3,712 on rules/resources crawl); headline $5,000 vs $3,500 itemised cash unchanged.
6. Everything else in brief (9 rules, judging, prizes, 6h, pull-the-plug, demo, feedback, social tags, DQ) **confirmed unchanged** on current official pages.


---
# FULL EVENT RECORD — every detail, not just rules (expanded 19 Dec 2026)
Arsalan clarification 19 Dec: remember each and every detail about the event. Source URL per section; ⚠️ = conflict/gap.

## 1. Overview / theme / sponsors
Source: https://www.wemakedevs.org/hackathons/nightshift
- Title/tagline: "Night Shift: Build AI agents that work while you sleep."
- Dec 17–23, 2026 · Online · free · one-week hackathon.
- Sponsored by **Sonar** and **Future AGI** (logos in header). Organizer WeMakeDevs.
- Audience line: "Built for platform engineers, SREs and developers, and open to everyone."
- Core pitch: build a small team of AI agents that takes care of a boring developer job overnight; write it with Tirion (Sonar's coding agent), run it on Omega (Future AGI's agent framework), wake up to code that's checked and holds up.
- Problem framing: sorting GitHub issues, updating old packages, fixing flaky tests, keeping docs up to date; hard part is trusting what agents did unwatched.
- Two tools, two jobs: **Build it with Tirion. Run it on Omega.**
- Tirion claims on page: free coding agent from Sonar; code quality/security checks built in; trims what model reads, Sonar says cuts cost per attempt by **10–33%**.
- Omega claims: open-source framework for agent teams running hours/days; saves progress; crash at 3 AM → carry on from stopped point.
- How a night shift works (4 steps): 1 Pick a chore (real recurring dev job) → 2 Build crew with Tirion (agents on Omega; SonarQube checks each GitHub push) → 3 Clock out (≥6h alone + log) → 4 Pull the plug (stop mid-job in demo, restart, carry on not start over).
- Page section numbering as fetched: 01 Challenge, 02 Prizes, 03 Get started, 04 Judging, **06 FAQ** — ⚠️ no 05 section in fetched text (possibly schedule/workshops behind login or omitted); no workshop/kickoff times published on fetched pages.
- Registered count: dynamic; Resources search snippet showed **3,712 registered** (18 Dec crawl), earlier ~2,382–2,486. Do not quote as fixed.
- Hackathons listing: https://www.wemakedevs.org/hackathons lists "Night Shift Hackathon Remote Dec 16–23, $5,000 in prizes including Apple AirPods and HomeView!" ⚠️ listing start Dec 16 vs hacking start Dec 17 12:01 AM IST on event page — event page governs.
- Official LinkedIn announcement (16 Dec): "Night Shift goes live tomorrow, bringing together 1,500+ developers… Open to students, working professionals, and developers worldwide." https://www.linkedin.com/posts/wemakedevs_night-shift-goes-live-tomorrow-bringing-activity-7538928954393452544-MptW — ⚠️ this supports student eligibility, contradicting blog line (see Eligibility).

## 2. Schedule / timeline
Source: main page + FAQ + Rules (URLs above).
- Hacking starts **Thu 17 Dec 2026, 12:01 AM IST**.
- Submissions close **Wed 23 Dec 2026, 11:59 PM IST**.
- FAQ: kickoff stream + sponsor workshops will run, all recorded, watch anytime. ⚠️ No dates/times/links for kickoff/workshops on fetched main/rules/resources pages — check Discord/mail for recordings.
- No daily submission/report required; single final submission.
- ⚠️ No winner-announcement date, judging dates, or prize-delivery timeline published on fetched pages.
- Registration: Register button top of main page with WeMakeDevs account; every team member registers. ⚠️ Registration closing time separate from submission close not stated on fetched pages.

## 3. Eligibility / team / registration
Sources: main FAQ, Rules, Terms https://www.wemakedevs.org/terms , blog, LinkedIn post.
- Anyone, anywhere in world; no particular job title needed.
- Solo or team up to **4**; each person on **one team only** (Rules).
- Every member registers individually with WeMakeDevs account (FAQ/blog).
- Terms §2: platform account requires **18+**, or under-18 only with parent/guardian consent confirmed by checkbox; not directed at under-13.
- ⚠️ CONFLICT: blog closing line "If you're a working professional who graduated in 2026 or earlier, you can register…" vs main/Rules/FAQ "open to everyone" vs official LinkedIn "Open to students, working professionals, and developers worldwide." Weight of official sources = students allowed; blog line appears to be copy error. Discord confirmation optional safety, skipped per Arsalan.
- Terms §3: accurate account info, keep credentials confidential, one account per person, notify contact@wemakedevs.org of unauthorized access, suspension for Terms violation.
- Our team: 404 Sleep Not Found, Arsalan + Shivangi Kulkarni + Samruddhi Pokharne (3/4), code EY3W6W.

## 4. Ideas / examples on site (9 starter ideas)
Source: main page "Ideas to start from" — every idea built with Tirion, runs on Omega.
1. Tech debt night crew — Omega reads SonarQube issues nightly, picks safe ones, Tirion fixes, gate stays green. (= AfterHours core)
2. Dependency night watch — outdated/vulnerable packages, Tirion updates, PR only when checks pass.
3. Flaky test hunter — rerun tests overnight, find random failures, Tirion fixes. (= AfterHours module)
4. Issue triage desk — label GitHub issues, spot duplicates, reproduce bugs, Tirion drafts simple fixes.
5. Overnight incident watcher — watch logs, note what went wrong, Tirion drafts SonarQube-checked fix for morning approval.
6. Docs drift fixer — after merge compare code/docs, Tirion updates mismatches.
7. Pull request babysitter — watch open PRs, check fails → Tirion fixes + pushes again. (= AfterHours module)
8. Alert triage desk — group noisy overnight alerts, Tirion drafts fix/runbook checked by SonarQube.
9. Config drift checker — compare Kubernetes/Terraform config vs running, Tirion PR fix checked by SonarQube.
- Starter prompt on main page ("Set it up with one prompt"): paste into Tirion in empty folder — Node.js Omega agent team, install @future-agi/omega-core/-sdk/-memory (never @omega scope), reference github.com/future-agi/omega recipes 39 + 41, two agents, save progress to disk, timestamped log in runs/, README + .env.example, plan first then build, keep SonarQube checks passing.

## 5. Prizes — all categories, bonus, draw
Source: main page Prizes + FAQ.
- One challenge, **three cash prizes + two bonus prizes + HomeView draw**.
- Best use of both tools: **$1,500 cash**. Best use of Tirion: **$1,000 cash**. Best use of Omega: **$1,000 cash**.
- Bonus Best Morning Report: **AirPods 5 for every team member**. Report = what agents did/fixed/needs attention, shown in demo; funniest/smartest/most useful wins; judged clear/useful/honest/fun; tip short + honest beats wins-only.
  - Report format ideas on site: Slack/Discord message, short email digest with links, one-page dashboard, voice note, comic-strip recap.
- Bonus Best social media post: **Keychron mechanical keyboard** (one). Both X + LinkedIn, say Night Shift, tag Sonar/Future AGI/WeMakeDevs in both, links at submission, posts before submissions close, WeMakeDevs picks best.
  - X handles: @SonarSource, @FutureAGI_, @WeMakeDevs. LinkedIn: Sonar, Future AGI, WeMakeDevs pages (linked from main page).
- Bonus draw Star Omega: star Omega on GitHub before submissions close → **one random registered participant** who starred wins **Apple HomeView**.
- To win any prize project must use **both** tools; one-tool project cannot win.
- Prizes shared within team; each team max **one** of three cash prizes; any qualifying team can also win **either** bonus.
- If prize can't ship to your country → cash value instead.
- Terms §8: prizes not guaranteed, may be substituted equal/greater value, subject to Terms/CoC/event rules; winner responsible for taxes/reporting.
- ⚠️ Headline "$5,000 in prizes" (Resources/hackathons listing/LinkedIn "$5,000 in cash prizes") vs itemised cash $3,500 + gadgets. Itemised list governs; do not promise $5,000 cash.
- ⚠️ No payment method, payout timing, tax forms, or shipping countries published on fetched pages.

## 6. Judging — full detail
Source: main page Judging + Prizes "How to win".
- Qualify first: built with Tirion + repo connected SonarQube + gate passes main; agents on Omega ≥6h alone + log; pull-the-plug pass; demo ≤3 min showing all.
- Good/Better/Best together-tier: Good = built Tirion + runs Omega. Better = Omega agents read SonarQube results (failed checks/open issues) and act. Best = Omega hands every code change to Tirion, nothing merges until SonarQube passes.
- Tip on page: `tirion --prompt` headless so agents call Tirion as command; Omega cookbook Recipe 52 = coding agent as worker.
- Stage 1 Every submission: WeMakeDevs basics check (public repo, passing gate, Omega, 6h log, pull-the-plug, working demo, feedback form).
- Stage 2 Shortlist: put together by WeMakeDevs. ⚠️ Shortlist size/criteria not published.
- Stage 3 Finalists: scored /100 by Sonar + Future AGI + WeMakeDevs; highest total = Best both; Sonar picks Best Tirion from Tirion scores; Future AGI picks Best Omega from Omega scores; top finalists judges run pull-the-plug themselves.
- Scorecard: 25 Tirion+SonarQube (Sonar; Tirion central, issues found/fixed visibly, gate on real code not near-empty repo) · 25 Omega (Future AGI; clear roles/handoffs, progress saved, no repeat after restart, long run readable log) · 20 Together (Sonar+Future AGI; Good/Better/Best) · 20 Real team leave it running (WeMakeDevs; real chore, trustworthy) · 10 Demo (WeMakeDevs; clear ≤3 min, both tools + pull-the-plug).
- Tie-break: higher "work together" score.
- Morning Report + social post judged separately by WeMakeDevs.
- Terms §5: DQ/judging/prize decisions at WeMakeDevs/judges' discretion, final; cheating DQ anytime incl. after winner announced, without prior notice.

## 7. FAQ — every Q&A on main page
Source: https://www.wemakedevs.org/hackathons/nightshift (06 / FAQ)
1. When? Dec 17–23 2026 online, one week; hacking Thu Dec 17 12:01 AM IST, submissions Wed Dec 23 11:59 PM IST.
2. Who can take part? Anyone anywhere; built for platform engineers/SREs/developers, no job title needed.
3. Build on my own? Yes solo or team up to 4.
4. Need to know Tirion/Omega already? No; short getting-started guides in Resources; kickoff stream + sponsor workshops, recorded.
5. Use both? Yes; projects not using both can't win prize.
6. Winners picked? Qualifiers scored /100 by Sonar/Future AGI/WeMakeDevs; highest = both-tools; Sonar picks Tirion, Future AGI picks Omega; together-ness raises score; Morning Report + social picked separately by WeMakeDevs.
7. Free? Yes; Tirion free in beta, Omega open source, SonarQube Cloud free public projects; pay own AI model usage or free local Ollama/LM Studio.
8. "Run on their own 6 hours"? Start agents, don't touch ≥6h in a row during hackathon; log shows timestamps; agents asking fine, answering = touching.
9. Pull-the-plug? Stop mid-job as if crashed, restart, carry on last saved step without redoing finished; show in demo; top finalists judges try themselves.
10. Other AI coding tools? Yes, but Tirion main build tool; list other tools in README.
11. Code from my job? No; own time/computer, no employer code/data/secrets; personal repo/OSS fork/sample fine.
12. Real codebase? Must work on real repo allowed to use (own project/OSS fork/sample app); need not be production.
13. Prizes? $1,500 both / $1,000 Tirion / $1,000 Omega cash; AirPods 5 each member best morning report; Keychron best social; random Omega-star participant Apple HomeView.
14. Register where? Register button top of page, WeMakeDevs account; every team member registers.
15. Help where? WeMakeDevs Discord discord.gg/wemakedevs (Tirion + Omega help channels); Tirion GitHub Discussions recommended; other Sonar products community.sonarsource.com; Omega issue on its repo; links under Getting help in Resources.

## 8. Resources / help / Discord — every link
Source: https://www.wemakedevs.org/hackathons/nightshift/resources
- Headline link: "$5,000 in prizes Plus AirPods 5…, Keychron…, Apple HomeView draw."
- Omega by Future AGI section: Omega on GitHub (https://github.com/future-agi/omega), Quickstart, Docs home, Cookbook (60 ready-to-run recipes), Recipe 39 save progress/recover crash, Recipe 41 run agent every night, Recipe 45 triage desk with handoffs, Recipe 46 planner/solver/verifier team, Recipe 52 run coding agent CLI as worker, How to supervise CLI coding agents, How to schedule nightly agent, How to resume after crash, Omega CLI on npm, Python client on PyPI.
- WeMakeDevs section: Register, Rules.
- Getting help: Discord https://discord.gg/wemakedevs (Tirion + Omega help channels); Tirion GitHub Discussions; Sonar Community https://community.sonarsource.com; Omega GitHub Issues.
- ⚠️ Resources fetched text has **no Tirion or SonarQube setup section** despite main page "Every link you need is on Resources tab" — Tirion/Sonar links come from main Get Started + update post.
- Contact: contact@wemakedevs.org (Terms/Privacy/CoC reporting). Organizer legal entity WeMakeDevs Limited, 128 City Road, London EC1V 2NX, UK.

## 9. Setup links — Tirion / Omega / SonarQube
Sources: main Get Started, Resources, Tirion GitHub https://github.com/tirioncode/tirion , Omega GitHub, Sonar update.
### Tirion (Sonar)
- Site/docs: https://tirioncode.com · https://tirioncode.com/docs/ · reference https://tirioncode.com/reference/ · changelog https://tirioncode.com/changelog/ · releases/discussions on GitHub repo above.
- Desktop app download from Tirion site (easiest per main page); terminal macOS/Linux: `curl -fsSL https://raw.githubusercontent.com/tirioncode/tirion/main/install.sh | sh`; Windows PowerShell command on Tirion site/GitHub.
- Systems: macOS Apple silicon (Desktop macOS 12+), Linux x86_64/ARM64 (Desktop graphical session + glibc 2.31+, installer needs gpg/gpgv), Windows x86_64 + ARM64 Win11+.
- Model choice: API key, sign in ChatGPT or GitHub Copilot, or free local Ollama (main page); LM Studio also FAQ. Tirion free in beta; own model provider charges apply / local model.
- Headless: `tirion --prompt` (agents call as command). Help: `tirion help`, in-session `/help`; update: Desktop prompt, `/update`, or `tirion update install`.
- Repo note: releases/installer repo; Sonar develops Tirion privately, PRs can't merge there.
### Omega (Future AGI)
- Repo https://github.com/future-agi/omega — Apache-2.0, TypeScript framework + Python client, Node.js **22.18+**.
- CLI: `npm i -g @future-agi/omega` → `omega setup` (connect model) → `omega init my-night-shift`.
- Library: `npm install @future-agi/omega-core @future-agi/omega-sdk @future-agi/omega-memory` — never @omega scope.
- Python client: `pip install omega-client` (call served agent; venv on PEP 668 systems).
- OS: macOS/Linux; CI Linux x64; Windows partial. Docker/Homebrew/npx/source installs also documented in repo README.
- Cookbook 60 recipes; event-relevant 39/41/45/46/52 above.
### SonarQube Cloud
- Signup free: https://www.sonarsource.com/products/sonarqube/cloud/signup-free · GitHub guide: https://docs.sonarsource.com/sonarqube-cloud/getting-started/github · community https://community.sonarsource.com
- Flow: public GitHub repo → sign up SonarQube Cloud with GitHub (free public projects) → import repo → analysis/gate on main → submit project link gate passing.
- Blog detail: if automatic analysis available use GitHub integration, else CI instructions; check SonarQube sees main + analysis matches pushed commit; small branch change to see report; submission day gate passing on main.
- ⚠️ Exact event quality-gate thresholds not published anywhere fetched; verify in dashboard, never weaken gate.

## 10. Submission fields / demo / social / feedback
Sources: main page, blog closing, Rules.
- Submit on WeMakeDevs project page before Wed Dec 23 11:59 PM IST:
  1. Public GitHub repo started during hackathon; README explains agents + how to run (+ setup, .env.example, other AI tools listed, licence, no secrets).
  2. SonarQube Cloud project link, quality gate passing main branch.
  3. Run log ≥6h own-work during hackathon (runs/ folder; safe portions only, credentials/private checkpoints local — blog).
  4. Demo video ≤3 min: Tirion building, agents at work, pull-the-plug; blog order: start one chore + end artifact/report, Tirion + passing gate, longest segment stop/restart with log last-completed→next, end 6h timestamps + morning report readable.
  5. Short feedback form Tirion + Omega: what worked, broke, missing; few minutes; goes straight to Sonar + Future AGI teams. ⚠️ Exact form fields not public on fetched pages (login/submission flow).
  6. Optional social: X + LinkedIn post links (both tagged, before close).
  7. Optional draw: Omega starred before close (no field stated; random registered participant).
- ⚠️ Project title/description/team fields, video hosting requirements, file formats/sizes not stated on fetched public pages — verify in submission form before final day.

## 11. Official blog walkthrough — every detail
Source: https://www.wemakedevs.org/blogs/how-to-build-agents-that-pick-up-after-a-crash
- Example: README Checker — PR renames start command, CI passes, README `npm run demo` vs package.json `demo:local` mismatch; inspector agent explains, reviewer checks against original names; checker saves first agent work to disk for restart review.
- Live demo site + Node example download linked (chatgpt.site); comparison runs in browser; paste own files allowed.
- Local run: Node 22.18+, `npm ci`, `node shift.mjs start first-pass`, `cat runs/first-pass.md`; expect `Missing scripts: demo`; clean case `demo:local` → `Missing scripts: none`; restore before drill.
- Failure lesson: `unknown agent` = agents missing from runner config (provider registry vs agents array); checkpoint on `workflow.checkpointed` via tmp-file rename; resume pattern from Omega crash recovery example.
- Needs Node 22.18+, Git, model usable in Tirion; starter Omega Core **1.0.1** (⚠️ older than our pinned 1.4.2 — version drift, our newer pin fine); Bash commands; Windows Tirion PowerShell steps first.
- Setup sequence in blog: install Tirion, mkdir/git init main, run tirion, pick provider, practice repo before kickoff / entry after event opens, push public GitHub, import SonarQube Cloud, ⚠️ "Use TDM to connect Tirion to SonarQube" — superseded by Vortex-not-needed update; Discord Tirion help if connection fails.
- Model example: both agents Qwen 2.5 3B via Ollama (`ollama pull qwen2.5:3b`, `NIGHT_MODEL=ollama:qwen2.5:3b`) or existing Omega provider; drill `PAUSE_FOR_DRILL=1 node shift.mjs start recovery-demo`, wait drill_pause (inspect done, review next), 30s to Ctrl+C, resume same ID, cat jsonl + md; recorded SIGKILL test resumed at review, no second inspector — evidence to show.
- Checkpoint semantics: completed work saved; interrupted-before-checkpoint step may rerun; side effects (notification/PR) need stable ID + check existing before retry.
- Own project: `node shift.mjs start my-repo /path/to/project`, report runs/my-repo.md; report honesty lesson: link finding to check, repair suggestions separate section, repeated finding one line first/last seen.
- Overnight: machine stays awake, disk persists; `bash overnight.sh /path/to/repo` checks every 15 min, per-pass run ID; entry = six consecutive unattended hours, restart drill separately; summary start/end/failed pass IDs; zero-finding pass still timestamp + result; model failure → run ID step in shift log.
- SonarQube in report: gate status next to commit SHA; durable nightly queue → Omega scheduled agent example.
- Closing: eligibility conflict line + at least two agents (see above); demo order; submission list; safe log portions; morning report prize screen time; submit by 11:59 PM IST Wed Dec 23.

## 12. Updates / changelog
- 16 Dec 2026: official LinkedIn "goes live tomorrow, 1,500+ developers, open to students…" + Telegram announcement ($5,000 cash prizes wording, AirPods 5, HomeView, Dec 17–23, register link).
- 17 Dec 2026: Night Shift LIVE posts; **Vortex update** (Telegram + 18 Dec mail): "If you've been stuck getting Vortex access, you don't need it anymore, skip that step completely." Public repo → SonarQube Cloud GitHub signup free public → import → submit link gate passing main. Signup + guide links §9. Resources page pointed to.
- ⚠️ No other rule changes found on official pages fetched 19 Dec; re-check Discord/mail/resources before submission — Terms §13/Privacy §12 allow updates anytime with/without notice.

## 13. Terms / Privacy / IP / licence / CoC
Sources: https://www.wemakedevs.org/terms · https://www.wemakedevs.org/privacy (effective 1 Aug 2026, updated 1 Dec 2026) · https://www.wemakedevs.org/coc
- IP: participants retain full ownership of submissions; submitting grants WeMakeDevs + event sponsors limited non-exclusive worldwide royalty-free licence to access/display/demonstrate/evaluate for judging, promotion, showcasing; ownership not transferred; free to use/licence/publish elsewhere. Platform/branding/trademarks remain WeMakeDevs/licensors.
- Event repo licence: open-source licence required (Rules #4); AfterHours MIT ✓. Omega Apache-2.0.
- Hackathon Terms: no cheating/plagiarism/misrepresentation; DQ anytime incl. post-winner no notice; event-specific rules form part of Terms; decisions final.
- Sponsor data: account/registration data shared with event sponsors **only on opt-in** (registration checkbox or badge scan in-person); sponsors independent controllers.
- Privacy collects: name/email/job/company/location/social-GitHub handles/password credentials; OAuth basic profile (never OAuth password, no posting/reading repos/messages/email/files); event participation; device/IP/logs/cookies; creator-link attribution. Uses: platform/events, updates/marketing (unsubscribe anytime), sponsor sharing opt-in, security, in-person photo/film. Processors: Vercel/Render/Neon Singapore, Cloudflare R2/APAC + analytics/Turnstile, Brevo EU, Sentry US. Retention: account while active (inactive >24mo archive/delete), event registers ≤12mo post-event, accommodations purge ≤14 business days, India DPDPA 48h pre-erasure notice. Rights: access/rectify/erase/object/portability/nominate (India), contact@wemakedevs.org, generally 30 days. Security TLS 1.3, AES-256 at rest, MFA. Complaints ICO/DPBI/EU DPA.
- CoC: six clauses, every event/server/repo, attendees→organizers, first response within 24h; expected respect/collaboration/IP respect; zero tolerance harassment/discrimination/sabotage/plagiarism/malware/spam; consequences warning→expulsion→DQ→permanent removal→law enforcement; report contact@wemakedevs.org with details/evidence/witnesses, confidential; ack 24h, review, action, follow-up.
- Governing law England & Wales, exclusive jurisdiction courts England & Wales. Liability as-is, no indirect/consequential damages to max extent law. Termination/suspension with/without cause/notice for violations; account deletion via settings/contact; submitted projects stay with team without name after erasure.

## 14. Gaps — pages with no detail (verify before relying)
- No kickoff/workshop schedule, recording links, mentor/judge names on fetched pages.
- No submission-form field list, video host/format, feedback-form questions (login-gated).
- No winner announcement date, shortlist size, prize payout/shipping/tax process.
- No exact SonarQube gate thresholds; no Tirion/Sonar section on Resources fetched text.
- Section 05 missing in main page fetched numbering.
- Registration close time (separate from submission) not stated.
- Conflicts summary: eligibility blog vs main/LinkedIn; $5,000 headline vs $3,500 itemised; Dec 16 listing vs Dec 17 hacking; TDM/Vortex blog vs 17 Dec update; Omega 1.0.1 blog vs current versions; registered counts dynamic.
