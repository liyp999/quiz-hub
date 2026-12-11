import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  fetchGujiStats,
  startGujiPrewarm,
  startGujiSync,
  type IGujiStats,
} from '@/lib/guji';
import { cn } from '@/lib/utils';

function stamp(ms: number): string {
  if (!ms) return '尚未运行';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 运维页的「古籍书源」卡片：看各书源规模、关联与预热进度，必要时手动补一次。 */
export default function GujiSourceCard() {
  const [stats, setStats] = useState<IGujiStats | null>(null);
  const [busy, setBusy] = useState<'sync' | 'prewarm' | null>(null);
  const timer = useRef<number | null>(null);

  const load = useCallback(() => {
    fetchGujiStats()
      .then((s) => {
        setStats(s);
        if (!s.sync.running && !s.prewarm?.running && timer.current) {
          window.clearInterval(timer.current);
          timer.current = null;
          setBusy(null);
        }
      })
      .catch(() => setStats(null));
  }, []);

  useEffect(() => {
    load();
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [load]);

  const run = async (kind: 'sync' | 'prewarm') => {
    setBusy(kind);
    try {
      if (kind === 'sync') await startGujiSync();
      else await startGujiPrewarm();
      if (!timer.current) timer.current = window.setInterval(load, 2500);
    } catch {
      setBusy(null);
    }
  };

  const syncing = Boolean(stats?.sync.running);
  const prewarming = Boolean(stats?.prewarm?.running);
  const prewarm = stats?.prewarm;

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[13px] font-medium">古籍书源</h2>
        <Button
          size="sm"
          variant="outline"
          className="ml-auto h-7 text-[11px]"
          disabled={Boolean(busy) || syncing}
          onClick={() => void run('sync')}
        >
          <RefreshCw className={cn('mr-1 size-3', (busy === 'sync' || syncing) && 'animate-spin')} />
          {syncing ? '同步中' : '同步书目'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-[11px]"
          disabled={Boolean(busy) || prewarming}
          onClick={() => void run('prewarm')}
        >
          <Zap className={cn('mr-1 size-3', (busy === 'prewarm' || prewarming) && 'animate-pulse')} />
          {prewarming ? '预热中' : '批量预热'}
        </Button>
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        各书源每天自动核对一次书目；同名书自动关联，主源抓不到正文时按顺序回落到其它书源。
        常读经典与按经史子集均衡挑选的书目由后台预热目录与首篇，点开即读，不必等网络。
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Cell label="书源" value={stats ? `${stats.sources.length} 个` : '—'} />
        <Cell label="书目" value={stats ? `${stats.total} 部` : '—'} />
        <Cell label="跨源关联" value={stats ? `${stats.linked} 部` : '—'} />
        <Cell label="已缓存章节" value={stats ? `${stats.chaptersCached} 篇` : '—'} />
      </div>

      {stats ? (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          {stats.sources.map((s) => (
            <span key={s.name} className="font-mono">
              {s.label} {s.bookCount} 部 · {stamp(s.lastSync)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>上次预热 {stamp(stats?.lastPrewarm ?? 0)}</span>
        {syncing && stats?.sync ? (
          <span className="font-mono">
            同步 {stats.sync.done}/{stats.sync.total}
          </span>
        ) : null}
        {prewarming && prewarm ? (
          <span className="font-mono">
            预热 {prewarm.done}/{prewarm.total}
            {prewarm.current ? ` · ${prewarm.current}` : ''}
          </span>
        ) : null}
        {stats?.sync.error ? <span className="text-destructive">{stats.sync.error}</span> : null}
        {prewarm?.error ? <span className="text-destructive">{prewarm.error}</span> : null}
      </div>
    </section>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-card-border px-3 py-2">
      <p className="text-[10.5px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-mono text-[12px] text-foreground">{value}</p>
    </div>
  );
}
