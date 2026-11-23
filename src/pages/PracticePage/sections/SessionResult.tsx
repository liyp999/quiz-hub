import { Link } from 'react-router-dom';
import { AudioLines, RotateCcw } from 'lucide-react';
import type { IQuestion } from '@/data/types';
import { cn } from '@/lib/utils';

interface SessionResultProps {
  title: string;
  questions: IQuestion[];
  answers: Record<string, number>;
  onRestart: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function SessionResult({
  title,
  questions,
  answers,
  onRestart,
}: SessionResultProps) {
  const total = questions.length;
  const correct = questions.filter((q) => answers[q.id] === q.answer).length;
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const mistakes = questions.filter((q) => answers[q.id] !== q.answer);

  return (
    <div className="mt-8">
      <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
        {title} · 本轮结束
      </p>
      <h1 className="mt-2 text-3xl text-foreground">这一轮做完了</h1>

      <div className="mt-6 flex items-end gap-4">
        <p className="font-mono text-[3.6rem] leading-none text-foreground">
          {percent}
          <span className="text-xl">%</span>
        </p>
        <div className="pb-1.5 text-sm text-muted-foreground">
          <p>
            正确 <span className="font-mono text-foreground">{correct}</span> / {total} 题
          </p>
          <p className="mt-0.5">
            错题已自动收进错题本：<span className="font-mono text-foreground">{mistakes.length}</span> 道
          </p>
        </div>
      </div>

      <div className="mt-5 h-2 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>

      {mistakes.length > 0 ? (
        <section className="mt-9">
          <h2 className="text-lg text-foreground">
            这轮错了 <span className="marker-soft">{mistakes.length} 道</span>
          </h2>
          <ul className="mt-3 flex flex-col gap-3">
            {mistakes.map((q) => (
              <li key={q.id} className="rounded-lg border border-border bg-card p-4">
                <p className="text-sm leading-relaxed text-foreground">{q.stem}</p>
                <p className="mt-2 flex flex-wrap gap-x-4 font-mono text-[11px]">
                  <span className="text-destructive">
                    你的选择{' '}
                    {answers[q.id] !== undefined ? LETTERS[answers[q.id]] : '未作答'}
                  </span>
                  <span className="text-primary">正确答案 {LETTERS[q.answer]}</span>
                </p>
                <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
                  {q.explanation}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-8 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3.5 text-sm text-foreground">
          全对。这一组可以划掉了，换一个专题继续。
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onRestart}
          className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <RotateCcw className="size-4" />
          再来一轮
        </button>
        <Link
          to="/review"
          className={cn(
            'rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground transition-colors hover:border-primary',
          )}
        >
          打开错题本
        </Link>
        <Link
          to="/"
          className="rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground transition-colors hover:border-primary"
        >
          回到题库
        </Link>
        <Link
          to="/music"
          className="flex items-center gap-1.5 rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground transition-colors hover:border-primary"
        >
          <AudioLines className="size-4" />
          放首曲子
        </Link>
      </div>
    </div>
  );
}
