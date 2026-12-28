#!/usr/bin/env ruby
# frozen_string_literal: true

require 'json'
require 'open3'
require 'time'
require 'tempfile'
require 'pathname'

ROOT = File.expand_path('..', __dir__)
CONFIG_PATH = File.join(ROOT, 'loop', 'config.json')
STATE_PATH = File.join(ROOT, 'loop', 'state.json')
HISTORY_PATH = File.join(ROOT, 'loop', 'history.md')
LAST_VERIFY_PATH = File.join(ROOT, 'loop', 'last-verify.json')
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

JS_RUNTIME = resolve_js_runtime

config = JSON.parse(File.read(CONFIG_PATH, encoding: 'UTF-8'))
state = File.exist?(STATE_PATH) ? JSON.parse(File.read(STATE_PATH, encoding: 'UTF-8')) : {}
guardrails = config['guardrails'] || {}
bundle_rel = config['bundle_output'] || 'dist/google-sites-embed.html'
bundle_path = File.join(ROOT, bundle_rel)

results = {}
all_errors = []

def glob_rel(pattern)
  Dir.chdir(ROOT) { Dir.glob(pattern).sort }
end

# ------------------------------------------------------------------------------
# Gate 1: Build (GitHub Pages / Capacitor dist/web + Standalone HTML)
# ------------------------------------------------------------------------------
web_out, web_err, web_status = Open3.capture3('ruby', File.join(ROOT, 'scripts', 'build-web.rb'), chdir: ROOT)
build_out, build_err, build_status = Open3.capture3('ruby', File.join(ROOT, 'scripts', 'build.rb'), chdir: ROOT)
if web_status.success? && build_status.success? && File.exist?(bundle_path) && File.size(bundle_path) > 0
  results['build'] = {
    'status' => 'pass',
    'bytes' => File.size(bundle_path),
    'message' => [web_out.strip, build_out.strip].reject(&:empty?).join(' | ')
  }
else
  err_msgs = []
  err_msgs << (web_err.empty? ? web_out : web_err).strip unless web_status.success?
  err_msgs << (build_err.empty? ? build_out : build_err).strip unless build_status.success?
  err_msg = err_msgs.reject(&:empty?).join(' ; ')
  results['build'] = { 'status' => 'fail', 'errors' => [err_msg] }
  all_errors << "build: #{err_msg}"
end

# ------------------------------------------------------------------------------
# Gate 2: JS Syntax Check via Node.js (preferred) or JavaScriptCore (jsc)
# ------------------------------------------------------------------------------
syntax_errors = []
checked_scripts = 0

if JS_RUNTIME.nil?
  syntax_errors << "No JS runtime found (install Node.js or run on macOS with jsc at #{JSC_BIN})"
else
  source_js_files = glob_rel('src/**/*.js')
  inline_scripts = []
  if File.exist?(bundle_path)
    bundle_html = File.read(bundle_path, encoding: 'UTF-8')
    bundle_html.scan(/<script\b(?![^>]*\bsrc=)[^>]*>(.*?)<\/script>/im).each_with_index do |match, idx|
      code = match[0]
      next if code.strip.empty?
      inline_scripts << { label: "#{bundle_rel} inline <script> ##{idx + 1}", code: code }
    end
  end

  checked_scripts = source_js_files.length + inline_scripts.length

  if JS_RUNTIME[:kind] == 'node'
    payload = JSON.generate({
      files: source_js_files,
      inlines: inline_scripts.map { |s| { label: s[:label], code: s[:code] } }
    })
    node_checker = <<~JS
      const fs = require('fs');
      const vm = require('vm');
      const input = JSON.parse(fs.readFileSync(0, 'utf8'));
      const errors = [];
      for (const f of input.files) {
        try {
          new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f });
        } catch (err) {
          errors.push(f + ': ' + (err && err.message ? err.message : String(err)));
        }
      }
      for (const item of input.inlines) {
        try {
          new vm.Script(item.code, { filename: item.label });
        } catch (err) {
          errors.push(item.label + ': ' + (err && err.message ? err.message : String(err)));
        }
      }
      process.stdout.write(JSON.stringify(errors));
    JS
    out, err, status = Open3.capture3(JS_RUNTIME[:bin], '-e', node_checker, stdin_data: payload, chdir: ROOT)
    if status.success?
      begin
        parsed_errs = JSON.parse(out)
        syntax_errors.concat(parsed_errs) if parsed_errs.is_a?(Array)
      rescue JSON::ParserError
        syntax_errors << "Node syntax checker returned invalid output: #{out.strip}"
      end
    else
      syntax_errors << "Node syntax checker failed: #{(err.empty? ? out : err).strip}"
    end
  else
    # Check all source JS files (use relative ASCII paths to avoid jsc UTF-8 argv issues)
    source_js_files.each do |js_rel|
      out, err, status = Open3.capture3(
        JS_RUNTIME[:bin], '-e', 'new Function(readFile(arguments[0]));', '--', js_rel,
        chdir: ROOT
      )
      unless status.success?
        syntax_errors << "#{js_rel}: #{(err.empty? ? out : err).strip}"
      end
    end

    # Also verify inline <script> blocks inside the built Google Sites bundle
    inline_scripts.each do |item|
      Tempfile.create(['gs_inline_', '.js']) do |tf|
        tf.write(item[:code])
        tf.flush
        out, err, status = Open3.capture3(
          JS_RUNTIME[:bin], '-e', 'new Function(readFile(arguments[0]));', '--', tf.path,
          chdir: ROOT
        )
        unless status.success?
          syntax_errors << "#{item[:label]}: #{(err.empty? ? out : err).strip}"
        end
      end
    end
  end
