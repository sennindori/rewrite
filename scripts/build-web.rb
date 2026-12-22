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

file_count = Dir.glob(File.join(WEB_DIR, '**', '*'), File::FNM_DOTMATCH).count do |p|
  File.file?(p) && !%w[. ..].include?(File.basename(p))
end
puts "[WEB BUILD OK] dist/web/ (#{file_count} files ready for GitHub Pages & Capacitor)"
