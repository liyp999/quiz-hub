// 本地模拟 nginx 分层目录，用于验证生产构建产物。
// 用法: node scripts/vue-static-preview.mjs [port]
//   dist/output            作为站点根目录（index.html + public 同源资源）
//   /assets/*              alias 到 dist/output_resource/assets
//   /api/*                 反向代理到 http://127.0.0.1:27342
//   其余路径               SPA 回退 index.html
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'dist/output');
const RESOURCE_ASSETS = path.join(ROOT, 'dist/output_resource/assets');
const PORT = Number(process.argv[2] || 27344);
const API_TARGET = process.env.QUIZ_HUB_API_TARGET || 'http://127.0.0.1:27342';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function serveFile(res, file) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404');
    return;
  }
  if (stat.isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404');
    return;
  }
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = res.req?.headers?.range;
  if (range && /^bytes=(\d*)-(\d*)$/.test(range)) {
    const [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = a ? Number(a) : 0;
    const end = b ? Math.min(Number(b), stat.size - 1) : stat.size - 1;
    res.writeHead(206, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
    'Cache-Control': file.endsWith('index.html') ? 'no-cache, must-revalidate' : 'public, max-age=3600',
  });
  fs.createReadStream(file).pipe(res);
}

function proxyApi(req, res, url) {
  const target = new URL(url, API_TARGET);
  const proxyReq = http.request(
    target,
    {
      method: req.method,
      headers: { ...req.headers, host: target.host },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );
  proxyReq.on('error', () => {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end('{"detail":"backend unavailable"}');
  });
  req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
  res.req = req;
  const url = (req.url || '/').split('?')[0];
  if (url.startsWith('/api/')) {
    proxyApi(req, res, req.url);
    return;
  }
  let file;
  if (url.startsWith('/assets/')) {
    file = path.join(RESOURCE_ASSETS, decodeURIComponent(url.slice('/assets/'.length)));
    if (!file.startsWith(RESOURCE_ASSETS)) {
      res.writeHead(403);
      res.end('403');
      return;
    }
    serveFile(res, file);
    return;
  }
  file = path.join(OUTPUT, decodeURIComponent(url));
  if (!file.startsWith(OUTPUT)) {
    res.writeHead(403);
    res.end('403');
    return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    serveFile(res, file);
    return;
  }
  serveFile(res, path.join(OUTPUT, 'index.html'));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`static preview: http://127.0.0.1:${PORT}/ (output -> ${OUTPUT})`);
});
