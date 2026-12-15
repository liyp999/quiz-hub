// EXPORTS: API_BASE, getToken, setToken, clearToken, apiFetch, apiGet, apiPost, apiPut, apiDelete, isOnline
//
// 统一 API 客户端：所有请求打到同源 /api（Vite dev 代理到后端 27342），
// 会话用 Bearer Token，token 存 localStorage。后端不可达时请求会抛错，
// 由各数据层的本地镜像兜底，保证离线也能用。

const NS = 'quiz-hub';
export const API_BASE = '/api';
const TOKEN_KEY = `${NS}:auth-token`;

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* 隐私模式静默降级 */
  }
}

export function clearToken() {
  setToken(null);
}

export class ApiError extends Error {
  status: number;
  /** 0 表示未拿到 HTTP 响应，reason 区分具体成因，便于上层决定是否重试/提示 */
  reason?: 'timeout' | 'offline' | 'abort';
  constructor(message: string, status: number, reason?: ApiError['reason']) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

/** 单次请求的默认超时：弱网下不让页面永久卡在 pending */
const DEFAULT_TIMEOUT_MS = 15000;

interface IRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

/** 发起 API 请求，返回解析后的 JSON；非 2xx 抛 ApiError。 */
export async function apiFetch<T = any>(path: string, options: IRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  // 把「默认超时」与调用方传入的 signal 合并：AbortSignal.any 兼容性不足，
  // 这里用一个 controller 手动桥接，超时/外部取消都能中断 fetch。
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DEFAULT_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    if (signal?.aborted) throw new ApiError('请求已取消', 0, 'abort');
    if (timedOut) throw new ApiError('请求超时，请检查网络', 0, 'timeout');
    throw new ApiError('无法连接服务器', 0, 'offline');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail || data?.message || '请求失败';
    throw new ApiError(typeof detail === 'string' ? detail : '请求失败', response.status);
  }
  return data as T;
}

export const apiGet = <T = any>(path: string, auth = true) => apiFetch<T>(path, { method: 'GET', auth });
export const apiPost = <T = any>(path: string, body?: unknown, auth = true) =>
  apiFetch<T>(path, { method: 'POST', body, auth });
export const apiPut = <T = any>(path: string, body?: unknown, auth = true) =>
  apiFetch<T>(path, { method: 'PUT', body, auth });
export const apiPatch = <T = any>(path: string, body?: unknown, auth = true) =>
  apiFetch<T>(path, { method: 'PATCH', body, auth });
export const apiDelete = <T = any>(path: string, auth = true) =>
  apiFetch<T>(path, { method: 'DELETE', auth });

/** 探测后端是否在线（用于决定是否后台同步）。 */
export async function isOnline(): Promise<boolean> {
  try {
    await apiFetch('/health', { auth: false, signal: AbortSignal.timeout(2500) });
    return true;
  } catch {
    return false;
  }
}
