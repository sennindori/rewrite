#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ruby -r json -e '
  root = ARGV[0]
  state = JSON.parse(File.read(File.join(root, "loop/state.json")))
  cfg = JSON.parse(File.read(File.join(root, "loop/config.json")))
  backlog = File.read(File.join(root, "loop/backlog.md"))
  done_cnt = backlog.scan(/^- \[x\]/i).length
  todo_cnt = backlog.scan(/^- \[ \]/).length
  puts "=== Loop Engineering Status ==="
  puts "Status     : #{state["status"]}"
  puts "Task       : #{state["current_task"]}"
  puts "Iteration  : #{state["iteration"]} / #{cfg.dig("guardrails", "max_iterations")}"
  puts "Backlog    : #{done_cnt} done, #{todo_cnt} remaining"
  puts "Bundle     : #{(state["bundle_bytes"].to_i / 1024.0).round(2)} KB (limit #{cfg.dig("guardrails", "bundle_size_limit_kb")} KB)"
  puts "Gates      : #{state["gates"].map { |k, v| "#{k}=#{v}" }.join(", ")}"
  puts "Last Check : #{state["last_verified_at"] || "never"}"
' "$ROOT_DIR"
