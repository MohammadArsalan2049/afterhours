#!/usr/bin/env bash
# Supervisor for the official unattended run (added 21 Dec after official-20dec
# was hard-killed ~16 min in: janitor + Tirion died within seconds, no stack,
# stale lock, heartbeats stopped — external kill/OOM/reap, not a code exception).
#
# Guarantees:
#  - If the janitor dies for ANY reason, relaunch with the SAME run-id:
#    runNight resumes from checkpoint (hash chain continues, run.resume logged,
#    finished issues skipped, in-flight issue retried). This is the documented
#    pull-the-plug resume, disclosed in the supervisor log.
#  - Watchdog: heartbeats land every 5 min; if the run log is stale > STALE_SEC
#    while the process is alive, kill its process group and relaunch.
#  - Stops only when checkpoint finishedAt is set, or MAX_RESTARTS exhausted.
# Launch detached so it survives the launching shell/agent:
#   setsid nohup scripts/supervise-official.sh > runs/$RUN_ID.supervisor.out 2>&1 < /dev/null &
set -uo pipefail
cd "$(dirname "$0")/.."

RUN_ID="${RUN_ID:-official-21dec}"
DURATION_MS="${DURATION_MS:-23400000}"   # 6.5h, buffer over 6h minimum
PACE_MS="${PACE_MS:-720000}"
STALE_SEC="${STALE_SEC:-600}"            # 2 missed heartbeats
MAX_RESTARTS="${MAX_RESTARTS:-20}"
BACKOFF_SEC="${BACKOFF_SEC:-30}"
export OMEGA_FI_CAPTURE_CONTENT=false
export NIGHT_RPD_ALREADY_USED="${NIGHT_RPD_ALREADY_USED:-0}"
export FI_PROJECT_NAME="${FI_PROJECT_NAME:-afterhours}"
unset FI_API_KEY FI_SECRET_KEY 2>/dev/null || true   # Observe OFF, never half-on
chmod go-w "$HOME" || true

LOG="runs/${RUN_ID}.jsonl"
CKPT="runs/${RUN_ID}.checkpoint.json"
SLOG="runs/${RUN_ID}.supervisor.log"
mkdir -p runs
slog() { echo "$(date -u +%FT%TZ) $*" >> "$SLOG"; }

finished() { [[ -f "$CKPT" ]] && grep -q '"finishedAt": "' "$CKPT"; }

slog "supervisor.start run=$RUN_ID durationMs=$DURATION_MS paceMs=$PACE_MS staleSec=$STALE_SEC pid=$$"
attempt=0
while true; do
  if finished; then slog "supervisor.done checkpoint finishedAt set"; exit 0; fi
  attempt=$((attempt+1))
  if [[ "$attempt" -gt $((MAX_RESTARTS+1)) ]]; then
    slog "supervisor.giveup restarts exhausted"; exit 1
  fi
  slog "supervisor.launch attempt=$attempt"
  if [[ -n "${SUPERVISOR_CMD:-}" ]]; then
    setsid bash -c "$SUPERVISOR_CMD" >> "runs/${RUN_ID}.out" 2>&1 &
  else
    setsid node src/cli.js night --live --omega --pace-ms "$PACE_MS" \
      --duration-ms "$DURATION_MS" --run-id "$RUN_ID" >> "runs/${RUN_ID}.out" 2>&1 &
  fi
  child=$!
  slog "supervisor.child pid=$child"
  # Watchdog loop
  while kill -0 "$child" 2>/dev/null && [[ "$(awk '{print $3}' /proc/$child/stat 2>/dev/null)" != "Z" ]]; do
    sleep "${POLL_SEC:-30}"
    if [[ -f "$LOG" ]]; then
      age=$(( $(date +%s) - $(stat -c %Y "$LOG") ))
      if [[ "$age" -gt "$STALE_SEC" ]]; then
        slog "watchdog.stale ageSec=$age killing pgid=$child"
        kill -KILL -- "-$child" 2>/dev/null || kill -KILL "$child" 2>/dev/null || true
        break
      fi
    fi
  done
  wait "$child" 2>/dev/null; code=$?
  slog "supervisor.child_exit code=$code attempt=$attempt"
  if finished; then slog "supervisor.done checkpoint finishedAt set"; exit 0; fi
  slog "supervisor.restart_in ${BACKOFF_SEC}s (checkpoint resume, same run-id)"
  sleep "$BACKOFF_SEC"
done
