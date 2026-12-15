// EXPORTS: useStudyClock, getStudySnapshot, pauseStudy, resumeStudy, toggleStudyPause, resetStudy, formatClockTime, formatTodayLabel, formatShortDate, formatCompactDate, formatBarDate, formatDuration, formatSession

import { shallowRef, onMounted, onUnmounted, type Ref } from 'vue';

/**
 * 自习时钟：北京时间 + 本次/今日自习时长。
 *
 * 三个设计要点：
 * 1. 时区固定 UTC+8，不跟浏览器本地时区走——用户在外地或系统时区不对时，
 *    「北京时间」仍然是对的。
 * 2. 时长只在页面可见时累加，切到后台、锁屏、睡眠都不计入，
 *    否则挂机一晚上会得到一个假的自习时长。
 * 3. 可以手动暂停/继续。暂停后钟表照走（北京时间一直在动），但时长不再增加，
 *    暂停状态存在 sessionStorage 里，刷新也保持暂停。
 */

const SESSION_KEY = 'quiz-hub:study-session';
const DAILY_KEY = 'quiz-hub:study-daily';
const PAUSED_KEY = 'quiz-hub:study-paused';
const BJ_OFFSET = 8 * 60 * 60 * 1000;
/** 单次 tick 最多计入 2 秒，避免标签页冻结恢复后一次性补进几分钟 */
const MAX_TICK = 2000;
/** 每 5 次 tick 落盘一次，刷新最多丢 5 秒 */
const PERSIST_EVERY = 5;

export interface StudySnapshot {
  /** 当前时刻（用于取北京时间） */
  now: Date;
  /** 本次自习累计毫秒 */
  sessionMs: number;
  /** 今日累计毫秒 */
  todayMs: number;
  /** 是否已暂停计时 */
  paused: boolean;
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

interface BjParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

/** 把任意时刻换算成北京时间各字段（用 UTC 取值，避免受本机时区影响） */
export function beijingParts(date: Date): BjParts {
  const shifted = new Date(date.getTime() + BJ_OFFSET);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  };
}

