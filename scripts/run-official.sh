#!/usr/bin/env bash
# Official run launcher — now via supervisor (21 Dec fix, see supervise-official.sh).
# DO NOT launch without Arsalan confirming the exact start time.
# Usage (after his go):  RUN_ID=official-21dec setsid nohup scripts/run-official.sh > runs/official-21dec.supervisor.out 2>&1 < /dev/null &
set -euo pipefail
cd "$(dirname "$0")/.."
export RUN_ID="${RUN_ID:-official-21dec}"
exec scripts/supervise-official.sh
