#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ruby "${SCRIPT_DIR}/sync-presets.rb"
"${SCRIPT_DIR}/verify.sh"
