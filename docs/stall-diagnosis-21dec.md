# AfterHours official-20dec stall — diagnosis & fix (21 Dec 2026, v1.1.0)

## Verdict
Run was **hard-killed externally** ~16 min in (OOM / runtime reap of the detached
process tree). Not a code exception, not a hang, not quota, not VM restart.
No relaunch done; awaiting Arsalan's confirmed start time tonight.

## Evidence timeline (UTC; IST = +5:30)
- 17:13:25 run.start, queue 21, triage live-fallback-deterministic, pace effective 900000ms (budget guard raised 720000).
- Issue 1 (S5443 reports.js:105): Tirion exit 1, 80,129 tokens, diff-guard rejected 203>60 lines, needs-human issue #22 filed 17:14:17. Correct behaviour.
- Heartbeats 17:18:25, 17:23:26, 17:28:26 (5-min interval, current=null during pace sleep).
- 17:29:17 issue.start #2 (S5443 reports.js:150), checkpoint saved. Pace sleep worked exactly (15 min).
- 17:29:18.269 Tirion child pid 3555 started; crash-inbox marker created; last Tirion event 17:29:21.617 (startup, pre-model, credential_seeds_installed); run.json stopped_at_ms=null, failed=false.
- Telemetry child 3600 stopped 17:29:21.191.
- No heartbeat 17:33, no tirion.done, no stack in runs/official-20dec.out (only Omega tool-journal warning), stale runs/.janitor.lock (pid 2168) never released => `finally` never ran => SIGKILL-class death of BOTH janitor and Tirion within seconds.
- Hash chain valid (17 lines), Sonar target 21→21, afterhours gate OK/0, 0 PRs merged, 1 needs-human, logged span 0.26h < 6h requirement.
- VM systemd start 23:44 UTC is ~6h after silence began — not the cause. VM memory is tight (8GB total, ~667MB available observed 21 Dec; Tirion binary 640MB) making OOM plausible; runtime reaping of PPID-1 detached tree is the other candidate. Cannot distinguish from surviving logs; fix covers both.

## Flaws found & fixed (v1.1.0)
1. **No supervisor** — single detached process, death = dead night. FIX: `scripts/supervise-official.sh` relaunches same run-id on any death (checkpoint resume, hash chain continues, run.resume logged), watchdog kills+relaunches if run log stale >600s (2 missed heartbeats), stops only on checkpoint finishedAt or 20 restarts, all events in `runs/<id>.supervisor.log` (disclosed pull-the-plug resume). `scripts/run-official.sh` now execs supervisor, RUN_ID default official-21dec.
2. **Zombie child fooled watchdog** (found in testing): kill -0 succeeds on zombies. FIX: also check /proc/<pid>/stat state != Z.
3. **Tirion promise could hang forever**: resolved only on `close`, which never fires if a grandchild inherits stdout pipe; timeout kill had no resolve fallback. FIX: resolve on `exit`+2s grace, and timeout+10s forced finish(75), once-guarded.
4. **Unbounded stdout/stderr accumulation** in tirion.js (OOM risk). FIX: 256KB tail cap.
5. **Heartbeat unref'd**: Node could exit silently if pending fixer lost last ref'd handle. FIX: heartbeat ref'd.
6. **Crash burned an attempt**: in-flight issue kept attempts=1, second crash => needs-human. FIX: on resume, in-flight `fixing` issue requeued with attempts-1.
7. **Diff-guard rejection (203 lines)**: prompt didn't forbid whole-file rewrite. FIX: prompt now "minimal diff <40 lines, no rewrite/reformat" (kept under prompt-length test cap).

## Tests (all zero-Gemini)
- npm test: **53/53 pass** (52 before + new regression: tirion resolves on exit without close).
- Supervisor kill test: stub kill -9 twice => relaunched attempts 2,3, stopped on finishedAt, exit 0.
- Watchdog test: stale log (age 1201s > 10s test threshold) => pgid killed, relaunched, finished, exit 0.
- Preflight: ALL PASS (node 24, home 750, tirion present, token file 600, diff-review OFF, Sonar afterhours 0/gate OK, target 21 preserved).

## Relaunch prep (NOT launched)
- Fresh run-id `official-21dec` (do not reuse official-20dec checkpoint), 6.5h, pace 720000, diff-review OFF, Observe OFF, NIGHT_RPD_ALREADY_USED=0 (Gemini reset 13:30 IST 21 Dec; triage ≤3).
- Launch only after Arsalan confirms exact start time:
  `cd ~/workspace/night-shift && RUN_ID=official-21dec setsid nohup scripts/run-official.sh > runs/official-21dec.supervisor.out 2>&1 < /dev/null &`