/** 北京时间的日期键，用于判断是否跨天 */
function beijingDateKey(date: Date): string {
  const p = beijingParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatClockTime(date: Date): string {
  const p = beijingParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

/** 2026 年 12 月 10 日 · 星期四 */
export function formatTodayLabel(date: Date): string {
  const p = beijingParts(date);
  return `${p.year} 年 ${p.month} 月 ${p.day} 日 · ${WEEKDAYS[p.weekday]}`;
}

/** 短格式：12 月 10 日 星期四 */
export function formatShortDate(date: Date): string {
  const p = beijingParts(date);
  return `${p.month} 月 ${p.day} 日 ${WEEKDAYS[p.weekday]}`;
}

/** 更短的移动端格式：12 月 10 日 周四 */
export function formatCompactDate(date: Date): string {
  const p = beijingParts(date);
  return `${p.month} 月 ${p.day} 日 ${WEEKDAYS[p.weekday].replace('星期', '周')}`;
}

/** 手机顶部条用的紧凑格式：2026.12.10 周四（带年份，够短） */
export function formatBarDate(date: Date): string {
  const p = beijingParts(date);
  return `${p.year}.${pad(p.month)}.${pad(p.day)} ${WEEKDAYS[p.weekday].replace('星期', '周')}`;
}

/** 本次自习：00:12:34 */
export function formatSession(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** 今日累计：1 小时 23 分 / 23 分钟 / 不到 1 分钟 */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return `${hours} 小时 ${minutes} 分`;
  if (minutes > 0) return `${minutes} 分钟`;
  if (total > 0) return '不到 1 分钟';
  return '刚刚开始';
}

// ── 模块级单例：手机顶部条与桌面侧边栏可能同时挂载，必须共用同一份计时 ──

function readSession(): number {
  try {
    return Number(sessionStorage.getItem(SESSION_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function readPaused(): boolean {
  try {
    return sessionStorage.getItem(PAUSED_KEY) === '1';
  } catch {
    return false;
  }
}

interface DailyStore {
  date: string;
  ms: number;
}

function readDaily(todayKey: string): number {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as DailyStore;
    // 跨天就归零：今日累计只统计北京时间的今天
    if (parsed.date !== todayKey) return 0;
    return Number(parsed.ms) || 0;
  } catch {
    return 0;
  }
}

let sessionMs = 0;
let todayMs = 0;
let todayKey = '';
let paused = false;
let snapshot: StudySnapshot = { now: new Date(), sessionMs: 0, todayMs: 0, paused: false };
let started = false;
let lastTick = 0;
let tickCount = 0;
const listeners = new Set<() => void>();

function emit() {
  snapshot = { now: new Date(), sessionMs, todayMs, paused };
  listeners.forEach((fn) => fn());
}

function persist() {
  try {
    sessionStorage.setItem(SESSION_KEY, String(sessionMs));
    sessionStorage.setItem(PAUSED_KEY, paused ? '1' : '0');
    localStorage.setItem(DAILY_KEY, JSON.stringify({ date: todayKey, ms: todayMs }));
  } catch {
    /* 隐私模式静默降级，只是不跨刷新保留 */
  }
}

function tick() {
  const nowMs = Date.now();
  const delta = Math.min(Math.max(nowMs - lastTick, 0), MAX_TICK);
  lastTick = nowMs;

  // 跨过北京时间零点就把「今日」归零；「本次」是这一场自习，不跟着重置。
  // 先归零再累加，免得跨点那一秒被算进已经被清掉的上一天。
  const key = beijingDateKey(new Date(nowMs));
  if (key !== todayKey) {
    todayKey = key;
    todayMs = 0;
  }

  // 只在页面可见、且未暂停时计时；暂停时北京时间照常走
  const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
  if (visible && !paused) {
    sessionMs += delta;
    todayMs += delta;
  }

  tickCount += 1;
  if (tickCount % PERSIST_EVERY === 0) persist();
  emit();
}

function start() {
  if (started) return;
  started = true;
  todayKey = beijingDateKey(new Date());
  sessionMs = readSession();
  todayMs = readDaily(todayKey);
  paused = readPaused();
  lastTick = Date.now();
  snapshot = { now: new Date(), sessionMs, todayMs, paused };

  window.setInterval(tick, 1000);
  // 从后台切回来时重置基准，否则会把不可见的时间算进去
  document.addEventListener('visibilitychange', () => {
    lastTick = Date.now();
    if (document.visibilityState === 'hidden') persist();
  });
  window.addEventListener('beforeunload', persist);
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function getSnapshot(): StudySnapshot {
  return snapshot;
}

/** 读取当前快照，供非组件场景使用 */
export function getStudySnapshot(): StudySnapshot {
  return snapshot;
}

/** 暂停计时：钟表继续走，时长不再增加 */
export function pauseStudy() {
  if (paused) return;
  paused = true;
  persist();
  emit();
}

/** 继续计时：从当前时刻重新计起，暂停期间不计入 */
export function resumeStudy() {
  if (!paused) return;
  paused = false;
  lastTick = Date.now();
  persist();
  emit();
}

export function toggleStudyPause() {
  if (paused) resumeStudy();
  else pauseStudy();
}

/** 重置：本次自习与今日累计一起清零，并继续从 0 开始计（暂停中也会一并恢复计时） */
export function resetStudy() {
  if (!started) start();
  sessionMs = 0;
  todayMs = 0;
  paused = false;
  lastTick = Date.now();
  persist();
  emit();
}

/** 组件用的入口：自动启动计时并订阅每秒更新（Vue 版） */
export function useStudyClock(): { snapshot: Ref<StudySnapshot> } {
  const snapshot = shallowRef<StudySnapshot>(getSnapshot());
  let off: (() => void) | null = null;
  onMounted(() => {
    start();
    snapshot.value = getSnapshot();
    off = subscribe(() => (snapshot.value = getSnapshot()));
  });
  onUnmounted(() => off?.());
  return { snapshot };
}
