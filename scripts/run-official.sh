#!/usr/bin/env bash
# Official run launcher — 6.5h duration (buffer over 6h minimum).
# Observe tracing is isolated/non-blocking: only if FI keys already in env.
# Abort Observe (unset FI_*) if rehearsal was network-blocked; never debug mid-window.
set -euo pipefail
export OMEGA_FI_CAPTURE_CONTENT=false
export NIGHT_RPD_ALREADY_USED="${NIGHT_RPD_ALREADY_USED:-9}" # smoke<=6 + triage<=3
export FI_PROJECT_NAME="${FI_PROJECT_NAME:-afterhours}"
chmod go-w "$HOME" || true
exec node src/cli.js night --live --omega --pace-ms 720000 --duration-ms 23400000 --run-id official-20dec
