#!/usr/bin/env ruby
# frozen_string_literal: true

require 'fileutils'

ROOT = File.expand_path('..', __dir__)
SRC_DIR = File.join(ROOT, 'src')
HELPER_DIR = File.join(ROOT, 'gps-helper')
WEB_DIR = File.join(ROOT, 'dist', 'web')

FileUtils.rm_rf(WEB_DIR)
FileUtils.mkdir_p(WEB_DIR)

Dir.glob(File.join(SRC_DIR, '**', '*'), File::FNM_DOTMATCH).sort.each do |src_path|
  next if File.directory?(src_path)
  base = File.basename(src_path)
  next if base == '.' || base == '..' || base == '.DS_Store'

  rel = src_path.sub("#{SRC_DIR}/", '')
  dest = File.join(WEB_DIR, rel)
  FileUtils.mkdir_p(File.dirname(dest))
  FileUtils.cp(src_path, dest)
end

%w[share.html gps-helper.html].each do |helper_file|
  helper_src = File.join(HELPER_DIR, helper_file)
  next unless File.file?(helper_src)

  FileUtils.cp(helper_src, File.join(WEB_DIR, helper_file))
end

# Support custom domain CNAME from either src/CNAME or repository root CNAME
root_cname = File.join(ROOT, 'CNAME')
web_cname = File.join(WEB_DIR, 'CNAME')
if !File.file?(web_cname) && File.file?(root_cname)
  FileUtils.cp(root_cname, web_cname)
end

# Disable Jekyll processing on GitHub Pages
File.write(File.join(WEB_DIR, '.nojekyll'), '')

# Stamp dist/web/index.html local CSS/JS and dist/web/sw.js cache name so GitHub Pages 10-min HTTP cache never serves stale builds
build_stamp = begin
  sha = `git -C "#{ROOT}" rev-parse --short HEAD 2>/dev/null`.strip
  ts = Time.now.utc.strftime('%Y%m%d%H%M%S')
  sha.empty? ? ts : "#{sha}-#{ts}"
rescue StandardError
  Time.now.utc.strftime('%Y%m%d%H%M%S')
end

web_index = File.join(WEB_DIR, 'index.html')
if File.file?(web_index)
  idx_html = File.read(web_index, encoding: 'UTF-8')
  idx_html = idx_html.gsub(/(<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'])(\.\/[^"'?#]+\.(?:js|css))(["'])/i) do
    "#{Regexp.last_match(1)}#{Regexp.last_match(2)}?v=#{build_stamp}#{Regexp.last_match(3)}"
  end
  File.write(web_index, idx_html, encoding: 'UTF-8')
end

web_sw = File.join(WEB_DIR, 'sw.js')
if File.file?(web_sw)
  sw_js = File.read(web_sw, encoding: 'UTF-8')
  sw_js = sw_js.sub(/var CACHE_NAME\s*=\s*'[^']+';/, "var CACHE_NAME = 'rewrite-app-#{build_stamp}';")
  File.write(web_sw, sw_js, encoding: 'UTF-8')
end

file_count = Dir.glob(File.join(WEB_DIR, '**', '*'), File::FNM_DOTMATCH).count do |p|
  File.file?(p) && !%w[. ..].include?(File.basename(p))
end
puts "[WEB BUILD OK] dist/web/ (#{file_count} files ready for GitHub Pages & Capacitor, stamp=#{build_stamp})"
