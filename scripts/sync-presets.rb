#!/usr/bin/env ruby
# frozen_string_literal: true

require 'json'
require 'open3'

ROOT = File.expand_path('..', __dir__)
PRESETS_TXT = File.join(ROOT, 'presets', 'default-zabuns.txt')
STORE_JS = File.join(ROOT, 'src', 'lib', 'templates-store.js')
JSC_BIN = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'

def find_executable_in_path(cmd)
  ENV.fetch('PATH', '').split(File::PATH_SEPARATOR).each do |dir|
    next if dir.empty?
    candidate = File.join(dir, cmd)
    return candidate if File.file?(candidate) && File.executable?(candidate)
  end
  nil
end

def resolve_js_runtime
  preferred = ENV['REWRITE_JS_RUNTIME'].to_s.strip.downcase
  node_bin = find_executable_in_path('node')
  jsc_bin = File.executable?(JSC_BIN) ? JSC_BIN : nil

  case preferred
  when 'node'
    return node_bin ? { kind: 'node', bin: node_bin } : nil
  when 'jsc'
    return jsc_bin ? { kind: 'jsc', bin: jsc_bin } : nil
  else
    return { kind: 'node', bin: node_bin } if node_bin
    return { kind: 'jsc', bin: jsc_bin } if jsc_bin
    nil
  end
end
SLOTS_PER_TAB = 20
START_MARK = '// === PRESET_TABS_START ==='
END_MARK = '// === PRESET_TABS_END ==='

HEADER_GUIDE = <<~TEXT
  // ============================================================================
  // #RE:WRITE 定型タブ（7タブ・各最大20枠 / 厳選収録）編集用マスタテキスト
  // ----------------------------------------------------------------------------
  // 【ご自身で個別修正する手順（2ステップ）】
  //   1. このファイルを普通のメモ帳・エディタで編集して保存する
  //      - 改行や記号のエスケープ（\\n など）は一切不要です
  //      - アプリ内の「設定 → テキスト一括入出力」から書き出した書式をそのまま貼れます
  //      - 定型タブには個人情報誤送信防止のため @ペルソナ は使わないでください
  //      - スロット番号は [1]〜[20] まで指定できます（未使用枠は省略可）
  //   2. ターミナルで以下を1回実行するだけ（反映・品質チェック・本番HTML再ビルドを自動実行）:
  //        ./scripts/update-presets.sh
  // ============================================================================
TEXT

if ARGV.include?('--export')
  runtime = resolve_js_runtime
  if runtime.nil?
    warn "ERROR: No JS runtime found (install Node.js or run on macOS with jsc at #{JSC_BIN})"
    exit 1
  end
  out, err, status = if runtime[:kind] == 'node'
                       Open3.capture3(
                         runtime[:bin], '-e',
                         "const fs=require('fs'),vm=require('vm');vm.runInThisContext(fs.readFileSync('src/lib/templates-store.js','utf8'));console.log(JSON.stringify(globalThis.TemplatesStore.createDefaultTabs()));",
                         chdir: ROOT
                       )
                     else
                       Open3.capture3(
                         runtime[:bin], '-e',
                         "load('src/lib/templates-store.js'); print(JSON.stringify(TemplatesStore.createDefaultTabs()));",
                         chdir: ROOT
                       )
                     end
  unless status.success?
    warn "ERROR: Failed to export presets from templates-store.js: #{err}"
    exit 1
  end
  exported_tabs = JSON.parse(out)
  buf = [HEADER_GUIDE.rstrip]
  exported_tabs.each do |tab|
    buf << ''
    buf << "=== タブ: #{tab['name']} ==="
    tab['slots'].each_with_index do |sl, idx|
      next if sl['label'].to_s.strip.empty? && sl['text'].to_s.strip.empty?
      buf << ''
      buf << "[#{idx + 1}] #{sl['label']}"
      buf << sl['text']
    end
  end
  File.write(PRESETS_TXT, buf.join("\n") + "\n", encoding: 'UTF-8')
  puts "[PRESET EXPORT OK] Exported #{exported_tabs.length} tabs from src/lib/templates-store.js -> presets/default-zabuns.txt"
  exit 0
end

unless File.exist?(PRESETS_TXT)
  warn "ERROR: Preset file not found: #{PRESETS_TXT}"
  exit 1
end

raw = File.read(PRESETS_TXT, encoding: 'UTF-8').gsub(/\r\n?/, "\n")
tabs = []
current_tab = nil
current_slot_idx = nil
current_label = nil
current_lines = []

