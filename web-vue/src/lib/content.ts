// EXPORTS: ITrackRow, ICustomQuestion, fetchMusicTracks, fetchCustomQuestions,
//          adminListTracks, adminSaveTrack, adminDeleteTrack, adminReorderTracks,
//          adminUploadAudio, adminListQuestions, adminSaveQuestion, adminToggleQuestion, adminDeleteQuestion,
//          adminUploadQuestionAsset, adminImportQuestions, questionAssetUrl
//
// 可持续更新的内容：音乐曲目 / 管理员自定义题目。
// 公开读取走 /api/*（无需登录）；管理写入走 /api/admin/*（需管理员令牌）。
import { apiGet, apiPost, apiDelete, getToken } from '@/lib/api';

export interface ITrackRow {
  id: string;
  title: string;
  artist: string;
  note: string;
  tone: string;
  src: string;
  sortOrder: number;
  enabled: boolean;
  origin: 'builtin' | 'custom';
  createdAt: number;
  updatedAt: number;
}

export interface ICustomQuestion {
  id?: string;
  stage: string;
  subject: string;
  grade: string;
  topic: string;
  stem: string;
  options: string[];
  answer: number;
  explanation: string;
  image?: string;
  level: '基础' | '进阶' | '挑战';
  enabled?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

// ── 公开读取 ──
export function fetchMusicTracks(): Promise<{ tracks: ITrackRow[] }> {
  return apiGet('/music/tracks', false);
}

export function fetchCustomQuestions(stage?: string): Promise<{ questions: ICustomQuestion[] }> {
  return apiGet(stage ? `/custom-questions?stage=${encodeURIComponent(stage)}` : '/custom-questions', false);
}

// ── 管理端 ──
export function adminListTracks(): Promise<{ tracks: ITrackRow[] }> {
  return apiGet('/admin/music/tracks');
}

export function adminSaveTrack(body: {
  id?: string; title: string; artist?: string; note?: string;
  tone?: string; src?: string; enabled?: boolean;
}): Promise<{ ok: boolean; message: string; id?: string }> {
  return apiPost('/admin/music/tracks', body);
}

export function adminDeleteTrack(id: string): Promise<{ ok: boolean; message: string }> {
  return apiDelete(`/admin/music/tracks/${encodeURIComponent(id)}`);
}

export function adminReorderTracks(ids: string[]): Promise<{ ok: boolean; message: string }> {
  return apiPost('/admin/music/tracks/reorder', { ids });
}

/** 上传音频，返回对外 src。用原生 fetch 走 multipart（apiFetch 只发 JSON）。 */
export async function adminUploadAudio(file: File): Promise<{ ok: boolean; src?: string; message?: string }> {
  const token = getToken();
  const form = new FormData();
  form.append('file', file);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch('/api/admin/music/upload', { method: 'POST', headers, body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail || '上传失败');
  return data;
}

export function adminListQuestions(stage?: string): Promise<{ questions: ICustomQuestion[] }> {
  return apiGet(stage ? `/admin/custom-questions?stage=${encodeURIComponent(stage)}` : '/admin/custom-questions');
}

export function adminSaveQuestion(q: ICustomQuestion): Promise<{ ok: boolean; message: string; question?: ICustomQuestion }> {
  return apiPost('/admin/custom-questions', q);
}

export function adminToggleQuestion(id: string, enabled: boolean): Promise<{ ok: boolean; message: string }> {
  return apiPost(`/admin/custom-questions/${encodeURIComponent(id)}/enabled`, { enabled });
}

export function adminDeleteQuestion(id: string): Promise<{ ok: boolean; message: string }> {
  return apiDelete(`/admin/custom-questions/${encodeURIComponent(id)}`);
}

/** 把 question-assets/xxx 形式的 src 转成可访问的 URL；非法值返回空串。 */
export function questionAssetUrl(src?: string): string {
  if (!src || !src.startsWith('question-assets/')) return '';
  const name = src.slice('question-assets/'.length);
  return name && !name.includes('/') ? `/api/question-assets/${encodeURIComponent(name)}` : '';
}

/** multipart 上传的公共实现（apiFetch 只发 JSON）。 */
async function adminUpload(path: string, form: FormData): Promise<any> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { method: 'POST', headers, body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail || data?.message || '上传失败');
  return data;
}

/** 上传题干配图，返回 image 字段可用的 src。 */
export async function adminUploadQuestionAsset(file: File): Promise<{ ok: boolean; src?: string; message?: string }> {
  const form = new FormData();
  form.append('file', file);
  return await adminUpload('/api/admin/question-assets/upload', form);
}

/** 上传 CSV/TSV/TXT/JSON 批量补充题目，返回成功数与逐行失败原因。 */
export async function adminImportQuestions(
  file: File,
  defaults: { stage?: string; subject?: string } = {},
): Promise<{ ok: boolean; message: string; created: number; errors: string[] }> {
  const form = new FormData();
  form.append('file', file);
  form.append('stage', defaults.stage ?? '');
  form.append('subject', defaults.subject ?? '');
  return await adminUpload('/api/admin/questions/import', form);
}
