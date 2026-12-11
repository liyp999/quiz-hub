// 学习统计：近 7 天正确率趋势、科目掌握度、薄弱知识点。
// 趋势数据来自每日统计镜像；科目/知识点需要题目正文，等题库 chunk 就绪后计算。

import { useMemo } from 'react';
import { BarChart3, Target, TrendingUp } from 'lucide-react';
import { dailySeries, overallStats, readAnswers } from '@/lib/progress';
import { QUESTION_MAP, subjectMeta, topicLabel } from '@/data/catalog';
import { useCatalogReady } from '@/lib/use-catalog';

interface IGroup {
  key: string;
  label: string;
  total: number;
  correct: number;
}

function rateOf(group: IGroup): number {
  return group.total > 0 ? Math.round((group.correct / group.total) * 100) : 0;
}

export default function StudyStats() {
  const ready = useCatalogReady();
  const series = dailySeries(7);
  const overall = overallStats();
  const weekAnswered = series.reduce((sum, p) => sum + p.answered, 0);
  const weekCorrect = series.reduce((sum, p) => sum + p.correct, 0);
  const weekRate = weekAnswered > 0 ? Math.round((weekCorrect / weekAnswered) * 100) : null;
  const maxAnswered = Math.max(1, ...series.map((p) => p.answered));

  const { subjects, weakTopics } = useMemo(() => {
    if (!ready) return { subjects: [] as IGroup[], weakTopics: [] as IGroup[] };
    const answers = readAnswers();
    const bySubject = new Map<string, IGroup>();
    const byTopic = new Map<string, IGroup>();

    for (const [id, attempt] of Object.entries(answers)) {
      const question = QUESTION_MAP[id];
      if (!question) continue;

      const subjectLabel = subjectMeta(question.stage, question.subject)?.name ?? question.subject;
      const subject = bySubject.get(question.subject) ?? {
        key: question.subject,
        label: subjectLabel,
        total: 0,
        correct: 0,
      };
      subject.total += 1;
      if (attempt.correct) subject.correct += 1;
      bySubject.set(question.subject, subject);

      if (question.topic) {
        const topic = byTopic.get(question.topic) ?? {
          key: question.topic,
          label: topicLabel(question.topic),
          total: 0,
          correct: 0,
        };
        topic.total += 1;
        if (attempt.correct) topic.correct += 1;
        byTopic.set(question.topic, topic);
      }
    }

    return {
      subjects: Array.from(bySubject.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 6),
      weakTopics: Array.from(byTopic.values())
        .filter((group) => group.total >= 2 && rateOf(group) < 60)
        .sort((a, b) => rateOf(a) - rateOf(b) || b.total - a.total)
        .slice(0, 3),
    };
  }, [ready]);

  return (
    <section className="mt-8 rounded-xl border border-border bg-card p-5 md:p-6">
      <div className="flex items-center gap-2">
        <BarChart3 className="size-4 text-primary" />
        <h2 className="font-serif text-lg text-foreground">学习统计</h2>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
        数据跟着账号走，换设备登录后依然在。
      </p>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          { label: '累计作答', value: `${overall.answered}`, suffix: '题' },
          { label: '近 7 天', value: `${weekAnswered}`, suffix: '题' },
          {
            label: '近 7 天正确率',
            value: weekRate === null ? '—' : `${weekRate}`,
            suffix: weekRate === null ? '' : '%',
          },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-border/70 bg-background/40 px-3 py-2.5">
            <p className="text-[10px] text-muted-foreground">{item.label}</p>
            <p className="mt-1 font-mono text-xl text-foreground">
              {item.value}
              <span className="ml-0.5 text-xs text-muted-foreground">{item.suffix}</span>
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <div className="flex items-center gap-1.5">
          <TrendingUp className="size-3.5 text-primary" />
          <p className="text-xs font-medium text-foreground">近 7 天答题量与正确率</p>
        </div>
        <div className="mt-3 flex h-[104px] items-end gap-2">
          {series.map((point) => {
            const height = Math.max(3, Math.round((point.answered / maxAnswered) * 64));
            const dayRate = point.answered > 0 ? Math.round((point.correct / point.answered) * 100) : null;
            return (
              <div key={point.day} className="flex flex-1 flex-col items-center gap-1">
                <span className="font-mono text-[10px] text-muted-foreground">
                  {dayRate === null ? '—' : `${dayRate}%`}
                </span>
                <div
                  className={point.answered > 0 ? 'w-full rounded-t-sm bg-primary/75' : 'w-full rounded-t-sm bg-border'}
                  style={{ height: `${height}px` }}
                  title={`${point.day} · ${point.answered} 题`}
                />
                <span className="font-mono text-[10px] text-muted-foreground">{point.day.slice(5)}</span>
              </div>
            );
          })}
        </div>
        {weekAnswered === 0 ? (
          <p className="mt-2 text-center text-[11px] text-muted-foreground">这一周还没有答题记录，去题库练几道吧</p>
        ) : null}
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <div className="flex items-center gap-1.5">
          <Target className="size-3.5 text-primary" />
          <p className="text-xs font-medium text-foreground">科目掌握度</p>
        </div>
        {!ready ? (
          <p className="mt-3 text-[11px] text-muted-foreground">题库加载中，稍等一下…</p>
        ) : subjects.length === 0 ? (
          <p className="mt-3 text-[11px] text-muted-foreground">还没有答题记录，做题后这里会显示各科正确率</p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {subjects.map((group) => {
              const rate = rateOf(group);
              return (
                <div key={group.key} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 truncate text-xs text-foreground">{group.label}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${rate}%` }} />
                  </div>
                  <span className="w-[76px] shrink-0 text-right font-mono text-[10px] text-muted-foreground">
                    {rate}% · {group.total}题
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {ready && weakTopics.length > 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-border p-3">
            <p className="text-[11px] text-muted-foreground">最该回头补的知识点</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {weakTopics.map((group) => (
                <span
                  key={group.key}
                  className="rounded-md bg-secondary px-2 py-1 text-[11px] text-foreground"
                >
                  {group.label} · 正确率 {rateOf(group)}%
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