flush_slot = lambda do
  if current_tab && !current_slot_idx.nil?
    text = current_lines.join("\n").sub(/\A\n+/, '').sub(/\n+\z/, '')
    current_tab[:slots][current_slot_idx] = { label: current_label, text: text }
  end
  current_slot_idx = nil
  current_label = nil
  current_lines = []
end

raw.each_line do |line|
  l = line.chomp
  if (m = l.match(/\A===\s*タブ:\s*(.+?)\s*===\s*\z/))
    flush_slot.call
    current_tab = {
      id: "tab-default-#{tabs.length + 1}",
      name: m[1].strip,
      slots: Array.new(SLOTS_PER_TAB) { { label: '', text: '' } }
    }
    tabs << current_tab
    next
  end
  next unless current_tab

  if (m = l.match(/\A\[(\d{1,2})\]\s*(.+?)\s*\z/))
    slot_num = m[1].to_i
    if slot_num >= 1 && slot_num <= SLOTS_PER_TAB
      flush_slot.call
      current_slot_idx = slot_num - 1
      current_label = m[2].strip
      next
    end
  end

  current_lines << l unless current_slot_idx.nil?
end
flush_slot.call

errors = []
errors << "Expected at least 1 preset tab, found #{tabs.length}" if tabs.empty?
tabs.each_with_index do |tab, ti|
  errors << "Tab ##{ti + 1} name exceeds 14 chars: #{tab[:name]}" if tab[:name].length > 14
  populated_count = 0
  tab[:slots].each_with_index do |sl, si|
    next if sl[:label].empty? && sl[:text].empty?
    populated_count += 1
    tag = "[#{tab[:name]} / ##{si + 1} #{sl[:label]}]"
    if sl[:label].empty? || sl[:text].empty?
      errors << "#{tag} is partially empty (both label and text are required)"
      next
    end
    errors << "#{tag} label exceeds 20 chars (#{sl[:label].length})" if sl[:label].length > 20
    errors << "#{tag} text exceeds 1000 chars (#{sl[:text].length})" if sl[:text].length > 1000
    if sl[:text].match?(/(^|[\s、。！？「『（(])@[^\s#＠@.,:;!?()\[\]{}「」『』、。]+/)
      errors << "#{tag} contains @persona gem (prohibited in preset tabs)"
    end
  end
  errors << "Tab ##{ti + 1} (#{tab[:name]}) has no populated slots" if populated_count == 0
end

unless errors.empty?
  warn "ERROR: Preset validation failed:"
  errors.each { |e| warn "  - #{e}" }
  exit 1
end

def js_single_quote(str)
  escaped = str
    .gsub('\\', '\\\\\\\\')
    .gsub("'", "\\\\'")
    .gsub("\n", '\\n')
  "'#{escaped}'"
end

lines_out = []
lines_out << '    return ['
tabs.each_with_index do |tab, ti|
  lines_out << '      {'
  lines_out << "        id: #{js_single_quote(tab[:id])},"
  lines_out << "        name: #{js_single_quote(tab[:name])},"
  lines_out << '        slots: ['
  tab[:slots].each_with_index do |sl, si|
    comma = si < tab[:slots].length - 1 ? ',' : ''
    lines_out << '          {'
    lines_out << "            label: #{js_single_quote(sl[:label])},"
    lines_out << "            text: #{js_single_quote(sl[:text])}"
    lines_out << "          }#{comma}"
  end
  lines_out << '        ]'
  tab_comma = ti < tabs.length - 1 ? ',' : ''
  lines_out << "      }#{tab_comma}"
end
lines_out << '    ];'
generated_block = "#{START_MARK}\n#{lines_out.join("\n")}\n    #{END_MARK}"

src = File.read(STORE_JS, encoding: 'UTF-8')
start_idx = src.index(START_MARK)
end_idx = src.index(END_MARK)
if start_idx.nil? || end_idx.nil? || end_idx < start_idx
  warn "ERROR: Could not find #{START_MARK} ... #{END_MARK} markers in #{STORE_JS}"
  exit 1
end

updated = src[0...start_idx] + generated_block + src[(end_idx + END_MARK.length)..-1]
File.write(STORE_JS, updated, encoding: 'UTF-8')

total_slots = tabs.sum { |t| t[:slots].length }
puts "[PRESET SYNC OK] Synced #{tabs.length} tabs / #{total_slots} zabuns from presets/default-zabuns.txt -> src/lib/templates-store.js"
