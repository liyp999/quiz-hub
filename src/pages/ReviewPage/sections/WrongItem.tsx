import { Trash2, X } from 'lucide-react';
import { questionMeta } from '@/data/catalog';
import type { IQuestion } from '@/data/types';
import { cn } from '@/lib/utils';

interface WrongItemProps {
  question: IQuestion;
  selected: number;
  onRemove: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function WrongItem({ question, selected, onRemove }: WrongItemProps) {
  const meta = questionMeta(question);

  return (
    <article className="rounded-xl border border-border bg-card px-4 py-4 md:px-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
          {meta.tag} · {meta.topicLabel} · {question.level}
        </p>
        <button
          type="button"
          onClick={onRemove}
          className="text-muted-foreground transition-colors hover:text-destructive"
          aria-label="从错题本移除"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-foreground">{question.stem}</p>

      <div className="mt-3 flex flex-col gap-1.5">
        {question.options.map((option, i) => {
          const isAnswer = i === question.answer;
          const isWrongPick = i === selected && i !== question.answer;
          return (
            <div
              key={option}
              className={cn(
                'flex items-start gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] leading-relaxed',
                isAnswer ? 'bg-accent/70 text-accent-foreground' : 'text-muted-foreground',
                isWrongPick && !isAnswer ? 'bg-destructive/10 text-foreground' : '',
              )}
            >
              <span className="font-mono">{LETTERS[i]}</span>
              <span className="flex-1">{option}</span>
              {isAnswer ? <span className="text-[10px] font-medium">正确</span> : null}
              {isWrongPick ? <X className="size-3.5 text-destructive" /> : null}
            </div>
          );
        })}
      </div>

      <div className="mt-3 border-t border-border pt-3">
        <p className="text-[10px] tracking-[0.14em] text-muted-foreground">解析</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
          {question.explanation}
        </p>
      </div>
    </article>
  );
}
