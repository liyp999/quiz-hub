// EXPORTS: recordAttempt, readAnswers, wrongList, removeWrong, clearWrong, todayStats, overallStats, loadSettings, saveSettings

/**
 * 答题记录、错题本、每日统计按账号隔离：键名带当前登录用户的 id，
 * A 账号的错题不会出现在 B 账号里。播放器音量这类设备偏好是全机共用。
 * 老版本留下的全局键（quiz-hub:attempts 等）在第一次登录时并入当前账号。
 */

const NS = 'quiz-hub';
const SESSION_KEY = 'auth-session';
const MIGRATED_KEY = 'data-migrated';
const LEGACY_KEYS = ['attempts', 'wrong', 'daily'] as const;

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

type AttemptMap = Record<string, IAttempt>;
type WrongMap = Record<string, IWrongEntry>;
type DailyMap = Record<string, IDaily>;

function currentUserId(): string | null {
  try {
    const raw = localStorage.getItem(`${NS}:${SESSION_KEY}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: string };
    return parsed?.id ?? null;
  } catch {
    return null;
  }
}

function scopeKey(name: string): string {
  const userId = currentUserId();
  return userId ? `${NS}:user:${userId}:${name}` : `${NS}:guest:${name}`;
}

function migrateLegacyData() {
  try {
    if (localStorage.getItem(`${NS}:${MIGRATED_KEY}`)) return;
    const userId = currentUserId();
    if (!userId) return;
    for (const name of LEGACY_KEYS) {
      const legacy = localStorage.getItem(`${NS}:${name}`);
      if (legacy === null) continue;
      const target = `${NS}:user:${userId}:${name}`;
      if (localStorage.getItem(target) === null) {
        localStorage.setItem(target, legacy);
      }
      localStorage.removeItem(`${NS}:${name}`);
    }
    localStorage.setItem(`${NS}:${MIGRATED_KEY}`, '1');
  } catch {
    /* 隐私模式下静默降级 */
  }
}

function read<T>(name: string, fallback: T, global = false): T {
  try {
    migrateLegacyData();
    const key = global ? `${NS}:${name}` : scopeKey(name);
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(name: string, value: unknown, global = false) {
  try {
    migrateLegacyData();
    const key = global ? `${NS}:${name}` : scopeKey(name);
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 同上 */
  }
}

function dayKey(at: number): string {
  const d = new Date(at);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function recordAttempt(questionId: string, selected: number, correct: boolean) {
  const at = Date.now();
  const attempts = read<AttemptMap>('attempts', {});
  attempts[questionId] = { selected, at, correct };
  write('attempts', attempts);

  const daily = read<DailyMap>('daily', {});
  const key = dayKey(at);
  const prev = daily[key] ?? { answered: 0, correct: 0 };
  daily[key] = {
    answered: prev.answered + 1,
    correct: prev.correct + (correct ? 1 : 0),
  };
  write('daily', daily);

  const wrong = read<WrongMap>('wrong', {});
  if (correct) {
    delete wrong[questionId];
  } else {
    wrong[questionId] = { selected, at };
  }
  write('wrong', wrong);
}

export function readAnswers(): AttemptMap {
  return read<AttemptMap>('attempts', {});
}

export function wrongList(): Array<{ id: string; selected: number; at: number }> {
  const wrong = read<WrongMap>('wrong', {});
  return Object.entries(wrong)
    .map(([id, v]) => ({ id, selected: v.selected, at: v.at }))
    .sort((a, b) => b.at - a.at);
}

export function removeWrong(questionId: string) {
  const wrong = read<WrongMap>('wrong', {});
  delete wrong[questionId];
  write('wrong', wrong);
}

export function clearWrong() {
  write('wrong', {});
}

export function todayStats(): IDaily {
  const daily = read<DailyMap>('daily', {});
  return daily[dayKey(Date.now())] ?? { answered: 0, correct: 0 };
}

export function overallStats(): IDaily {
  const attempts = read<AttemptMap>('attempts', {});
  const list = Object.values(attempts);
  return {
    answered: list.length,
    correct: list.filter((a) => a.correct).length,
  };
}

/** 音量、循环这类是设备偏好，不跟账号走 */
export function loadSettings(): ISettings {
  return read<ISettings>('settings', { volume: 0.8, repeat: true }, true);
}

export function saveSettings(patch: Partial<ISettings>) {
  const prev = loadSettings();
  write('settings', { ...prev, ...patch }, true);
}
