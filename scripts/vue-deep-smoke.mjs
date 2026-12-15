// Vue3 深度冒烟：移动端 375px 溢出 + 关键交互。
// 用法: node scripts/vue-deep-smoke.mjs <token> [baseUrl]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN = process.argv[2] || '';
const BASE = process.argv[3] || 'http://127.0.0.1:27343';
const PORT = 29334;
const PROFILE = path.join(ROOT, '.tmp-chrome-vue-deep');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROUTES = [
  '/', '/books', '/books/guji/zdic-jingbu-1364', '/practice', '/review', '/music', '/community', '/account',
  '/admin', '/admin/users', '/admin/content', '/admin/announcements', '/admin/questions',
  '/admin/question-bank', '/admin/music', '/admin/stats', '/admin/ops', '/admin/audit',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForCdp() {
  for (let i = 0; i < 50; i += 1) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) return; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP not ready');
}
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.exceptions = [];
    this.ready = ws.readyState === 1 ? Promise.resolve() : new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const p = this.pending.get(m.id); this.pending.delete(m.id);
        if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        this.exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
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
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-extensions',
  '--window-size=390,844', 'about:blank',
], { stdio: 'ignore' });

let failures = 0;
try {
  await waitForCdp();
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(`${BASE}/login`)}`, { method: 'PUT' })).json();
  const cdp = new Cdp(new WebSocket(target.webSocketDebuggerUrl));
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await sleep(500);
  if (TOKEN) await cdp.eval(`localStorage.setItem('quiz-hub:auth-token', ${JSON.stringify(TOKEN)})`);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await sleep(400);

  const QUICK = process.env.QUICK === '1';
  console.log('=== 375px 移动端 ===');
  for (const route of (QUICK ? [] : ROUTES)) {
    cdp.exceptions.length = 0;
    await cdp.send('Page.navigate', { url: `${BASE}${route}` });
    await sleep(1300);
    const m = await cdp.eval(`(() => {
      const w = window.innerWidth;
      const bad = [...document.querySelectorAll('body *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > w + 2 && getComputedStyle(el).position !== 'fixed'; })
        .slice(0, 4)
        .map((el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0,2).join('.') : '') + '@' + Math.round(el.getBoundingClientRect().right));
      return { path: location.pathname, sw: document.documentElement.scrollWidth, w,
        loading: (document.body.innerText || '').includes('载入中'), bad };
    })()`);
    const overflow = m.sw > m.w + 1;
    const err = cdp.exceptions.length > 0;
    if (overflow || err) failures += 1;
    console.log(`${overflow || err ? 'FAIL' : ' OK '} ${route.padEnd(32)} scroll=${String(m.sw).padEnd(5)} vw=${m.w} loading=${m.loading} ${overflow ? JSON.stringify(m.bad) : ''} ${err ? cdp.exceptions[0].split('\n')[0] : ''}`);
  }

  console.log('=== 交互 ===');
  // 首页点第一个科目卡片，应进入答题页
  await cdp.send('Page.navigate', { url: `${BASE}/` });
  await sleep(1200);
  const clicked = await cdp.eval(`(() => {
    const el = [...document.querySelectorAll('a,button')].find((e) => /数学|语文|英语/.test(e.innerText || ''));
    if (!el) return 'no-card';
    el.click(); return 'clicked:' + el.innerText.slice(0, 12);
  })()`);
  await sleep(1200);
  const afterClick = await cdp.eval('location.pathname');
  console.log(`科目卡片 ${clicked} -> ${afterClick}`);
  if (afterClick !== '/practice') failures += 1;

  // 退出登录，验证微信模拟登录能走到验证码步骤
  await cdp.eval(`localStorage.removeItem('quiz-hub:auth-token')`);
  await cdp.send('Page.navigate', { url: `${BASE}/login` });
  await sleep(800);
  const tabResult = await cdp.eval(`(() => {
    const el = [...document.querySelectorAll('button')].find((e) => /微信/.test(e.innerText || ''));
    if (!el) return 'no-tab'; el.click(); return 'clicked';
  })()`);
  await sleep(700);
  const authBtn = await cdp.eval(`(() => {
    const el = [...document.querySelectorAll('button')].find((e) => /微信扫码登录|QQ 授权登录/.test(e.innerText || ''));
    if (!el) return 'no-auth-btn'; el.click(); return 'clicked:' + el.innerText.trim();
  })()`);
  await sleep(1800);
  const loginText = await cdp.eval(`(document.body.innerText || '').slice(0, 220).replace(/\\s+/g, ' ')`);
  const hasCaptcha = /看图验证|验证码|图形|算术/.test(loginText);
  console.log(`微信登录 Tab ${tabResult} / 授权按钮 ${authBtn} -> 验证码步骤=${hasCaptcha} :: ${loginText.slice(0, 90)}`);
  if (!hasCaptcha) failures += 1;

  // 后台 sudo 链路：打开重置密码确认 -> 输入昵称 -> 应弹出二次验证 -> 错误密码应报错
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1365, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.eval(`localStorage.setItem('quiz-hub:auth-token', ${JSON.stringify(TOKEN)})`);
  await sleep(500);
  console.log(`token长度=${await cdp.eval(`(localStorage.getItem('quiz-hub:auth-token') || '').length`)}`);
  await cdp.send('Page.navigate', { url: `${BASE}/admin/users` });
  for (let i = 0; i < 12; i += 1) {
    if (await cdp.eval(`location.pathname !== '/admin/users' && location.pathname !== '/login'`)) {
      await cdp.send('Page.navigate', { url: `${BASE}/admin/users` });
      await sleep(800);
    }
    if (await cdp.eval(`[...document.querySelectorAll('button')].some((e) => /重置密码/.test(e.innerText || ''))`)) break;
    await sleep(500);
  }
  console.log(`后台页面 path=${await cdp.eval('location.pathname')} reset按钮=${await cdp.eval(`[...document.querySelectorAll('button')].some((e) => /重置密码/.test(e.innerText || ''))`)}`);
  const sudoFlow = await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('button')].find((e) => /重置密码/.test(e.innerText || ''));
    if (!btn) return 'no-reset-btn';
    btn.click(); return 'opened';
  })()`);
  await sleep(400);
  const requireText = await cdp.eval(`(() => {
    const spans = [...document.querySelectorAll('.fixed span.font-mono')]
      .map((e) => (e.textContent || '').trim())
      .filter((t) => t && !/^[0-9:]+$/.test(t));
    return spans.length ? spans[spans.length - 1] : '';
  })()`);
  const confirmInput = await cdp.eval(`(() => {
    const inputs = [...document.querySelectorAll('.fixed input:not([type=checkbox])')];
    if (!inputs.length || !${JSON.stringify(requireText)}) return false;
    const el = inputs[inputs.length - 1];
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(requireText)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(250);
  const confirmClick = await cdp.eval(`(() => {
    const b = [...document.querySelectorAll('.fixed button')].find((e) => /确认重置密码/.test(e.innerText || ''));
    if (!b || b.disabled) return 'disabled'; b.click(); return 'clicked';
  })()`);
  await sleep(600);
  const sudoOpen = await cdp.eval(`(document.body.innerText || '').includes('确认是本人')`);
  let sudoError = '';
  if (sudoOpen) {
    await cdp.eval(`(() => {
      const el = document.querySelector('input[name="quizhub-sudo-password"]');
      if (!el) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, 'wrong-password-for-smoke');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(200);
    await cdp.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find((e) => /^验证$/.test((e.innerText || '').trim()));
      if (b) b.click();
    })()`);
    await sleep(1200);
    sudoError = await cdp.eval(`(document.body.innerText || '').includes('密码') ? ((document.body.innerText || '').match(/密码[^\\n]{0,40}/) || [''])[0] : ''`);
  }
  const sudoOk = sudoFlow === 'opened' && !!requireText && confirmInput && confirmClick === 'clicked' && sudoOpen && !!sudoError;
  console.log(`后台 sudo 链路 ${sudoFlow} require=${requireText} input=${confirmInput} confirm=${confirmClick} 弹窗=${sudoOpen} 错误提示=${sudoError.slice(0, 40)}`);
  if (!sudoOk) failures += 1;

  cdp.ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch { /* ignore */ }
}
console.log(`DEEP RESULT failures=${failures}`);
process.exit(failures ? 1 : 0);
