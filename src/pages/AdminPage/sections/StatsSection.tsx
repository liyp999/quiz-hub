import { useEffect, useState } from 'react';
import { getStats } from '@/lib/admin';
import { useAdminUi } from '@/lib/admin-ui';

const STAGE_LABEL: Record<string, string> = {
  pre: '学前',
  pri: '小学',
  jun: '初中',
  sen: '高中',
  col: '大学',
  car: '职场',
};

export default function StatsSection() {
  const { notify } = useAdminUi();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getStats(days)
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((error) => {
        if (alive) notify(error instanceof Error ? error.message : '加载失败', 'error');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [days, notify]);

  if (loading && !data) return <p className="text-[13px] text-muted-foreground">载入中…</p>;
  if (!data) return null;

  const daily: { day: string; answered: number; correct: number }[] = data.daily ?? [];
  const stages: { stage: string; n: number }[] = data.stages ?? [];
  const topWrong: { question_id: string; n: number }[] = data.topWrong ?? [];
  const peak = Math.max(1, ...daily.map((d) => d.answered));
  const stageTotal = Math.max(1, stages.reduce((sum, item) => sum + item.n, 0));
  const totalAnswers = daily.reduce((sum, d) => sum + d.answered, 0);
  const totalCorrect = daily.reduce((sum, d) => sum + d.correct, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h1 className="font-serif text-lg">数据</h1>
          <p className="mt-0.5 text-[11px] text-muted-foreground">按每日汇总表统计，不含未落库的离线数据。</p>
        </div>
        <div className="ml-auto flex gap-1">
          {[7, 14, 30].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setDays(value)}
              className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                days === value
                  ? 'border-primary-border bg-primary/12 text-foreground'
                  : 'border-border text-muted-foreground'
              }`}
            >
              {value} 天
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="注册用户" value={data.users.users} />
        <Metric label="7 日活跃" value={data.users.active7} />
        <Metric label={`${days} 天答题`} value={totalAnswers} />
        <Metric
          label="整体正确率"
          value={totalAnswers ? `${((totalCorrect / totalAnswers) * 100).toFixed(1)}%` : '—'}
        />
      </div>

      <section>
        <h2 className="text-[13px] font-medium">答题趋势</h2>
        {daily.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted-foreground">这段时间没有答题记录。</p>
        ) : (
          <div className="mt-3 flex items-end gap-1.5">
            {daily.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-32 w-full items-end">
                  <div
                    className="w-full rounded-sm bg-primary/70"
                    style={{ height: `${Math.max(3, (d.answered / peak) * 100)}%` }}
                    title={`${d.day}：${d.answered} 题，正确 ${d.correct}`}
                  />
                </div>
                <span className="font-mono text-[9px] text-muted-foreground tabular-nums">{d.day.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-[13px] font-medium">学段答题分布</h2>
        <div className="mt-2 space-y-1.5">
          {stages.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">暂无数据。</p>
          ) : (
            stages.map((item) => (
              <div key={item.stage} className="flex items-center gap-2 text-[11px]">
                <span className="w-8 text-muted-foreground">{STAGE_LABEL[item.stage] ?? item.stage}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary/60" style={{ width: `${(item.n / stageTotal) * 100}%` }} />
                </div>
                <span className="w-10 text-right font-mono tabular-nums">{item.n}</span>
              </div>
            ))
          )}
        </div>
      </section>

      <section>
        <h2 className="text-[13px] font-medium">错得最多的 20 道题</h2>
        {topWrong.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted-foreground">还没有错题记录。</p>
        ) : (
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {topWrong.map((item) => (
              <div key={item.question_id} className="flex items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-[11px]">
                <span className="font-mono text-foreground">{item.question_id}</span>
                <span className="ml-auto font-mono text-muted-foreground tabular-nums">{item.n} 人错</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-muted px-3.5 py-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-xl tabular-nums">{value}</div>
    </div>
  );
}
