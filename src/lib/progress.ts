// EXPORTS: recordAttempt, readAnswers, wrongList, removeWrong, clearWrong, todayStats, overallStats, dailySeries, IDailyPoint, loadSettings, saveSettings, hydrateProgress
//
// 答题记录、错题本、每日统计：服务端 SQLite 为准，浏览器保留一份镜像。
// 同步函数仍从镜像即时读取（页面无需改动），写操作先更新镜像再后台打 API；
// 登录后 hydrateProgress() 从服务端拉取全量覆盖镜像，实现跨设备同步。
// 音量/循环是设备偏好，仍只存本机。

import { apiGet, apiPost, apiDelete, apiPut } from '@/lib/api';
import { queueWrite } from '@/lib/sync-queue';

const NS = 'quiz-hub';
const MIRROR_KEY = `${NS}:progress-mirror`;

interface IAttempt {
  selected: number;
  at: number;
  correct: boolean;
}
interface IWrongEntry {
  selected: number;
  at: number;
}
interface IDaily {
  answered: number;
  correct: number;
}
interface ISettings {
  volume: number;
  repeat: boolean;
}
interface IMirror {
  attempts: Record<string, IAttempt>;
  wrong: Record<string, IWrongEntry>;
  daily: Record<string, IDaily>;
  settings: ISettings;
}

type AttemptMap = Record<string, IAttempt>;
type WrongMap = Record<string, IWrongEntry>;
type DailyMap = Record<string, IDaily>;

const EMPTY: IMirror = { attempts: {}, wrong: {}, daily: {}, settings: { volume: 0.8, repeat: true } };
let mirror: IMirror = loadMirror();

function loadMirror(): IMirror {
  try {
    const raw = localStorage.getItem(MIRROR_KEY);
    if (!raw) return { ...EMPTY, attempts: {}, wrong: {}, daily: {}, settings: { ...EMPTY.settings } };
    const parsed = JSON.parse(raw) as Partial<IMirror>;
    return {
      attempts: parsed.attempts ?? {},
      wrong: parsed.wrong ?? {},
      daily: parsed.daily ?? {},
      settings: parsed.settings ?? { volume: 0.8, repeat: true },
    };
  } catch {
    return { ...EMPTY, attempts: {}, wrong: {}, daily: {}, settings: { ...EMPTY.settings } };
  }
}

function persist() {
  try {
    localStorage.setItem(MIRROR_KEY, JSON.stringify(mirror));
  } catch {
    /* 隐私模式静默降级 */
  }
}

/** 从服务端拉取全量进度覆盖本地镜像。登录成功后调用。 */
export async function hydrateProgress(): Promise<void> {
  try {
    const data = await apiGet<{
      attempts: AttemptMap;
      wrong: WrongMap;
      daily: DailyMap;
      settings: ISettings;
    }>('/progress');
    mirror = {
      attempts: data.attempts ?? {},
      wrong: data.wrong ?? {},
      daily: data.daily ?? {},
      settings: data.settings ?? { volume: 0.8, repeat: true },
    };
    persist();
  } catch {
    /* 离线时保留本地镜像 */
  }
}

/** 退出登录后清空内存镜像（避免串号）。 */
export function resetProgressMirror() {
  mirror = { ...EMPTY, attempts: {}, wrong: {}, daily: {}, settings: { volume: 0.8, repeat: true } };
  persist();
}

function dayKey(at: number): string {
  const d = new Date(at);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function recordAttempt(questionId: string, selected: number, correct: boolean) {
  const at = Date.now();
  // 本地即时更新
  mirror.attempts[questionId] = { selected, at, correct };
  const key = dayKey(at);
  const prev = mirror.daily[key] ?? { answered: 0, correct: 0 };
  mirror.daily[key] = { answered: prev.answered + 1, correct: prev.correct + (correct ? 1 : 0) };
  if (correct) delete mirror.wrong[questionId];
  else mirror.wrong[questionId] = { selected, at };
  persist();
  // 后台同步；失败进入重试队列，避免静默丢记录
  const body = { questionId, selected, correct };
  void apiPost('/progress/attempt', body).catch(() => {
    queueWrite({ method: 'POST', path: '/progress/attempt', body, label: '答题记录' });
  });
}

export function readAnswers(): AttemptMap {
  return mirror.attempts;
}

export function wrongList(): Array<{ id: string; selected: number; at: number }> {
  return Object.entries(mirror.wrong)
    .map(([id, v]) => ({ id, selected: v.selected, at: v.at }))
    .sort((a, b) => b.at - a.at);
}

export function removeWrong(questionId: string) {
  delete mirror.wrong[questionId];
  persist();
  const path = `/progress/wrong/${encodeURIComponent(questionId)}`;
  void apiDelete(path).catch(() => {
    queueWrite({ method: 'DELETE', path, label: '移出错题' });
  });
}

export function clearWrong() {
  mirror.wrong = {};
  persist();
  void apiDelete('/progress/wrong').catch(() => {
    queueWrite({ method: 'DELETE', path: '/progress/wrong', label: '清空错题本' });
  });
}

export function todayStats(): IDaily {
  return mirror.daily[dayKey(Date.now())] ?? { answered: 0, correct: 0 };
}

export function overallStats(): IDaily {
  const list = Object.values(mirror.attempts);
  return {
    answered: list.length,
    correct: list.filter((a) => a.correct).length,
  };
}

export interface IDailyPoint {
  day: string;
  answered: number;
  correct: number;
}

/** 最近 N 天的每日答题数据（缺勤补 0），按时间正序，用于趋势图。 */
export function dailySeries(days = 7): IDailyPoint[] {
  const out: IDailyPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = dayKey(d.getTime());
    const value = mirror.daily[key] ?? { answered: 0, correct: 0 };
    out.push({ day: key, answered: value.answered, correct: value.correct });
  }
  return out;
}

/** 音量、循环这类是设备偏好，不跟账号走 */
export function loadSettings(): ISettings {
  return mirror.settings;
}

export function saveSettings(patch: Partial<ISettings>) {
  mirror.settings = { ...mirror.settings, ...patch };
  persist();
  void apiPut('/progress/settings', patch).catch(() => {
    queueWrite({ method: 'PUT', path: '/progress/settings', body: patch, label: '播放设置' });
  });
}