end

if syntax_errors.empty?
  results['js_syntax'] = { 'status' => 'pass', 'checked' => checked_scripts, 'runtime' => JS_RUNTIME[:kind] }
else
  results['js_syntax'] = { 'status' => 'fail', 'checked' => checked_scripts, 'runtime' => JS_RUNTIME ? JS_RUNTIME[:kind] : 'none', 'errors' => syntax_errors }
  syntax_errors.each { |e| all_errors << "js_syntax: #{e}" }
end

# ------------------------------------------------------------------------------
# Gate 3: Unit Tests via Node.js (preferred) or JavaScriptCore (jsc)
# ------------------------------------------------------------------------------
test_files = glob_rel('tests/*.test.js')
if JS_RUNTIME.nil?
  results['unit_tests'] = { 'status' => 'fail', 'errors' => ['No JS runtime found for unit tests'] }
  all_errors << 'unit_tests: No JS runtime found'
elsif test_files.empty?
  results['unit_tests'] = { 'status' => 'fail', 'errors' => ['No test files found in tests/*.test.js'] }
  all_errors << 'unit_tests: No test files found'
else
  cmd = if JS_RUNTIME[:kind] == 'node'
          [JS_RUNTIME[:bin], File.join('tests', 'runner.js'), *test_files]
        else
          [JS_RUNTIME[:bin], File.join('tests', 'runner.js'), '--', *test_files]
        end
  out, err, status = Open3.capture3(*cmd, chdir: ROOT)
  parsed = nil
  begin
    parsed = JSON.parse(out.lines.last.to_s)
  rescue JSON::ParserError
    parsed = nil
  end

  if status.success? && parsed && parsed['failed'].to_i == 0
    results['unit_tests'] = {
      'status' => 'pass',
      'runtime' => JS_RUNTIME[:kind],
      'total' => parsed['total'],
      'passed' => parsed['passed'],
      'failed' => 0
    }
  else
    failure_msgs = if parsed && parsed['failures'].is_a?(Array) && !parsed['failures'].empty?
                     parsed['failures'].map { |f| "#{f['name']}: #{f['error']}" }
                   else
                     [(err.empty? ? out : err).strip]
                   end
    results['unit_tests'] = {
      'status' => 'fail',
      'runtime' => JS_RUNTIME[:kind],
      'total' => parsed ? parsed['total'] : 0,
      'passed' => parsed ? parsed['passed'] : 0,
      'failed' => parsed ? parsed['failed'] : failure_msgs.length,
      'errors' => failure_msgs
    }
    failure_msgs.each { |e| all_errors << "unit_tests: #{e}" }
  end
end

# ------------------------------------------------------------------------------
# Gate 4: Google Sites Compatibility & Security Audit
# ------------------------------------------------------------------------------
audit_errors = []
audit_warnings = []

