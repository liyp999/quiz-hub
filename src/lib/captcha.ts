// EXPORTS: ICaptcha, CAPTCHA_TTL, issueCaptcha, verifyCaptcha

/**
 * 本地图片验证码：4 位字符画在 canvas 上，带旋转、干扰线与噪点。
 * 90 秒有效，一次一换，点图刷新即作废旧图；纯前端没有后端校验，上云后换成服务端出图与校验。
 */

const CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export const CAPTCHA_TTL = 90 * 1000;

export interface ICaptcha {
  id: string;
  text: string;
  dataUrl: string;
  expiresAt: number;
}

interface IEntry {
  id: string;
  text: string;
  expiresAt: number;
}

/** 只放内存，不落 localStorage：页面里读不到明文，刷新即作废 */
const store = new Map<string, IEntry>();

function prune() {
  const now = Date.now();
  for (const [key, item] of store) {
    if (now > item.expiresAt) store.delete(key);
  }
  while (store.size > 3) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

function randomText(length: number): string {
  let out = '';
  const buf = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i += 1) out += CHARS[buf[i] % CHARS.length];
    return out;
  }
  for (let i = 0; i < length; i += 1) {
    out += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return out;
}

function cssVar(name: string, fallback: string): string {
  try {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  } catch {
    return fallback;
  }
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function draw(text: string): string {
  const width = 132;
  const height = 44;
  const ratio = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * ratio;
  canvas.height = height * ratio;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(ratio, ratio);

  const bg = cssVar('--card', '#F7F7F0');
  const ink = cssVar('--foreground', '#16201C');
  const accent = cssVar('--primary', '#245A46');
  const line = cssVar('--border', '#D8DACE');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 干扰线
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = i % 2 === 0 ? line : accent;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(randomBetween(-4, 10), randomBetween(4, height - 4));
    ctx.bezierCurveTo(
      randomBetween(20, 60),
      randomBetween(-6, 50),
      randomBetween(70, 110),
      randomBetween(-6, 50),
      randomBetween(width - 10, width + 4),
      randomBetween(4, height - 4),
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 字符
  const slot = width / text.length;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const fontSize = randomBetween(23, 29);
    ctx.save();
    ctx.translate(slot * i + slot / 2 + randomBetween(-3, 3), height / 2 + randomBetween(-3, 3));
    ctx.rotate(randomBetween(-0.28, 0.28));
    ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = i % 2 === 0 ? ink : accent;
    ctx.fillText(char, 0, 0);
    ctx.restore();
  }

  // 噪点
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = i % 3 === 0 ? accent : line;
    ctx.globalAlpha = randomBetween(0.15, 0.5);
    const x = randomBetween(0, width);
    const y = randomBetween(0, height);
    const r = randomBetween(0.6, 1.8);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return canvas.toDataURL('image/png');
}

export function issueCaptcha(): ICaptcha {
  const now = Date.now();
  const text = randomText(4);
  const id = `cap-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const entry: IEntry = { id, text, expiresAt: now + CAPTCHA_TTL };

  prune();
  store.set(id, entry);

  return { id, text, dataUrl: draw(text), expiresAt: entry.expiresAt };
}

export function verifyCaptcha(id: string, input: string): { ok: boolean; message: string } {
  const now = Date.now();
  const entry = store.get(id);
  if (!entry) return { ok: false, message: '验证码已失效，点图片换一张再试' };
  if (now > entry.expiresAt) return { ok: false, message: '验证码超时了，点图片换一张' };
  if (entry.text.toUpperCase() !== input.trim().toUpperCase()) {
    return { ok: false, message: '字符不对，看清再输一遍' };
  }
  store.delete(id);
  return { ok: true, message: '通过' };
}
