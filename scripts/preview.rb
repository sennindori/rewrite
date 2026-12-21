#!/usr/bin/env ruby
# frozen_string_literal: true

require 'json'
require 'webrick'
require 'uri'

ROOT = File.expand_path('..', __dir__)
CONFIG_PATH = File.join(ROOT, 'loop', 'config.json')
config = JSON.parse(File.read(CONFIG_PATH, encoding: 'UTF-8'))
preview = config['preview'] || {}
host = preview['host'] || '127.0.0.1'
port = (ARGV[0] || preview['port'] || 4173).to_i

MIME_TYPES = {
  '.html' => 'text/html; charset=utf-8',
  '.css' => 'text/css; charset=utf-8',
  '.js' => 'application/javascript; charset=utf-8',
  '.json' => 'application/json; charset=utf-8',
  '.svg' => 'image/svg+xml',
  '.png' => 'image/png',
  '.md' => 'text/markdown; charset=utf-8',
  '.txt' => 'text/plain; charset=utf-8'
}.freeze

server = WEBrick::HTTPServer.new(
  BindAddress: host,
  Port: port,
  Logger: WEBrick::Log.new($stdout, WEBrick::Log::INFO),
  AccessLog: []
)

server.mount_proc('/') do |req, res|
  rel = URI.decode_www_form_component(req.path).sub(%r{\A/+}, '')
  rel = 'preview/google-sites-simulator.html' if rel.empty?
  target = File.expand_path(rel, ROOT)

  if !target.start_with?(ROOT) || !File.file?(target)
    res.status = 404
    res['Content-Type'] = 'text/plain; charset=utf-8'
    body = "Not Found: #{req.path}\n".b
    res['Content-Length'] = body.bytesize.to_s
    res.body = body
  else
    body = File.binread(target)
    ext = File.extname(target).downcase
    res.status = 200
    res['Content-Type'] = MIME_TYPES[ext] || 'application/octet-stream'
    res['Cache-Control'] = 'no-store'
    res['Content-Length'] = body.bytesize.to_s
    res.body = body
  end
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }

puts '============================================================'
puts ' Local Preview Server Started'
puts "   Google Sites Simulator : http://#{host}:#{port}/preview/google-sites-simulator.html"
puts "   Standalone Bundle      : http://#{host}:#{port}/dist/google-sites-embed.html"
puts '   Press Ctrl+C to stop.'
puts '============================================================'

server.start
