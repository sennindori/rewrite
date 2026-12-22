#!/usr/bin/env ruby
# frozen_string_literal: true

require 'json'
require 'fileutils'
require 'pathname'
require 'base64'

ROOT = File.expand_path('..', __dir__)
CONFIG_PATH = File.join(ROOT, 'loop', 'config.json')
config = JSON.parse(File.read(CONFIG_PATH, encoding: 'UTF-8'))

entry_rel = config['entry_html'] || 'src/index.html'
output_rel = config['bundle_output'] || 'dist/google-sites-embed.html'
entry_path = File.join(ROOT, entry_rel)
output_path = File.join(ROOT, output_rel)
entry_dir = File.dirname(entry_path)

unless File.exist?(entry_path)
  warn "ERROR: Entry HTML not found: #{entry_rel}"
  exit 1
end

html = File.read(entry_path, encoding: 'UTF-8')
html = html.gsub(/<!--[\s\S]*?-->/, '').lines.map { |l| l.strip }.reject(&:empty?).join(' ').gsub(/>\s+</, '><').gsub(/\s{2,}/, ' ')
inlined_files = []
missing_files = []

def local_asset?(url)
  return false if url.nil? || url.empty?
  return false if url.start_with?('http://', 'https://', '//', 'data:', 'mailto:', '#')
  true
end

