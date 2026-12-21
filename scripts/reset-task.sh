#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: ./scripts/reset-task.sh \"<task-name>\"" >&2
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TASK_NAME="$1"

ruby -r json -e '
  root, task_name = ARGV
  state_path = File.join(root, "loop", "state.json")
  prev = File.exist?(state_path) ? JSON.parse(File.read(state_path, encoding: "UTF-8")) : {}
  next_state = {
    "status" => "ready",
    "current_task" => task_name,
    "iteration" => 0,
    "consecutive_same_error" => 0,
    "last_error_signature" => nil,
    "last_verified_at" => prev["last_verified_at"],
    "gates" => {
      "build" => "pending",
      "js_syntax" => "pending",
      "unit_tests" => "pending",
      "google_sites_audit" => "pending"
    },
    "bundle_bytes" => prev["bundle_bytes"].to_i
  }
  File.write(state_path, "#{JSON.pretty_generate(next_state)}\n", encoding: "UTF-8")
  puts "[LOOP RESET] Task switched to: #{task_name} (iteration=0)"
' "$ROOT_DIR" "$TASK_NAME"
