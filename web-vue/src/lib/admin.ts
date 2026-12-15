// EXPORTS: 后台管理 API 封装与类型
//
// 所有请求打到 /api/admin/*，后端要求 super_admin；高危操作要求先过 sudo。
// 后端对非超管返回 404，对 sudo 过期返回 403 + detail='sudo_required'，
// 这里统一转成 SudoRequiredError，交给 AdminShell 弹二次验证框。

import { ApiError, apiDelete, apiGet, apiPatch, apiPost, getToken, API_BASE } from '@/lib/api';

export class SudoRequiredError extends Error {
  constructor() {
    super('sudo_required');
    this.name = 'SudoRequiredError';
  }
}

function wrap(error: unknown): never {
  if (error instanceof ApiError && error.status === 403 && error.message === 'sudo_required') {
    throw new SudoRequiredError();
  }
  throw error;
}

async function guard<T>(task: Promise<T>): Promise<T> {
  try {
    return await task;
  } catch (error) {
    wrap(error);
  }
}

export interface AdminProfile {
  id: string;
  nickname: string;
  phone: string;
  role: string;
}

export interface AdminOverviewStats {
  users: number;
  new_today: number;
  active7: number;
  answers_today: number;
  answers_total: number;
  posts: number;
  replies: number;
  pending_reports: number;
  sessions: number;
  pendingFlags: number;
}

export interface AdminUserRow {
  id: string;
  phone: string;
  nickname: string;
  provider: string;
  role: 'user' | 'super_admin';
  status: 'active' | 'disabled' | 'deleted';
  bannedUntil: number;
  createdAt: number;
  lastLoginAt: number;
  answers: number;
  posts: number;
  /** 弱口令待整改：下次登录会被强制改密 */
  passwordWeak?: boolean;
}

export interface AdminPostRow {
  id: string;
  author: string;
  ownerId: string;
  title: string;
  body: string;
  at: number;
  likes: number;
  pinned: boolean;
  locked: boolean;
  hidden: boolean;
  replyCount: number;
  reportCount: number;
}

export interface AdminReportRow {
  id: string;
  target_type: 'post' | 'reply' | 'user';
  target_id: string;
  reporter_id: string;
  reporter_name?: string;
  reason: string;
  status: 'pending' | 'resolved' | 'rejected';
  at: number;
  target_name?: string | null;
  handled_by?: string;
  handled_at?: number;
}

export interface AdminAnnouncement {
  id: string;
  title: string;
  body: string;
  level: 'info' | 'important' | 'urgent';
  pinned: number;
  active: number;
  author_id: string;
  at: number;
}

export interface AdminFlag {
  id: string;
  question_id: string;
  reporter_id: string;
  reporter_name?: string;
  kind: string;
  note: string;
  status: string;
  at: number;
}

export interface AdminOverride {
  question_id: string;
  action: 'hide' | 'fix';
  patch: string;
  note: string;
  admin_id: string;
  at: number;
}

export interface AdminAuditRow {
  id: string;
  admin_id: string;
  admin_name: string;
  action: string;
  target_type: string;
  target_id: string;
  detail: string;
  ip: string;
  user_agent: string;
  at: number;
}

export interface Paged<T> {
  ok: boolean;
  total: number;
  page: number;
  pageSize: number;
  users?: T[];
  posts?: T[];
  reports?: T[];
  logs?: T[];
}

// ── 身份与 sudo ──
export const getAdminMe = () => guard(apiGet<{ ok: boolean; admin: AdminProfile; sudoUntil: number }>('/admin/me'));
export const sudo = (password: string) =>
  guard(apiPost<{ ok: boolean; message: string; sudoUntil?: number }>('/admin/sudo', { password }));

// ── 总览与看板 ──
export const getOverview = () =>
  guard(apiGet<{ ok: boolean; stats: AdminOverviewStats }>('/admin/overview'));
export const getStats = (days = 7) => guard(apiGet<any>(`/admin/stats?days=${days}`));

// ── 用户 ──
export const listUsers = (params: { q?: string; status?: string; page?: number }) => {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.status && params.status !== 'all') search.set('status', params.status);
  if (params.page) search.set('page', String(params.page));
  return guard(apiGet<Paged<AdminUserRow>>(`/admin/users?${search.toString()}`));
};
export const getUser = (id: string) => guard(apiGet<any>(`/admin/users/${id}`));
export const setUserStatus = (id: string, status: string, until?: number, reason = '') =>
  guard(apiPost<any>(`/admin/users/${id}/status`, { status, until, reason }));
