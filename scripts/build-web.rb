#!/usr/bin/env ruby
# frozen_string_literal: true

require 'fileutils'

ROOT = File.expand_path('..', __dir__)
SRC_DIR = File.join(ROOT, 'src')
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

file_count = Dir.glob(File.join(WEB_DIR, '**', '*')).count { |p| File.file?(p) }
puts "[WEB BUILD OK] dist/web/ (#{file_count} files synced from src/)"
