#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'loop', 'config.json');

let previewCfg = {};
try {
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  previewCfg = cfg.preview || {};
} catch (_err) {}

const host = process.env.PREVIEW_HOST || previewCfg.host || '127.0.0.1';
const port = Number(process.argv[2] || process.env.PREVIEW_PORT || previewCfg.port || 4174);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  let rel = '';
  try {
    rel = decodeURIComponent(rawUrl).replace(/^\/+/, '');
  } catch (_err) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request\n');
    return;
  }
  if (!rel) {
    res.writeHead(302, { Location: '/dist/web/index.html' });
    res.end();
    return;
  }

  const target = path.resolve(ROOT, rel);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden\n');
    return;
  }

  fs.stat(target, (err, stat) => {
    let fileTarget = target;
    if (!err && stat.isDirectory()) {
      const idx = path.join(target, 'index.html');
      if (fs.existsSync(idx)) {
        fileTarget = idx;
      } else {
        err = new Error('Directory index not found');
      }
    }
    if (err || (!stat.isFile() && fileTarget === target)) {
      const body = Buffer.from(`Not Found: ${rawUrl}\n`, 'utf8');
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': String(body.length)
      });
      res.end(body);
      return;
    }

    fs.readFile(fileTarget, (readErr, body) => {
      if (readErr) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error\n');
        return;
      }
      const ext = path.extname(fileTarget).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Content-Length': String(body.length)
      });
      res.end(body);
    });
  });
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));

server.listen(port, host, () => {
  console.log('============================================================');
  console.log(' Local Preview Server Started (Node.js)');
  console.log(`   GitHub Pages / Web App : http://${host}:${port}/dist/web/index.html`);
  console.log(`   QR Share Page          : http://${host}:${port}/dist/web/share.html`);
  console.log(`   Legacy Sites Simulator : http://${host}:${port}/preview/google-sites-simulator.html`);
  console.log('   Press Ctrl+C to stop.');
  console.log('============================================================');
});
