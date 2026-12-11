import { Check, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { IQuestion } from '@/data/types';

interface QuestionCardProps {
  question: IQuestion;
  order: number;
  total: number;
  selected: number | null;
  revealed: boolean;
  isLast: boolean;
  onPick: (option: number) => void;
  onConfirm: () => void;
  onNext: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function QuestionCard({
  question,
  order,
  total,
  selected,
  revealed,
  isLast,
  onPick,
  onConfirm,
  onNext,
}: QuestionCardProps) {
  const isRight = revealed && selected === question.answer;
  const canConfirm = selected !== null && !revealed;

  return (
    <div className="mt-6 rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <p className="font-mono text-[11px] tracking-[0.12em] text-muted-foreground">
          单项选择 · {question.level}
        </p>
        <p className="font-mono text-[11px] text-muted-foreground">
          {`${order}`.padStart(2, '0')} / {`${total}`.padStart(2, '0')}
        </p>
      </div>

      <div className="px-5 py-6 md:px-7">
        <h2 className="text-base leading-[1.75] text-foreground md:text-lg">{question.stem}</h2>
        {question.image ? (
          <img
            src={question.image}
            alt="题目配图"
            loading="lazy"
            decoding="async"
            className="mt-3 max-h-64 max-w-full rounded-lg border border-border object-contain"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : null}

        <div className="mt-5 flex flex-col gap-2.5">
          {question.options.map((option, i) => {
            const isChosen = selected === i;
            const isAnswer = revealed && i === question.answer;
            const isWrongChosen = revealed && isChosen && i !== question.answer;

            return (
              <button
                key={option}
                type="button"
                disabled={revealed}
                aria-pressed={isChosen}
                onClick={() => onPick(i)}
                className={cn(
                  'flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition-colors',
                  isAnswer
                    ? 'border-transparent bg-accent/80 text-accent-foreground'
                    : isWrongChosen
                      ? 'border-destructive/40 bg-destructive/10 text-foreground'
                      : isChosen
                        ? 'border-primary bg-primary/5 text-foreground'
                        : 'border-border bg-card text-foreground hover:border-primary/60 hover:bg-secondary/40',
                  revealed ? 'cursor-default' : '',
                )}
              >
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-sm font-mono text-xs',
                    isAnswer
                      ? 'bg-accent-foreground text-accent'
                      : isWrongChosen
                        ? 'bg-destructive text-destructive-foreground'
                        : isChosen
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {LETTERS[i]}
                </span>
                <span className="pt-0.5 leading-relaxed">{option}</span>
                {isAnswer ? <Check className="ml-auto size-4 shrink-0" /> : null}
                {isWrongChosen ? <X className="ml-auto size-4 shrink-0 text-destructive" /> : null}
              </button>
            );
          })}
        </div>

        {revealed ? (
          <div
            className={cn(
              'mt-5 rounded-lg border px-4 py-3.5',
              isRight ? 'border-primary/30 bg-primary/5' : 'border-destructive/30 bg-destructive/5',
            )}
          >
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              {isRight ? (
                <Check className="size-4 text-primary" />
              ) : (
                <X className="size-4 text-destructive" />
              )}
              {isRight
                ? '答对了'
                : `答错了，正确选项是 ${LETTERS[question.answer]}`}
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {question.explanation}
            </p>
          </div>
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          <p className="text-[11px] text-muted-foreground">
            {revealed
              ? '看完解析再下一题 · Enter 继续'
              : '数字键或 A-D 选项 · Enter 确认'}
          </p>
          {revealed ? (
            <button
              type="button"
              onClick={onNext}
              className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {isLast ? '看本轮成绩' : '下一题'}
              <ChevronRight className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canConfirm}
              onClick={onConfirm}
              className={cn(
                'rounded-md px-4 py-2.5 text-sm transition-colors',
                canConfirm
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                  : 'cursor-not-allowed bg-secondary text-muted-foreground',
              )}
            >
              确认答案
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
