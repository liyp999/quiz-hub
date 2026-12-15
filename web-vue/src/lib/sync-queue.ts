// EXPORTS: queueWrite, pendingCount, onQueueChange, flushQueue, startSyncQueue, clearQueue
//
// 离线写重试队列：写操作先更新本地镜像，再经这里发往服务端。
// 失败时持久化到 localStorage，网络恢复或定时重放，避免静默丢数据。
// 幂等由后端保证：帖子/回复用 client_id，点赞用 liked 指定状态，进度类本身可重放。

import { apiFetch } from '@/lib/api';

const QUEUE_KEY = 'quiz-hub:sync-queue';
const RETRY_MS = 30_000;

export interface ISyncOp {
  id: string;
  method: 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  label: string;
  at: number;
  tries: number;
}

let queue: ISyncOp[] = load();
const listeners = new Set<() => void>();
let flushing = false;
let started = false;

function load(): ISyncOp[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as ISyncOp[]) : [];
  } catch {
    return [];
  }
}

function persist() {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    /* 隐私模式静默降级 */
  }
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function pendingCount(): number {
  return queue.length;
}

/** 订阅队列变化，返回取消订阅函数。 */
export function onQueueChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * 入队一条写操作并立即尝试同步。
 * 幂等键由调用方在 body 里带 client_id；点赞带 liked 指定状态。
 */
export function queueWrite(op: Omit<ISyncOp, 'id' | 'at' | 'tries'>): void {
  queue.push({
    ...op,
    id: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    tries: 0,
  });
  persist();
  notify();
  void flushQueue();
}

/** 清空队列（退出登录时调用，避免串号）。 */
export function clearQueue(): void {
  queue = [];
  persist();
  notify();
}

/** 顺序重放队列。网络/服务错误保留待下次重试；4xx 业务错误丢弃避免卡死。 */
export async function flushQueue(): Promise<void> {
  if (flushing || queue.length === 0) return;
  flushing = true;
  try {
    while (queue.length > 0) {
      const op = queue[0];
      try {
        await apiFetch(op.path, { method: op.method, body: op.body });
        queue.shift();
        persist();
        notify();
      } catch (error) {
        const status = (error as { status?: number })?.status ?? 0;
        if (status >= 400 && status < 500) {
          // 业务错误（如帖子已删），重放没有意义，丢弃
          queue.shift();
          persist();
          notify();
        } else {
          // 网络错误或 5xx：保留，下一轮重试
          op.tries += 1;
          notify();
          break;
        }
      }
    }
  } finally {
    flushing = false;
  }
}

let timer: number | null = null;
let onOnline: (() => void) | null = null;

/** 启动后台同步：网络恢复时 + 定时轮询。返回清理函数。 */
export function startSyncQueue(): () => void {
  if (started) {
    return () => undefined;
  }
  started = true;
  onOnline = () => void flushQueue();
  window.addEventListener('online', onOnline);
  timer = window.setInterval(() => {
    if (!document.hidden && queue.length > 0) void flushQueue();
  }, RETRY_MS);
  void flushQueue();
  return () => {
    if (timer !== null) window.clearInterval(timer);
    if (onOnline) window.removeEventListener('online', onOnline);
    started = false;
    timer = null;
    onOnline = null;
  };
}
