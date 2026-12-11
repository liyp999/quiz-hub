import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Hourglass, Pause, Play, RotateCcw } from 'lucide-react';
import {
  formatClockTime,
  formatBarDate,
  formatDuration,
  formatSession,
  formatTodayLabel,
  resetStudy,
  toggleStudyPause,
  useStudyClock,
} from '@/lib/study-clock';
import { cn } from '@/lib/utils';

interface Props {
  /** bar：手机顶部常驻条；card：桌面侧边栏卡片 */
  variant?: 'card' | 'bar';
  className?: string;
}

/**
 * 自习时钟：北京时间（固定 UTC+8）+ 本次/今日自习时长 + 暂停/重置。
 * 时长只在页面可见且未暂停时累加，切后台不计。
 */
export default function StudyClock({ variant = 'card', className }: Props) {
  const { now, sessionMs, todayMs, paused } = useStudyClock();
  // 重置是清数据，点第一下只进入确认态，3 秒内再点一次才真的清
  const [confirming, setConfirming] = useState(false);
  // 页面顶部时不铺底色，让它融进首屏；往下滚才浮出磨砂条
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 3000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const onReset = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    resetStudy();
    setConfirming(false);
    toast('已重置', { description: '本次自习与今日累计都从 0 开始' });
  };

  if (variant === 'bar') {
    return (
      <div
        className={cn(
          'sticky top-0 z-30 border-b transition-colors duration-200 md:hidden',
          stuck
            ? 'border-border/40 bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/75'
            : 'border-transparent',
          className,
        )}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="mx-auto flex w-full max-w-5xl items-center gap-1.5 px-4 py-2 md:px-8">
          <span className="shrink-0 font-mono text-[13px] leading-none tabular-nums text-foreground">
            {formatClockTime(now)}
          </span>
          <span className="min-w-0 truncate text-[11px] leading-none text-muted-foreground">
            {formatBarDate(now)}
          </span>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="hidden text-[11px] text-muted-foreground sm:inline">本次自习</span>
            <span
              className={cn(
                'flex items-center gap-1 font-mono text-[12.5px] leading-none tabular-nums',
                paused ? 'text-muted-foreground' : 'text-primary',
              )}
            >
              <Hourglass className="size-3" />
              {formatSession(sessionMs)}
            </span>

            <span className="h-4 w-px bg-border/70" aria-hidden />

            <div className="flex items-center">
              <button
                type="button"
                onClick={toggleStudyPause}
                aria-label={paused ? '继续计时' : '暂停计时'}
                aria-pressed={paused}
                className={cn(
                  'grid size-8 place-items-center rounded-md transition-colors hover:bg-foreground/10',
                  paused ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
              </button>

              <button
                type="button"
                onClick={onReset}
                aria-label={confirming ? '确认重置' : '重置时长'}
                className={cn(
                  'grid h-8 place-items-center rounded-md text-[11px] transition-colors',
                  confirming
                    ? 'w-auto bg-destructive/15 px-2 text-destructive'
                    : 'w-8 text-muted-foreground hover:bg-foreground/10 hover:text-foreground',
                )}
              >
                {confirming ? '确认' : <RotateCcw className="size-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('rounded-lg border border-border bg-card/70 p-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">BEIJING TIME</p>
        <span className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
          <span
            className={cn(
              'size-1.5 rounded-full',
              paused ? 'bg-muted-foreground' : 'animate-pulse bg-primary',
            )}
          />
          {paused ? '已暂停' : '自习中'}
        </span>
      </div>

      <p
        className={cn(
          'mt-1.5 font-mono text-[1.45rem] leading-none tabular-nums',
          paused ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {formatClockTime(now)}
      </p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{formatTodayLabel(now)}</p>

      <div className="mt-2.5 space-y-1.5 border-t border-border/60 pt-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Hourglass className="size-3 text-primary" />
            本次自习
          </span>
          <span
            className={cn(
              'font-mono text-[12px] tabular-nums',
              paused ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            {formatSession(sessionMs)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">今日累计</span>
          <span className="text-[11px] text-foreground tabular-nums">{formatDuration(todayMs)}</span>
        </div>
      </div>

      <div className="mt-2.5 flex gap-1.5">
        <button
          type="button"
          onClick={toggleStudyPause}
          className="flex flex-1 items-center justify-center gap-1 rounded-md border border-border/70 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
        >
          {paused ? <Play className="size-3" /> : <Pause className="size-3" />}
          {paused ? '继续' : '暂停'}
        </button>
        <button
          type="button"
          onClick={onReset}
          className={cn(
            'flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px] transition-colors',
            confirming
              ? 'border-destructive/60 bg-destructive/10 text-destructive'
              : 'border-border/70 text-muted-foreground hover:border-primary hover:text-foreground',
          )}
        >
          <RotateCcw className="size-3" />
          {confirming ? '确认重置' : '重置'}
        </button>
      </div>
    </div>
  );
}
