#!/usr/bin/env bash
# Install (NOT start) the systemd unit. Start only after Arsalan confirms
# exact launch time:  systemctl start afterhours-official
# Enable = autostart/resume on VM reboot during the run window.
# After run finishes: systemctl disable afterhours-official
set -euo pipefail
cd "$(dirname "$0")"
install -m 644 afterhours-official.service /etc/systemd/system/afterhours-official.service
systemctl daemon-reload
systemctl enable afterhours-official
systemctl status afterhours-official --no-pager || true
