#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
exec ruby "$SCRIPT_DIR/verify.rb" "$@"
