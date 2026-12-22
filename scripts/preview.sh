#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ruby "$SCRIPT_DIR/build-web.rb"
ruby "$SCRIPT_DIR/build.rb"
if command -v node >/dev/null 2>&1; then
  exec node "$SCRIPT_DIR/preview.js" "$@"
else
  exec ruby "$SCRIPT_DIR/preview.rb" "$@"
fi
