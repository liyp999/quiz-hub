// EXPORTS: Provider, IUser, IAuthResult, isValidAccount, registerAccount, verifyPassword, loginWithThirdParty, finishLogin, getOAuthStatus, startOAuth, exchangeOAuthTicket, changePassword, currentUser, logout, sessionExpiresAt, refreshSession
//
// 账号体系：服务端 FastAPI 鉴权，浏览器只缓存「当前用户 + 会话过期时间」用于同步读取。
// 真正的会话凭证是 httpOnly 之外由 api.ts 管理的 Bearer Token；验证码由服务端出图与校验。

import { apiGet, apiPost, getToken, setToken, clearToken } from '@/lib/api';
import { checkPassword } from '@/lib/password-policy';

const NS = 'quiz-hub';
const USER_KEY = `${NS}:auth-user`;
const EXPIRES_KEY = `${NS}:auth-expires`;

export type Provider = 'phone' | 'wechat' | 'qq';

export interface IUser {
  id: string;
  provider: Provider;
  phone: string;
  nickname: string;
  passwordHash: string; // 兼容旧字段；服务端不再下发真实哈希，统一为空串
  createdAt: number;
  role?: 'user' | 'super_admin';
  /** 口令强度不达标：登录后必须先改密，否则所有业务接口返回 403 */
  passwordWeak?: boolean;
}

export interface IAuthResult {
  ok: boolean;
  message: string;
  user?: IUser;
}

function cacheUser(user: IUser | null, expiresAt?: number) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
    if (expiresAt !== undefined) localStorage.setItem(EXPIRES_KEY, String(expiresAt));
    else if (!user) localStorage.removeItem(EXPIRES_KEY);
  } catch {
    /* 隐私模式静默降级 */
  }
}

/** 同步读当前用户——组件初始化时用，避免首屏闪到登录页。 */
export function currentUser(): IUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw || !getToken()) return null;
    const expires = Number(localStorage.getItem(EXPIRES_KEY) ?? 0);
    if (expires && Date.now() > expires) return null;
    return JSON.parse(raw) as IUser;
  } catch {
    return null;
  }
}

export function sessionExpiresAt(): number | null {
  try {
    const n = Number(localStorage.getItem(EXPIRES_KEY));
    return n ? n : null;
  } catch {
    return null;
  }
}

/** 向服务端校验会话；有效则刷新缓存，无效则清除本地登录态。 */
export async function refreshSession(): Promise<IUser | null> {
  if (!getToken()) return null;
  try {
    const data = await apiGet<{ ok: boolean; user: IUser }>('/auth/me');
    cacheUser(data.user);
    return data.user;
  } catch {
    clearToken();
    cacheUser(null);
    return null;
  }
}

export function logout() {
  try {
    apiPost('/auth/logout').catch(() => undefined);
  } catch {
    /* 离线时忽略 */
  }
  clearToken();
  cacheUser(null);
}

/** 把服务端的登录结果写入本地缓存。 */
function applyAuth(data: { ok: boolean; message: string; user?: IUser; token?: string; expiresAt?: number }): IAuthResult {
  if (!data.ok) return { ok: false, message: data.message };
  const user = data.user ?? null;
  if (user) cacheUser(user, data.expiresAt);
  if (data.token) setToken(data.token);
  return { ok: true, message: data.message, user: user ?? undefined };
}

/** 账号：11 位手机号，或 3-32 位字母开头、仅含字母/数字/下划线的用户名。 */
export function isValidAccount(value: string): boolean {
  const v = value.trim();
  return /^1[3-9]\d{9}$/.test(v) || /^[A-Za-z][A-Za-z0-9_]{2,31}$/.test(v);
}

