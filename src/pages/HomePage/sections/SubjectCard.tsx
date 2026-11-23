import { ArrowRight } from 'lucide-react';
import type { ISubject, StageId } from '@/data/catalog';
import { questionsOf } from '@/data/catalog';
import { cn } from '@/lib/utils';

interface SubjectCardProps {
  stage: StageId;
  subject: ISubject;
  total: number;
  gradeRows: Array<{ id: string; name: string; total: number }>;
  doneIds: Record<string, unknown>;
  onOpen: (grade?: string) => void;
}

export default function SubjectCard({
  stage,
  subject,
  total,
  gradeRows,
  doneIds,
  onOpen,
}: SubjectCardProps) {
  const done = questionsOf(stage, subject.id).filter((q) => doneIds[q.id] !== undefined).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="glass glow-hover flex h-full flex-col rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate rounded-sm bg-secondary px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-muted-foreground">
          {subject.hint}
        </span>
        <span className="shrink-0 font-mono text-[11px] text-primary/80">
          {done}/{total}
        </span>
      </div>

      <h2 className="mt-3 text-2xl leading-tight text-foreground">{subject.name}</h2>
      <p className="mt-1.5 font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground">
        {gradeRows.length > 0
          ? `${gradeRows.length} 个年级 · ${gradeRows.reduce((a, g) => a + g.total, 0)} 道题`
          : '暂无题目'}
      </p>

      <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-border/70">
        <div
          className="h-full rounded-full bg-primary shadow-[0_0_10px_var(--primary)]"
          style={{ width: `${percent}%` }}
        />
      </div>

      {gradeRows.length > 0 ? (
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {gradeRows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => onOpen(row.id)}
              className={cn(
                'flex min-h-[46px] flex-col items-center justify-center rounded-md border border-border px-1 py-1.5 transition-colors',
                'hover:border-primary/70 hover:bg-primary/10',
              )}
            >
              <span className="w-full truncate text-center text-[11.5px] text-foreground">
                {row.name}
              </span>
              <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                {row.total} 题
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => onOpen()}
        className="mt-auto flex items-center justify-between rounded-md bg-primary px-3.5 py-2.5 text-sm text-primary-foreground shadow-[0_10px_30px_-14px_var(--primary)] transition-colors hover:bg-primary/90"
      >
        练{subject.name}全部年级
        <ArrowRight className="size-4" />
      </button>
    </div>
  );
}