- Recommend parent also set 30-min cron watchdog checks during window (report-only if alive; resume supervisor if dead) + completion check ~6.6h after start.
- Version: package.json bumped to 1.1.0. Local workspace is not a git repo, so no git tag created here — parent to commit/push/tag `v1.1.0-supervisor-fix` on MohammadArsalan2049/afterhours before launch (Sonar gate must stay OK/0 after push; re-run preflight after).
- Deadline 23 Dec 23:59 IST; tonight 21→22 Dec run leaves 22 Dec for demo/submit.

## Claude 12th review — conditional GO implementation (21 Dec morning)
Cause stated honestly as **unconfirmed, consistent with external kill** (OOM not proven; dmesg not permitted, journal has no entries for the window, VM restarted 03:33 UTC 21 Dec).
- **systemd system service** `scripts/systemd/afterhours-official.service` (+ `install.sh`): Restart=on-failure, RestartSec=45, StartLimitBurst=5/h, KillMode=control-group, MemoryHigh=3G/MemoryMax=4G, OOMScoreAdjust=-500, enabled for reboot-resume, NOT started (awaiting Arsalan's launch time). Clean finish exit 0 does not restart.
- Heartbeats now log `rssMB` + `bootId`; `run.resume` logs prev event, gapSec, bootId, rssMB.
- Tirion SIGKILL => exit 137, `retryLater=true`, signal recorded.
- **Kill tests (transient systemd unit, stub janitor, zero Gemini):** kill -9 janitor => supervisor relaunched attempt 2 (exit 137 logged); kill -9 supervisor main PID => systemd relaunched supervisor+janitor in ~6s; checkpoint finishedAt + kill child => supervisor exit 0, unit inactive (no restart loop); crash-loop stub => failed after StartLimitBurst.
- MemoryMax enforcement NOT proven in this container (80M cap did not kill an 800MB hog) — unit sets it, do not claim containment.
- Tests 53/53. Preflight ALL PASS (Sonar afterhours 0/gate OK, target 21).
- Soak: `runs/soak-21dec.log` (21 min, past 16-min death mark).
- Launch (only on Arsalan's confirmed time): `systemctl start afterhours-official`; monitor heartbeat age/RSS at 5/10/20/30/60 min; abort on 2 deaths in first hour, heartbeat missing >10 min, >15 min no state change outside declared wait, secret in logs, or afterhours gate red. After finish: `systemctl disable afterhours-official`.

## Claude memory review — implemented 21 Dec ~10:25 IST (launch 13:45 IST, after 13:30 reset)
- **Swap:** already active — 1GiB partition, ~640MB free. Adding a 2GiB swapfile
  attempted (btrfs NOCOW + mkswap OK) but `swapon` = Operation not permitted in
  this container; file removed. No zram device. Swappiness=1 (host-set, read-only).
- **Free memory:** nothing local to free — visible RSS is hatch daemon ~334MB +
  systemd/journal ~15MB; MemAvailable is driven by other host tenants and swings
  344MB→1006MB within minutes (soak saw 6.6GB→1.1GB). drop_caches read-only.
  Re-measure at launch; if avail <500MB, delay a few minutes and re-check.
- **Tirion size correction:** 611MB is the binary file size, not RSS.
  `tirion --version` maxRSS 31MB, `--help` 36MB (ru_maxrss). Real-fix peak still
  unmeasured; prior smoke/shakedown fixes completed on this VM. External watcher
  `~/.afterhours/memwatch.sh` samples avail/swap/tirion+janitor RSS every 30s to
  `runs/official-21dec.memwatch.log` during the run (start it at launch) so peak
  is measured on the official run itself. No pre-launch live fix: it would burn
  post-reset quota/queue inside the 13:30–13:45 window and delay launch.
- **OOM protection:** unit OOMScoreAdjust=-500 (whole tree; within tree the kernel
  still prefers the largest RSS = Tirion worker over the small janitor).
  Worker-positive adjust would need a code change or binary wrapper — not done
  post-freeze. MemoryMax=4G/MemoryHigh=3G remain in unit but enforcement is NOT
  real here: retested, 400MB allocation survived a 100M MemoryMax scope.
- **Janitor heap cap (config):** `NODE_OPTIONS=--max-old-space-size=512` added to
  unit (repo + installed, daemon-reloaded, enabled/inactive verified);
  npm test 53/53 under the cap.
- **Counters:** launch 13:45 IST is after the 13:30 IST Gemini reset, so
  NIGHT_RPD_ALREADY_USED=0 is correctly seeded (janitor.js seeds state from env).
  No official-21dec run files/checkpoint/lock exist — fresh genesis.
- **Kernel evidence:** `docs/attempt1-kernel-evidence.txt` — journalctl -k has no
  entries for the window, dmesg not permitted, only current boot listed.
  Cause stays "unconfirmed, consistent with external kill / memory pressure".
- Abort criteria unchanged + Claude's: avail <150MB sustained or heavy swap
  thrash, 2 deaths in first hour, heartbeat missing >10min, >15min no state
  change outside declared wait. Single automatic recovery = resilience.
