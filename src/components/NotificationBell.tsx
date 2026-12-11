import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Heart, MessageCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import {
  fetchUnreadCount,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type INotification,
} from '@/lib/notifications';

const POLL_MS = 15_000;

function timeLabel(at: number): string {
  const diff = Date.now() - at;
  const minute = 60 * 1000;
  if (diff < minute) return '刚刚';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`;
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(at));
}

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<INotification[]>([]);
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!user || document.hidden) return;
    try {
      const count = await fetchUnreadCount();
      setUnread(count);
      if (openRef.current) setItems(await fetchNotifications());
    } catch {
      // 后端暂时不可达时保留上一次结果，下一轮继续轮询
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      setItems([]);
      setOpen(false);
      openRef.current = false;
      return;
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [user, refresh]);

  // 点击面板外部关闭
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
        openRef.current = false;
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    openRef.current = next;
    if (next) {
      try {
        setItems(await fetchNotifications());
      } catch {
        // 离线时保留列表
      }
    }
  };

  const markRead = async () => {
    try {
      await markAllNotificationsRead();
      setUnread(0);
      setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch {
      // 忽略
    }
  };

  if (!user) return null;

  return (
    // 小屏：顶部内容容易被遮住，改为悬浮在底部播放器上方；桌面保持右上角
    <div
      ref={wrapRef}
      className="fixed bottom-[132px] right-4 z-50 md:bottom-auto md:right-6 md:top-6"
    >
      <button
        type="button"
        onClick={() => void toggleOpen()}
        aria-label="站内提醒"
        className={cn(
          'relative grid size-10 place-items-center rounded-full border bg-card/90 text-foreground shadow-sm backdrop-blur transition-colors',
          open ? 'border-primary' : 'border-border hover:border-primary',
        )}
      >
        <Bell className="size-[18px]" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[10px] font-medium leading-[18px] text-destructive-foreground shadow">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="glass absolute bottom-12 right-0 w-[min(88vw,350px)] rounded-xl border border-border p-2 shadow-2xl md:bottom-auto md:top-12">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <div>
              <p className="text-sm font-medium text-foreground">站内提醒</p>
              <p className="font-mono text-[10px] tracking-wider text-muted-foreground">
                {unread > 0 ? `${unread} 条未读 · 每 15 秒刷新` : '暂无未读 · 每 15 秒刷新'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void markRead()}
              disabled={unread === 0}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" />
              全部已读
            </button>
          </div>

          <div className="max-h-[min(60vh,380px)] overflow-y-auto rounded-lg border border-border/60">
            {items.length === 0 ? (
              <p className="px-3 py-10 text-center text-xs text-muted-foreground">
                还没有提醒。别人回复或点赞你的帖子后会出现在这里。
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openRef.current = false;
                        // 点开一条未读提醒只把这单条标为已读，其余未读保留
                        if (!item.read) {
                          void markNotificationRead(item.id)
                            .then((left) => {
                              setUnread(left);
                              setItems((prev) =>
                                prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)),
                              );
                            })
                            .catch(() => undefined);
                        }
                        // 演示通知没有对应帖子，只回交流区；真实通知记下目标帖子，跳转后滚动定位并展开回复框
                        if (item.postId !== 'demo') {
                          try {
                            sessionStorage.setItem(
                              'quiz-hub:focus-post',
                              JSON.stringify({ id: item.postId, reply: item.type === 'reply' }),
                            );
                          } catch {
                            /* 隐私模式忽略 */
                          }
                          // 已在交流区时页面不会重新挂载，用事件通知它立即定位
                          window.dispatchEvent(new Event('quiz-hub:focus-post'));
                        }
                        navigate('/community');
                      }}
                      className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-card/70"
                    >
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                        {item.type === 'like' ? (
                          <Heart className="size-3.5" />
                        ) : (
                          <MessageCircle className="size-3.5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-foreground">
                          <span className="font-medium">{item.actorName}</span>
                          {item.type === 'like' ? ' 赞了你的帖子' : ' 回复了你的帖子'}
                        </span>
                        <span className="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                          {item.excerpt}
                        </span>
                        <span className="mt-1 block font-mono text-[10px] text-muted-foreground">
                          {timeLabel(item.at)}
                        </span>
                      </span>
                      {!item.read ? (
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
