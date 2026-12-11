import { useEffect, useState } from 'react';
import { Megaphone, X } from 'lucide-react';
import { apiGet } from '@/lib/api';

interface Announcement {
  id: string;
  title: string;
  body: string;
  level: 'info' | 'important' | 'urgent';
  pinned: number;
  at: number;
}

const DISMISS_KEY = 'quiz-hub:dismissed-announcements';

const LEVEL_STYLE: Record<string, string> = {
  info: 'border-l-primary',
  important: 'border-l-warning',
  urgent: 'border-l-destructive',
};

function readDismissed(): string[] {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/**
 * 首页公告条。超管在后台发布后立刻出现在这里。
 * 用户可单条关闭，关闭记录存 localStorage（换设备会再看到一次）。
 */
export default function AnnouncementBar() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    apiGet<{ announcements: Announcement[] }>('/announcements')
      .then((data) => {
        if (alive) setItems(data.announcements ?? []);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const visible = items.filter((item) => !dismissed.includes(item.id));
  if (visible.length === 0) return null;

  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50);
    setDismissed(next);
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      /* 隐私模式忽略 */
    }
  };

  return (
    <div className="mb-4 space-y-2">
      {visible.map((item) => {
        const open = expanded === item.id;
        return (
          <div
            key={item.id}
            className={`rounded-r-md border border-border border-l-2 bg-card px-3 py-2 ${
              LEVEL_STYLE[item.level] ?? 'border-l-primary'
            }`}
          >
            <div className="flex items-start gap-2">
              <Megaphone className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <button
                type="button"
                onClick={() => setExpanded(open ? null : item.id)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="text-[13px] text-foreground">{item.title}</span>
                <span className={`ml-2 text-[12px] text-muted-foreground ${open ? '' : 'line-clamp-1'}`}>
                  {item.body}
                </span>
              </button>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="关闭公告"
                className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
            {open ? (
              <p className="mt-1.5 whitespace-pre-wrap pl-5 text-[12px] leading-relaxed text-muted-foreground">
                {item.body}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