if File.exist?(bundle_path)
  bundle_html = File.read(bundle_path, encoding: 'UTF-8')
  bundle_bytes = File.size(bundle_path)
  limit_kb = (guardrails['bundle_size_limit_kb'] || 512).to_f
  if (bundle_bytes / 1024.0) > limit_kb
    audit_errors << "Bundle size #{(bundle_bytes / 1024.0).round(2)} KB exceeds limit #{limit_kb} KB"
  end

  if guardrails['require_zero_external_relative_assets'] != false
    bundle_html.scan(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i).flatten.each do |src|
      unless src.start_with?('http://', 'https://', '//')
        audit_errors << "Unresolved relative script src in bundle: #{src}"
      end
    end
    bundle_html.scan(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["']/i).flatten.each do |href|
      unless href.start_with?('http://', 'https://', '//', 'data:')
        audit_errors << "Unresolved relative link href in bundle: #{href}"
      end
    end
  end

  unless bundle_html =~ /<meta\b[^>]*name\s*=\s*["']viewport["']/i
    audit_errors << 'Missing <meta name="viewport"> for responsive Google Sites rendering'
  end

  unless bundle_html.include?('box-sizing: border-box') || bundle_html.include?('box-sizing:border-box')
    audit_errors << 'Missing box-sizing: border-box rule in CSS'
  end
else
  audit_errors << "Bundle file missing: #{bundle_rel}"
end

# Inspect source JS for Google Sites iframe-unsafe patterns
glob_rel('src/**/*.js').each do |rpath|
  js_file = File.join(ROOT, rpath)
  lines = File.readlines(js_file, encoding: 'UTF-8')
  lines.each_with_index do |line, idx|
    lineno = idx + 1
    prev_line = idx > 0 ? lines[idx - 1] : ''
    allow_storage = line.include?('google-sites-audit: allow-storage') ||
                    prev_line.include?('google-sites-audit: allow-storage')
    allow_history = line.include?('google-sites-audit: allow-history') ||
                    prev_line.include?('google-sites-audit: allow-history')

    if line =~ /\b(window\.top\.|parent\.document)\b/
      audit_errors << "#{rpath}:#{lineno}: Cross-origin iframe unsafe access (#{$1})"
    end
    if !allow_history && line =~ /\bhistory\.(pushState|replaceState)\b/
      audit_errors << "#{rpath}:#{lineno}: Avoid history.#{$1} inside Google Sites sandboxed iframe"
    end
    if line =~ /\bdocument\.write\s*\(/
      audit_errors << "#{rpath}:#{lineno}: Forbidden document.write() call"
    end
    if line =~ /\beval\s*\(/
      audit_errors << "#{rpath}:#{lineno}: Forbidden eval() call"
    end
    if guardrails['forbid_raw_storage_outside_helper'] != false && !allow_storage
      if line =~ /\b(localStorage|sessionStorage)\b/
        audit_errors << "#{rpath}:#{lineno}: Direct #{$1} usage detected; use SafeStorage instead"
      end
    end
    if line =~ /\.innerHTML\s*=/
      audit_warnings << "#{rpath}:#{lineno}: innerHTML assignment detected (prefer textContent to avoid XSS)"
    end
  end
end

# Verify GitHub Pages / PWA dist/web/ required files and subpath-safe relative paths
required_web_files = %w[
  dist/web/index.html
  dist/web/share.html
  dist/web/manifest.webmanifest
  dist/web/sw.js
  dist/web/.nojekyll
  dist/web/assets/icon-192.png
  dist/web/assets/icon-512.png
]
required_web_files.each do |rel_web|
  unless File.file?(File.join(ROOT, rel_web))
    audit_errors << "Missing required GitHub Pages/PWA file: #{rel_web}"
  end
end

%w[src/index.html gps-helper/share.html].each do |html_rel|
  html_full = File.join(ROOT, html_rel)
  next unless File.file?(html_full)

  content = File.read(html_full, encoding: 'UTF-8')
  content.scan(/\b(?:href|src)\s*=\s*["'](\/[^\/"'][^"']*)["']/i).flatten.each do |abs_path|
    audit_errors << "#{html_rel}: Root-absolute path '#{abs_path}' breaks GitHub Pages subpath (/rewrite/); use relative './...'"
  end
end

if audit_errors.empty?
  results['google_sites_audit'] = {
    'status' => 'pass',
    'warnings' => audit_warnings
  }
else
  results['google_sites_audit'] = {
    'status' => 'fail',
    'errors' => audit_errors,
    'warnings' => audit_warnings
  }
  audit_errors.each { |e| all_errors << "google_sites_audit: #{e}" }
end

# ------------------------------------------------------------------------------
# Aggregate Status, Guardrails & State Persistence
# ------------------------------------------------------------------------------
required_gates = config['required_gates'] || %w[build js_syntax unit_tests google_sites_audit]
all_passed = required_gates.all? { |g| results[g] && results[g]['status'] == 'pass' }

now_iso = Time.now.iso8601
iteration = state['iteration'].to_i + 1
error_signature = all_passed ? nil : all_errors.join(' | ')
consecutive_same = if all_passed
                     0
                   elsif error_signature == state['last_error_signature']
                     state['consecutive_same_error'].to_i + 1
                   else
                     1
                   end

max_iter = (guardrails['max_iterations'] || 5).to_i
max_same = (guardrails['max_consecutive_same_errors'] || 2).to_i

new_status = if all_passed
               'passed'
             elsif consecutive_same >= max_same || iteration >= max_iter
               'blocked_needs_human'
             else
               'failed_retryable'
             end

bundle_bytes = File.exist?(bundle_path) ? File.size(bundle_path) : 0
new_state = {
  'status' => new_status,
  'current_task' => state['current_task'] || 'Webアプリ開発',
  'iteration' => iteration,
  'consecutive_same_error' => consecutive_same,
  'last_error_signature' => error_signature,
  'last_verified_at' => now_iso,
  'gates' => results.transform_values { |v| v['status'] },
  'bundle_bytes' => bundle_bytes
}

File.write(STATE_PATH, "#{JSON.pretty_generate(new_state)}\n", encoding: 'UTF-8')

report = {
  'verified_at' => now_iso,
  'iteration' => iteration,
  'status' => new_status,
  'all_passed' => all_passed,
  'gates' => results,
  'errors' => all_errors
}
File.write(LAST_VERIFY_PATH, "#{JSON.pretty_generate(report)}\n", encoding: 'UTF-8')

# Append row to loop/history.md
if File.exist?(HISTORY_PATH)
  note = all_passed ? 'All gates passed' : all_errors.first.to_s.gsub('|', '/')[0, 80]
  row = "| #{now_iso} | #{iteration} | #{new_status} | #{results['build']['status']} | #{results['js_syntax']['status']} | #{results['unit_tests']['status']} | #{results['google_sites_audit']['status']} | #{(bundle_bytes / 1024.0).round(2)} KB | #{note} |\n"
  File.open(HISTORY_PATH, 'a', encoding: 'UTF-8') { |f| f.write(row) }
end

# Print clean summary
puts '============================================================'
puts " LOOP VERIFICATION REPORT (Iteration ##{iteration}) -> #{new_status.upcase}"
puts '============================================================'
required_gates.each do |gate|
  r = results[gate]
  tag = r['status'] == 'pass' ? 'PASS' : 'FAIL'
  extra = case gate
          when 'build'
            r['bytes'] ? " (#{(r['bytes'] / 1024.0).round(2)} KB)" : ''
          when 'js_syntax'
            rt = r['runtime'] ? ", #{r['runtime']}" : ''
            " (#{r['checked']} scripts checked#{rt})"
          when 'unit_tests'
            rt = r['runtime'] ? ", #{r['runtime']}" : ''
            " (#{r['passed']}/#{r['total']} passed#{rt})"
          when 'google_sites_audit'
            w = (r['warnings'] || []).length
            w > 0 ? " (#{w} warnings)" : ' (clean)'
          else
            ''
          end
  puts "  [#{tag}] #{gate}#{extra}"
  Array(r['errors']).each { |e| puts "         -> #{e}" }
end
puts '------------------------------------------------------------'
if new_status == 'blocked_needs_human'
  puts '  [GUARDRAIL TRIGGERED] Stop condition reached. Escalate to human review.'
end

exit(all_passed ? 0 : 1)
