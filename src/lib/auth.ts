// EXPORTS: Provider, IUser, IAuthResult, isPhoneNumber, registerAccount, verifyPassword, loginWithThirdParty, finishLogin, changePassword, currentUser, logout, sessionExpiresAt

/**
 * 本地账号体系：账号存浏览器 localStorage。
 * 登录与改密都要过一道「图片验证码」——4 位字符、90 秒有效、点图即换，
 * 机器很难靠读页面文本直接过；这不是服务端鉴权，上云后由后端出图并校验。
 */

import { verifyCaptcha } from '@/lib/captcha';

const NS = 'quiz-hub';
const USERS_KEY = 'auth-users';
const SESSION_KEY = 'auth-session';
const SESSION_TTL = 8 * 60 * 60 * 1000;

export type Provider = 'phone' | 'wechat' | 'qq';

export interface IUser {
  id: string;
  provider: Provider;
  phone: string;
  nickname: string;
  passwordHash: string;
  createdAt: number;
}

export interface IAuthResult {
  ok: boolean;
  message: string;
  user?: IUser;
}

interface ISession {
  id: string;
  expiresAt: number;
}

function readUsers(): IUser[] {
  try {
    const raw = localStorage.getItem(`${NS}:${USERS_KEY}`);
    return raw ? (JSON.parse(raw) as IUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(list: IUser[]) {
  try {
    localStorage.setItem(`${NS}:${USERS_KEY}`, JSON.stringify(list));
  } catch {
    /* 隐私模式下静默降级 */
  }
}

function readSession(): ISession | null {
  try {
    const raw = localStorage.getItem(`${NS}:${SESSION_KEY}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ISession;
    if (!parsed || typeof parsed.expiresAt !== 'number') return null;
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(`${NS}:${SESSION_KEY}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function setSession(id: string) {
  try {
    const session: ISession = { id, expiresAt: Date.now() + SESSION_TTL };
    localStorage.setItem(`${NS}:${SESSION_KEY}`, JSON.stringify(session));
  } catch {
    /* 同上 */
  }
}

function hashPassword(phone: string, password: string): string {
  const input = `${NS}:${phone}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x811c9dc5) >>> 0;
  }
  return `${h1.toString(16)}${h2.toString(16)}`;
}

export function isPhoneNumber(value: string): boolean {
  return /^1[3-9]\d{9}$/.test(value.trim());
}

export function currentUser(): IUser | null {
  const session = readSession();
  if (!session) return null;
  return readUsers().find((u) => u.id === session.id) ?? null;
}

export function sessionExpiresAt(): number | null {
  return readSession()?.expiresAt ?? null;
}

export function logout() {
  try {
    localStorage.removeItem(`${NS}:${SESSION_KEY}`);
  } catch {
    /* 同上 */
  }
}

/** 注册：建账号并直接建立登录态，注册完不用再验一次 */
export function registerAccount(phone: string, nickname: string, password: string): IAuthResult {
  const p = phone.trim();
  if (!isPhoneNumber(p)) return { ok: false, message: '请输入 11 位手机号' };
  if (password.length < 6) return { ok: false, message: '密码至少 6 位' };

  const users = readUsers();
  if (users.some((u) => u.phone === p)) {
    return { ok: false, message: '这个手机号已经注册过，直接登录吧' };
  }

  const user: IUser = {
    id: `phone-${Date.now().toString(36)}`,
    provider: 'phone',
    phone: p,
    nickname: nickname.trim() || `夜读${p.slice(-4)}`,
    passwordHash: hashPassword(p, password),
    createdAt: Date.now(),
  };
  writeUsers([...users, user]);
  setSession(user.id);
  return { ok: true, message: '账号已创建，直接进来', user };
}

/** 第一步：核对手机号与密码，只放行到「输入图片验证码」这一步，不建立会话 */
export function verifyPassword(phone: string, password: string): IAuthResult {
  const p = phone.trim();
  if (!isPhoneNumber(p)) return { ok: false, message: '请输入 11 位手机号' };

  const found = readUsers().find((u) => u.phone === p);
  if (!found) return { ok: false, message: '这个手机号还没注册' };
  if (found.passwordHash !== hashPassword(p, password)) {
    return { ok: false, message: '密码不对，检查一下' };
  }
  return { ok: true, message: '密码正确，请输入图片验证码', user: found };
}

/** 第三方模拟登录：授权成功后同样要过一道图片验证码 */
export function loginWithThirdParty(provider: Provider): IAuthResult {
  if (provider === 'phone') return { ok: false, message: '手机号请走手机号登录' };

  const users = readUsers();
  const demoId = `${provider}-demo`;
  const existing = users.find((u) => u.id === demoId);
  if (existing) return { ok: true, message: '授权成功，请输入图片验证码', user: existing };

  const user: IUser = {
    id: demoId,
    provider,
    phone: '',
    nickname: provider === 'wechat' ? '微信用户' : 'QQ 用户',
    passwordHash: '',
    createdAt: Date.now(),
  };
  writeUsers([...users, user]);
  return { ok: true, message: '授权成功，请输入图片验证码', user };
}

/** 第二步：核对图片验证码，通过才建立会话 */
export function finishLogin(userId: string, captchaId: string, code: string): IAuthResult {
  const user = readUsers().find((u) => u.id === userId);
  if (!user) return { ok: false, message: '账号不存在，重新登录' };

  const checked = verifyCaptcha(captchaId, code);
  if (!checked.ok) return { ok: false, message: checked.message };

  setSession(user.id);
  return { ok: true, message: '登录成功', user };
}

export function changePassword(
  phone: string,
  oldPassword: string,
  newPassword: string,
  captchaId: string,
  code: string,
): IAuthResult {
  const p = phone.trim();
  if (!isPhoneNumber(p)) return { ok: false, message: '请输入 11 位手机号' };
  if (newPassword.length < 6) return { ok: false, message: '新密码至少 6 位' };

  const users = readUsers();
  const index = users.findIndex((u) => u.phone === p);
  if (index < 0) return { ok: false, message: '这个手机号还没注册' };

  const target = users[index];
  if (!target.passwordHash) return { ok: false, message: '这个账号没有密码，无法修改' };
  if (target.passwordHash !== hashPassword(p, oldPassword)) {
    return { ok: false, message: '原密码不对' };
  }

  const checked = verifyCaptcha(captchaId, code);
  if (!checked.ok) return { ok: false, message: checked.message };

  const updated: IUser = { ...target, passwordHash: hashPassword(p, newPassword) };
  const next = [...users];
  next[index] = updated;
  writeUsers(next);
  return { ok: true, message: '密码已更新', user: updated };
}