export async function registerAccount(phone: string, nickname: string, password: string): Promise<IAuthResult> {
  const p = phone.trim();
  if (!isValidAccount(p)) return { ok: false, message: '账号需为 11 位手机号，或 3-32 位字母开头的用户名' };
  const strength = checkPassword(password, p);
  if (!strength.ok) return { ok: false, message: strength.message };
  try {
    const data = await apiPost('/auth/register', { phone: p, nickname, password }, false);
    return applyAuth(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '注册失败' };
  }
}

/** 第一步：核对账号与密码，只放行到「输入图片验证码」这一步，不建立会话。 */
export async function verifyPassword(phone: string, password: string): Promise<IAuthResult> {
  const p = phone.trim();
  if (!isValidAccount(p)) return { ok: false, message: '账号需为 11 位手机号，或 3-32 位字母开头的用户名' };
  try {
    const data = await apiPost('/auth/verify-password', { phone: p, password }, false);
    return applyAuth(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '验证失败' };
  }
}

/** 第三方模拟登录：授权成功后同样要过一道图片验证码。 */
export async function loginWithThirdParty(provider: Provider): Promise<IAuthResult> {
  if (provider === 'phone') return { ok: false, message: '账号登录请走账号入口' };
  try {
    const data = await apiPost('/auth/third-party', { provider }, false);
    return applyAuth(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '授权失败' };
  }
}

/** OAuth 形态：wechat-qr(PC 扫码) / wechat-mp(微信内网页授权) / qq。 */
export type OAuthMode = 'wechat-qr' | 'wechat-mp' | 'qq';

export interface IOAuthStatus {
  ok: boolean;
  /** 第三方登录总开关；false = 微信/QQ 均处于未开放状态 */
  enabled: boolean;
  modes: Record<OAuthMode, { configured: boolean; enabled: boolean }>;
}

/** 查询后端第三方登录的开放状态与各形态可用性。 */
export async function getOAuthStatus(): Promise<IOAuthStatus | null> {
  try {
    return await apiGet<IOAuthStatus>('/auth/oauth/status', false);
  } catch {
    return null;
  }
}

/**
 * 发起真实 OAuth：拿到授权地址后整页跳转到第三方。
 * 未开放或未配置凭证时返回 false，调用方只展示提示，不再回落模拟授权。
 */
export async function startOAuth(mode: OAuthMode): Promise<{ ok: boolean; message?: string }> {
  try {
    const data = await apiGet<{ ok: boolean; configured?: boolean; url?: string; message?: string }>(
      `/auth/oauth/authorize?mode=${encodeURIComponent(mode)}`,
      false,
    );
    if (!data.ok || !data.url) {
      return { ok: false, message: data.message ?? '该登录方式尚未配置' };
    }
    window.location.href = data.url;
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '授权跳转失败' };
  }
}

/** 回调落地后用 ticket 换取 userId，随后进入图片验证码关卡。 */
export async function exchangeOAuthTicket(ticket: string): Promise<IAuthResult> {
  try {
    const data = await apiPost('/auth/oauth/exchange', { ticket }, false);
    return applyAuth(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '授权验证失败' };
  }
}

/** 第二步：把验证码交给服务端校验，通过才建立会话。 */
export async function finishLogin(userId: string, captchaId: string, code: string): Promise<IAuthResult> {
  try {
    const data = await apiPost('/auth/finish-login', { userId, captchaId, code }, false);
    return applyAuth(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '登录失败' };
  }
}

export async function changePassword(
  phone: string,
  oldPassword: string,
  newPassword: string,
  captchaId: string,
  code: string,
): Promise<IAuthResult> {
  const p = phone.trim();
  if (!isValidAccount(p)) return { ok: false, message: '账号需为 11 位手机号，或 3-32 位字母开头的用户名' };
  const strength = checkPassword(newPassword, p);
  if (!strength.ok) return { ok: false, message: strength.message };
  try {
    const data = await apiPost(
      '/auth/change-password',
      { phone: p, oldPassword, newPassword, captchaId, code },
      false,
    );
    return applyAuth(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '修改失败' };
  }
}
