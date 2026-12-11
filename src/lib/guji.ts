// EXPORTS: IGujiBook, IGujiChapterRef, IGujiDetail, IGujiStats, SECTION_TABS, fetchGujiStats,
//          searchGujiBooks, fetchGujiBook, fetchGujiChapter, startGujiSync, startGujiPrewarm
//
// 古籍全库数据层：书目与正文都在服务端（服务端再向公开书源抓取并缓存），
// 前端只负责查询与展示，不做本地镜像——这样书源更新后刷新就能看到新书。

import { apiGet, apiPost } from '@/lib/api';

export interface IGujiBook {
  id: string;
  title: string;
  section: string;
  tag: string;
  category: string;
  author: string;
  dynasty: string;
  summary: string;
  marks: string;
  chapterCount: number;
  url: string;
  source: string;
  sourceLabel: string;
}

export interface IGujiChapterRef {
  idx: number;
  title: string;
}

export interface IGujiDetail extends IGujiBook {
  chapters: IGujiChapterRef[];
}

export interface IGujiSourceInfo {
  name: string;
  label: string;
  url: string;
  bookCount: number;
  lastSync: number;
}

export interface IGujiStats {
  total: number;
  bySection: Record<string, number>;
  byCategory: Record<string, number>;
  chaptersCached: number;
  linked: number;
  lastSync: number;
  lastPrewarm: number;
  source: IGujiSourceInfo;
  sources: IGujiSourceInfo[];
  sync: { running: boolean; done: number; total: number; error: string };
  prewarm: {
    running: boolean;
    done: number;
    total: number;
    current: string;
    error: string;
    chapters: number;
  };
}

export const SECTION_TABS = ['全部', '经部', '史部', '子部', '集部'] as const;

export async function fetchGujiStats(): Promise<IGujiStats> {
  return apiGet<IGujiStats>('/guji/stats');
}

export async function searchGujiBooks(params: {
  q?: string;
  section?: string;
  category?: string;
  source?: string;
  offset?: number;
  limit?: number;
}): Promise<{ total: number; items: IGujiBook[] }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.section) qs.set('section', params.section);
  if (params.category) qs.set('category', params.category);
  if (params.source) qs.set('source', params.source);
  if (params.offset) qs.set('offset', String(params.offset));
  if (params.limit) qs.set('limit', String(params.limit));
  const tail = qs.toString();
  return apiGet<{ total: number; items: IGujiBook[] }>(`/guji/books${tail ? `?${tail}` : ''}`);
}

export async function fetchGujiBook(id: string): Promise<IGujiDetail> {
  return apiGet<IGujiDetail>(`/guji/books/${encodeURIComponent(id)}`);
}

export async function fetchGujiChapter(
  id: string,
  idx: number,
): Promise<{ idx: number; title: string; paragraphs: string[] }> {
  return apiGet<{ idx: number; title: string; paragraphs: string[] }>(
    `/guji/books/${encodeURIComponent(id)}/chapters/${idx}`,
  );
}

/** 管理员手动补一次书目（后台跑，用 stats 里的 sync 看进度）。 */
export async function startGujiSync(): Promise<{ ok: boolean; message: string }> {
  return apiPost<{ ok: boolean; message: string }>('/admin/guji/sync');
}

/** 管理员手动预热热门书：补目录与首篇正文，用 stats.prewarm 看进度。 */
export async function startGujiPrewarm(): Promise<{ ok: boolean; message: string }> {
  return apiPost<{ ok: boolean; message: string }>('/admin/guji/prewarm');
}