export const forceLogout = (id: string) => guard(apiPost<any>(`/admin/users/${id}/logout`, {}));
export const resetUserPassword = (id: string) => guard(apiPost<any>(`/admin/users/${id}/reset-password`, {}));
export const renameUser = (id: string, nickname: string) => guard(apiPatch<any>(`/admin/users/${id}`, { nickname }));
export const setUserRole = (id: string, role: string) => guard(apiPost<any>(`/admin/users/${id}/role`, { role }));
export const deleteUser = (id: string) => guard(apiDelete<any>(`/admin/users/${id}`));
export const purgeUser = (id: string) => guard(apiDelete<any>(`/admin/users/${id}/purge`));

// ── 内容 ──
export const listPosts = (params: { q?: string; filter?: string; page?: number }) => {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.filter && params.filter !== 'all') search.set('filter', params.filter);
  if (params.page) search.set('page', String(params.page));
  return guard(apiGet<Paged<AdminPostRow>>(`/admin/posts?${search.toString()}`));
};
export const listReplies = (postId: string) => guard(apiGet<any>(`/admin/posts/${postId}/replies`));
export const postAction = (id: string, action: string) => guard(apiPost<any>(`/admin/posts/${id}/action`, { action }));
export const deleteReply = (id: string) => guard(apiDelete<any>(`/admin/replies/${id}`));
export const bulkDeletePosts = (ids: string[]) => guard(apiPost<any>('/admin/posts/bulk-delete', { ids }));

// ── 举报 ──
export const listReports = (status = 'pending', page = 1) =>
  guard(apiGet<Paged<AdminReportRow>>(`/admin/reports?status=${status}&page=${page}`));
export const handleReport = (id: string, action: string, note = '') =>
  guard(apiPost<any>(`/admin/reports/${id}/handle`, { action, note }));

// ── 公告 ──
export const listAnnouncements = () =>
  guard(apiGet<{ ok: boolean; announcements: AdminAnnouncement[] }>('/admin/announcements'));
export const createAnnouncement = (body: { title: string; body: string; level: string; pinned: boolean }) =>
  guard(apiPost<any>('/admin/announcements', { ...body, active: true }));
export const updateAnnouncement = (id: string, body: Record<string, unknown>) =>
  guard(apiPatch<any>(`/admin/announcements/${id}`, body));
export const deleteAnnouncement = (id: string) => guard(apiDelete<any>(`/admin/announcements/${id}`));

// ── 题目 ──
export const listFlags = (status = 'pending') =>
  guard(apiGet<{ ok: boolean; total: number; flags: AdminFlag[]; overrides: AdminOverride[] }>(`/admin/question-flags?status=${status}`));
export const resolveFlag = (id: string, action: 'resolved' | 'rejected') =>
  guard(apiPost<any>(`/admin/question-flags/${id}/resolve`, { action }));
export const upsertOverride = (body: { questionId: string; action: string; patch?: Record<string, unknown>; note?: string }) =>
  guard(apiPost<any>('/admin/question-overrides', body));
export const deleteOverride = (id: string) => guard(apiDelete<any>(`/admin/question-overrides/${id}`));

// ── 运维 ──
export const listBackups = () =>
  guard(apiGet<{ ok: boolean; backups: { name: string; size: number; at: number }[]; maxBackups: number }>('/admin/backups'));
export const createBackup = () => guard(apiPost<any>('/admin/backups', {}));
export const restoreBackup = (name: string) => guard(apiPost<any>(`/admin/backups/${name}/restore`, {}));
export const listLimits = () =>
  guard(apiGet<{ ok: boolean; limits: { key: string; failures: number; locked_until: number; locked: boolean; updated_at: number }[] }>('/admin/limits'));
export const clearLimit = (key: string) => guard(apiDelete<any>(`/admin/limits/${encodeURIComponent(key)}`));
export const getSystem = () => guard(apiGet<any>('/admin/system'));

/** 备份下载带鉴权头，不能直接用 <a href>，这里手动 fetch 成 blob 再触发下载。 */
export async function downloadBackup(name: string) {
  const token = getToken();
  const response = await fetch(`${API_BASE}/admin/backups/${encodeURIComponent(name)}/download`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    if (response.status === 403) throw new SudoRequiredError();
    throw new Error('下载失败');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

// ── 审计 ──
export const listAudit = (params: { action?: string; adminId?: string; page?: number }) => {
  const search = new URLSearchParams();
  if (params.action) search.set('action', params.action);
  if (params.adminId) search.set('adminId', params.adminId);
  if (params.page) search.set('page', String(params.page));
  return guard(apiGet<Paged<AdminAuditRow>>(`/admin/audit?${search.toString()}`));
};
