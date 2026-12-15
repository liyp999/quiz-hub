// Vue3 前端浏览器冒烟测试：逐路由加载并检查运行时异常。
// 用法: node scripts/vue-smoke.mjs <token> [baseUrl]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN = process.argv[2] || '';
const BASE = process.argv[3] || 'http://127.0.0.1:27343';
const PORT = 29333;
const PROFILE = path.join(ROOT, '.tmp-chrome-vue-smoke');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const ROUTES = [
  '/login', '/register', '/password',
  '/', '/books', '/books/guji', '/practice', '/review', '/music', '/community', '/account',
  '/admin', '/admin/users', '/admin/content', '/admin/reports', '/admin/announcements',
  '/admin/questions', '/admin/question-bank', '/admin/music', '/admin/stats', '/admin/ops', '/admin/audit',
];

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitForCdp() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return await res.json();
    } catch { /* not ready */ }
    await sleep(200);
  }
  throw new Error('CDP not ready');
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.ready = ws.readyState === 1
      ? Promise.resolve()
      : new Promise((resolve, reject) => {
          ws.addEventListener('open', resolve, { once: true });
          ws.addEventListener('error', reject, { once: true });
        });
    this.id = 0;
    this.pending = new Map();
    this.exceptions = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        this.exceptions.push(d.exception?.description || d.text || 'unknown exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        const text = msg.params.entry.text || '';
        if (!text.includes('favicon')) this.exceptions.push(`console: ${text}`);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
}

const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--headless=new', '--no-first-run', '--no-default-browser-check',
  '--disable-gpu', '--disable-extensions', '--window-size=1365,900',
  'about:blank',
], { stdio: 'ignore', detached: false });

let failures = 0;
try {
  await waitForCdp();
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(`${BASE}/login`)}`, { method: 'PUT' })).json();
  const cdp = new Cdp(new WebSocket(target.webSocketDebuggerUrl));
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Page.enable');
  await sleep(700);

  if (TOKEN) {
    await cdp.eval(`localStorage.setItem('quiz-hub:auth-token', ${JSON.stringify(TOKEN)})`);
  }

  const results = [];
  for (const route of ROUTES) {
    cdp.exceptions.length = 0;
    await cdp.send('Page.navigate', { url: `${BASE}${route}` });
    await sleep(900);
    const state = await cdp.eval(`(() => ({
      path: location.pathname,
      text: (document.body.innerText || '').slice(0, 160).replace(/\\s+/g, ' ').trim(),
      len: (document.body.innerText || '').length,
      overlay: !!document.querySelector('vite-error-overlay'),
    }))()`).catch((e) => ({ error: String(e) }));
    const errs = [...cdp.exceptions];
    const bad = !!state.error || state.overlay || state.len < 12 || errs.length > 0;
    if (bad) failures += 1;
    results.push({ route, path: state.path, len: state.len, text: state.text, overlay: state.overlay, errors: errs.slice(0, 3), error: state.error });
  }
  for (const r of results) {
    console.log(`${r.errors.length || r.overlay || r.error || (r.len ?? 0) < 12 ? 'FAIL' : ' OK '} ${r.route.padEnd(26)} -> ${String(r.path).padEnd(26)} len=${String(r.len).padEnd(6)} ${r.text.slice(0, 70)}`);
    for (const e of r.errors) console.log(`       ERR ${e.split('\n')[0]}`);
    if (r.error) console.log(`       EVAL ${r.error}`);
  }
  console.log(`RESULT ${results.length - failures}/${results.length} routes ok`);
  cdp.ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch { /* ignore cleanup */ }
}
process.exit(failures ? 1 : 0);
