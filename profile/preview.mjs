// Local preview: serves the repo and a page that shows the README in light and dark at GitHub's width.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyHtml } from './lib/layout.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));
const port = Number(process.env.PORT) || 4173;
const types = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg' };

function page(width, freeze) {
  const alts = JSON.parse(fs.readFileSync(path.join(root, 'profile/cards/alts.json'), 'utf8'));
  const panel = (mode) => `<section class="panel ${mode}"><h2>${mode} mode · README width ${width}px</h2>
    <article class="readme"><div align="center">\n${bodyHtml(cfg, alts, mode, '/profile/cards/').replace(/\.svg"/g, freeze ? '.svg?freeze=1"' : '.svg"').replace(/\n\n/g, '\n<br>\n')}\n</div></article></section>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Profile README preview</title>
<style>
  body{margin:0;font:14px system-ui,sans-serif;background:#eaeef2}
  header{padding:12px 20px;background:#24292f;color:#fff;display:flex;gap:16px;align-items:center}
  header a{color:#9cf;text-decoration:none;padding:2px 8px;border:1px solid #556;border-radius:6px}
  .wrap{display:flex;flex-wrap:wrap;gap:24px;padding:24px;justify-content:center}
  .panel{border:1px solid;border-radius:8px;padding:16px 32px 32px;box-sizing:content-box;width:${width}px}
  .panel.light{background:#fff;color:#1f2328;border-color:#d0d7de}
  .panel.dark{background:#0d1117;color:#e6edf3;border-color:#30363d}
  h2{font-size:12px;text-transform:uppercase;letter-spacing:.08em;opacity:.6;margin:0 0 16px}
  .readme img{vertical-align:middle;max-width:100%}
</style></head><body>
<header><b>Profile README preview</b> images load as &lt;img&gt;, the way GitHub shows them
 <a href="?w=${width}${freeze ? '' : '&freeze=1'}">${freeze ? 'play animation' : 'freeze (finished card)'}</a> <span>width:</span><a href="?w=726">726</a><a href="?w=830">830</a><a href="?w=888">888</a></header>
<div class="wrap">${panel('light')}${panel('dark')}</div></body></html>`;
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const w = Math.min(1200, Math.max(400, Number(url.searchParams.get('w')) || 830));
    const frozen = url.searchParams.get('freeze') === '1';
    res.writeHead(200, { 'Content-Type': types['.html'] }).end(page(w, frozen));
    return;
  }
  const file = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
  if (!file.startsWith(path.join(root, 'profile', 'cards')) || !fs.existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(url.searchParams.get('freeze') === '1' && file.endsWith('.svg') ? fs.readFileSync(file, 'utf8').replace('<style>', '<style>*{animation:none!important}') : fs.readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://127.0.0.1:${port}/`));
