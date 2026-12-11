import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getOverview, getStats, type AdminOverviewStats } from '@/lib/admin';
import { formatDate } from '@/lib/admin-format';

const CARDS: { key: keyof AdminOverviewStats; label: string; hint?: string }[] = [
  { key: 'users', label: '注册用户', hint: '不含已注销' },
  { key: 'new_today', label: '今日新增' },
  { key: 'active7', label: '7 日活跃', hint: '有登录记录' },
  { key: 'answers_today', label: '今日答题' },
  { key: 'answers_total', label: '累计答题' },
  { key: 'posts', label: '帖子', hint: '不含已隐藏' },
  { key: 'replies', label: '回复' },
  { key: 'sessions', label: '在线会话' },
];

export default function OverviewSection() {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [daily, setDaily] = useState<{ day: string; answered: number; correct: number }[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([getOverview(), getStats(7)])
      .then(([overview, series]) => {
        if (!alive) return;
        setStats(overview.stats);
        setDaily(series.daily ?? []);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : '加载失败');
      });
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <p className="text-[13px] text-destructive">{error}</p>;
  if (!stats) return <p className="text-[13px] text-muted-foreground">载入中…</p>;

  const peak = Math.max(1, ...daily.map((d) => d.answered));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-lg">总览</h1>
        <p className="mt-1 text-[12px] text-muted-foreground">站点当前状态，数字每次进入页面重新拉取。</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CARDS.map((card) => (
          <div key={card.key} className="rounded-lg bg-muted px-3.5 py-3">
            <div className="text-[11px] text-muted-foreground">{card.label}</div>
            <div className="mt-1 font-mono text-xl tabular-nums">{stats[card.key] ?? 0}</div>
            {card.hint ? <div className="mt-0.5 text-[10px] text-muted-foreground/70">{card.hint}</div> : null}
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/admin/reports"
          className="flex items-center justify-between rounded-lg border border-card-border px-4 py-3 transition-colors hover:border-primary-border"
        >
          <div>
            <div className="text-[12px] text-muted-foreground">待处理举报</div>
            <div className="mt-0.5 font-mono text-lg tabular-nums">{stats.pending_reports}</div>
          </div>
          <span className="text-[11px] text-muted-foreground">去处理 →</span>
        </Link>
        <Link
          to="/admin/questions"
          className="flex items-center justify-between rounded-lg border border-card-border px-4 py-3 transition-colors hover:border-primary-border"
        >
          <div>
            <div className="text-[12px] text-muted-foreground">待处理题目反馈</div>
            <div className="mt-0.5 font-mono text-lg tabular-nums">{stats.pendingFlags}</div>
          </div>
          <span className="text-[11px] text-muted-foreground">去处理 →</span>
        </Link>
      </div>

      <section>
        <h2 className="text-[13px] font-medium">近 7 天答题量</h2>
        {daily.length === 0 ? (
          <p className="mt-3 text-[12px] text-muted-foreground">这几天还没有答题记录。</p>
        ) : (
          <div className="mt-3 flex items-end gap-2">
            {daily.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex h-28 w-full items-end">
                  <div
                    className="w-full rounded-sm bg-primary/70"
                    style={{ height: `${Math.max(4, (d.answered / peak) * 100)}%` }}
                    title={`${d.day} 答 ${d.answered} 题，对 ${d.correct} 题`}
                  />
                </div>
                <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {formatDate(new Date(`${d.day}T00:00:00`).getTime()).slice(5)}
                </span>
                <span className="font-mono text-[10px] tabular-nums">{d.answered}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
