import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, RotateCcw, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { QUESTION_MAP, STAGES } from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import { clearWrong, removeWrong, wrongList } from '@/lib/progress';
import { useCatalogReady } from '@/lib/use-catalog';
import { cn } from '@/lib/utils';
import WrongItem from './sections/WrongItem';

const FILTERS: Array<{ id: 'all' | StageId; label: string }> = [
  { id: 'all', label: '全部' },
  ...STAGES.map((stage) => ({ id: stage.id, label: stage.name })),
];

export default function ReviewPage() {
  const catalogReady = useCatalogReady();
  const [entries, setEntries] = useState(wrongList);
  const [filter, setFilter] = useState<'all' | StageId>('all');

  const list = entries
    .map((entry) => ({ entry, question: QUESTION_MAP[entry.id] }))
    .filter((item) => Boolean(item.question))
    .filter((item) => filter === 'all' || item.question.stage === filter);

  const remove = (id: string) => {
    removeWrong(id);
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
    toast.success('已移出错题本');
  };

  const clearAll = () => {
    clearWrong();
    setEntries([]);
    toast.success('错题本已清空');
  };

  if (!catalogReady) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-5">
        <div className="flex flex-col items-center gap-3">
          <span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="font-mono text-[11px] tracking-widest text-muted-foreground">
            题库加载中
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 md:px-8 md:pt-12">
      <Link
        to="/"
        className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        题库
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
            WRONG BOOK
          </p>
          <h1 className="mt-1.5 text-2xl text-foreground md:text-[1.9rem]">
            错过的题，<span className="marker">再走一遍</span>
          </h1>
        </div>
        {entries.length > 0 ? (
          <div className="flex items-center gap-2">
            <Link
              to="/practice?source=wrong"
              className="flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <RotateCcw className="size-3.5" />
              重做 {entries.length} 道
            </Link>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  清空
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>清空错题本？</AlertDialogTitle>
                  <AlertDialogDescription>
                    这会删掉全部 {entries.length} 道错题的记录，答题统计不受影响，但错题本会变成空的。此操作不能撤销。
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>先留着</AlertDialogCancel>
                  <AlertDialogAction onClick={clearAll}>确认清空</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap gap-1.5">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              filter === item.id
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-muted-foreground hover:border-primary hover:text-foreground',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="font-serif text-xl text-foreground">
            {entries.length === 0 ? '错题本还是空的' : '这个学段暂时没有错题'}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {entries.length === 0
              ? '答错的题会自动记在这里，连同当时的选项和解析。'
              : '切换「全部」看看其他学段的错题。'}
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
          >
            去题库刷题
          </Link>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {list.map(({ entry, question }) => (
            <li key={entry.id}>
              <WrongItem
                question={question}
                selected={entry.selected}
                onRemove={() => remove(entry.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