def compact_css(css)
  css
    .gsub(/\/\*[\s\S]*?\*\//, '')
    .gsub(/\s+/, ' ')
    .gsub(/\s*([{}:;,>~])\s*/, '\1')
    .gsub(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3\b/, '#\1\2\3')
    .gsub(/([:,( ])0(\.\d+)/, '\1\2')
    .gsub(/([:,( ])0px\b/, '\10')
    .gsub(/;}/, '}')
    .strip
end

def compact_js(js)
  out = String.new(capacity: js.bytesize)
  i = 0
  n = js.length
  prev_sig = ''
  while i < n
    ch = js[i]
    # String literals ('...' or "...")
    if ch == "'" || ch == '"'
      q = ch
      out << ch
      i += 1
      while i < n
        c = js[i]
        out << c
        if c == '\\' && i + 1 < n
          i += 1
          out << js[i]
        elsif c == q
          i += 1
          break
        end
        i += 1
      end
      prev_sig = q
      next
    end
    # Line comments //
    if ch == '/' && i + 1 < n && js[i + 1] == '/'
      i += 2
      i += 1 while i < n && js[i] != "\n"
      next
    end
    # Block comments /* ... */ (keep google-sites-audit markers)
    if ch == '/' && i + 1 < n && js[i + 1] == '*'
      end_idx = js.index('*/', i + 2)
      end_idx = end_idx ? end_idx + 2 : n
      comment = js[i...end_idx]
      out << comment if comment.include?('google-sites-audit:')
      i = end_idx
      next
    end
    # Regex literals /.../flags (only when preceded by operator/punct/keyword-like boundary)
    if ch == '/' && (prev_sig.empty? || '=(:,[!&|?;{}~^+-*'.include?(prev_sig) || out.end_with?('return ') || out.end_with?('typeof '))
      out << ch
      i += 1
      in_class = false
      while i < n
        c = js[i]
        out << c
        if c == '\\' && i + 1 < n
          i += 1
          out << js[i]
        elsif c == '['
          in_class = true
        elsif c == ']'
          in_class = false
        elsif c == '/' && !in_class
          i += 1
          while i < n && js[i] =~ /[a-z]/i
            out << js[i]
            i += 1
          end
          break
        elsif c == "\n"
          i += 1
          break
        end
        i += 1
      end
      prev_sig = '/'
      next
    end
    # Horizontal whitespace
    if ch == ' ' || ch == "\t" || ch == "\r"
      i += 1
      while i < n && (js[i] == ' ' || js[i] == "\t" || js[i] == "\r")
        i += 1
      end
      nxt = i < n ? js[i] : ''
      if nxt != "\n" && !prev_sig.empty? && prev_sig != "\n"
        # Drop space if either side is safe punctuation (preserve space between identifiers or +/- pairs)
        need_space = (prev_sig =~ /[A-Za-z0-9_$]/ && nxt =~ /[A-Za-z0-9_$]/) ||
                     (prev_sig == '+' && nxt == '+') ||
                     (prev_sig == '-' && nxt == '-') ||
                     (prev_sig == '/' && nxt == '*')
        out << ' ' if need_space
      end
      next
    end
    # Newlines: omit safe non-ASI newlines after {, ;, ,, (, [, =, :, ?, &, | or before }, ), ], ;, ,, ., else, catch, finally
    if ch == "\n"
      i += 1
      j = i
      j += 1 while j < n && (js[j] == ' ' || js[j] == "\t" || js[j] == "\r" || js[j] == "\n")
      nxt_non_ws = j < n ? js[j] : ''
      safe_after_brace = prev_sig == '}' && (js[j, 4] == 'else' || js[j, 5] == 'catch' || js[j, 7] == 'finally')
      unless out.empty? || out.end_with?("\n") || '{;,([=:?&|'.include?(prev_sig) || '})];,.'.include?(nxt_non_ws) || safe_after_brace
        out << "\n"
        prev_sig = "\n"
      end
      next
    end
    out << ch
    prev_sig = ch
    i += 1
  end
  out.strip
end

# Inline local <link rel="stylesheet" href="..."> and omit external local PWA manifest/icon links in single-HTML bundle
html = html.gsub(/<link\b([^>]*?)>/i) do |tag|
  attrs = Regexp.last_match(1)
  is_stylesheet = attrs =~ /\brel\s*=\s*["']stylesheet["']/i
  is_pwa_link = attrs =~ /\brel\s*=\s*["'](?:manifest|apple-touch-icon|icon)["']/i
  href_match = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i)
  if is_stylesheet && href_match && local_asset?(href_match[1])
    href = href_match[1]
    css_path = File.expand_path(href, entry_dir)
    if File.exist?(css_path)
      css = compact_css(File.read(css_path, encoding: 'UTF-8'))
      inlined_files << Pathname.new(css_path).relative_path_from(Pathname.new(ROOT)).to_s
      "<style>#{css}</style>"
    else
      missing_files << href
      tag
    end
  elsif is_pwa_link && href_match && local_asset?(href_match[1])
    ''
  else
    tag
  end
end

# Inline local <script src="..."></script>
html = html.gsub(/<script\b([^>]*?)\bsrc\s*=\s*["']([^"']+)["']([^>]*?)><\/script>/i) do |tag|
  src = Regexp.last_match(2)
  if local_asset?(src)
    js_path = File.expand_path(src, entry_dir)
    if File.exist?(js_path)
      js = compact_js(File.read(js_path, encoding: 'UTF-8'))
      safe_js = js.gsub(/<\/script>/i, '<\/script>')
      inlined_files << Pathname.new(js_path).relative_path_from(Pathname.new(ROOT)).to_s
      "<script>#{safe_js}</script>"
    else
      missing_files << src
      tag
    end
  else
    tag
  end
end

# Inline local <img ... src="..."> as deduplicated Base64 data URIs for Google Sites single-HTML bundle
IMAGE_MIMES = {
  '.png' => 'image/png',
  '.jpg' => 'image/jpeg',
  '.jpeg' => 'image/jpeg',
  '.webp' => 'image/webp',
  '.gif' => 'image/gif',
  '.svg' => 'image/svg+xml'
}.freeze

inlined_img_ids = {}
inlined_img_uris = []

html = html.gsub(/<img\b([^>]*?)\bsrc\s*=\s*["']([^"']+)["']([^>]*?)>/i) do |tag|
  before_attrs = Regexp.last_match(1)
  src = Regexp.last_match(2)
  after_attrs = Regexp.last_match(3)
  if local_asset?(src)
    img_path = File.expand_path(src, entry_dir)
    if File.exist?(img_path)
      rel = Pathname.new(img_path).relative_path_from(Pathname.new(ROOT)).to_s
      if inlined_img_ids.key?(rel)
        img_id = inlined_img_ids[rel]
        "<img#{before_attrs}src=\"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7\" data-inline-img=\"#{img_id}\"#{after_attrs}>"
      else
        ext = File.extname(img_path).downcase
        mime = IMAGE_MIMES[ext] || 'application/octet-stream'
        b64 = Base64.strict_encode64(File.binread(img_path))
        data_uri = "data:#{mime};base64,#{b64}"
        img_id = inlined_img_uris.length
        inlined_img_ids[rel] = img_id
        inlined_img_uris << data_uri
        inlined_files << rel unless inlined_files.include?(rel)
        "<img#{before_attrs}src=\"#{data_uri}\" data-inline-src=\"#{img_id}\"#{after_attrs}>"
      end
    else
      missing_files << src
      tag
    end
  else
    tag
  end
end

if !inlined_img_uris.empty? && html.include?('data-inline-img=')
  hydrate_imgs = '<script>(function(){var e=document.querySelectorAll("img[data-inline-img]");for(var i=0;i<e.length;i++){var k=e[i].getAttribute("data-inline-img"),s=document.querySelector("img[data-inline-src=\""+k+"\"]");if(s)e[i].src=s.src}})();</script>'
  html = html.sub(/<\/body>/i, "#{hydrate_imgs}</body>")
end

unless missing_files.empty?
  warn "ERROR: Missing local assets referenced in #{entry_rel}: #{missing_files.join(', ')}"
  exit 1
end

FileUtils.mkdir_p(File.dirname(output_path))
File.write(output_path, html, encoding: 'UTF-8')

bytes = File.size(output_path)
kb = (bytes / 1024.0).round(2)
puts "[BUILD OK] #{output_rel} (#{kb} KB, #{bytes} bytes)"
puts "  Inlined: #{inlined_files.join(', ')}" unless inlined_files.empty?
