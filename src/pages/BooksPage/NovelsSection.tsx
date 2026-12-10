import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { NOVEL_KINDS, NOVELS, type NovelKind } from '@/data/novels';
import { findBook } from '@/data/books';
import { cn } from '@/lib/utils';

export default function NovelsSection() {
  const [kind, setKind] = useState<NovelKind | ''>('');
  const rows = kind ? NOVELS.filter((n) => n.kind === kind) : NOVELS;

  return (
    <div>
      <div className="glass flex items-start gap-2.5 rounded-xl border-accent/30 p-4">
        <BookOpen className="mt-0.5 size-4 shrink-0 text-accent" />
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          收录站内<strong className="font-medium text-foreground">公版叙事作品</strong>：古典名著、神魔志怪、讽刺与谴责小说、现代短篇。点开直接进入全文阅读器，按章翻页。
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setKind('')}
          className={cn(
            'rounded-full border px-3 py-1.5 text-[12.5px] transition-colors',
            !kind
              ? 'border-primary/70 bg-primary/12 text-foreground'
              : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground',
          )}
        >
          全部
          <span className="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{NOVELS.length}</span>
        </button>
        {NOVEL_KINDS.map((k) => {
          const count = NOVELS.filter((n) => n.kind === k).length;
          const active = kind === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[12.5px] transition-colors',
                active
                  ? 'border-primary/70 bg-primary/12 text-foreground'
                  : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground',
              )}
            >
              {k}
              <span className="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((novel) => {
          const book = findBook(novel.id);
          if (!book) return null;
          return (
            <article key={novel.id} className="glass flex flex-col overflow-hidden rounded-2xl">
              <div
                className="relative flex h-28 items-end p-4"
                style={{ background: `linear-gradient(135deg, ${novel.accent}33, ${novel.accent}0d)` }}
              >
                <div
                  className="absolute inset-y-0 left-0 w-1"
                  style={{ backgroundColor: novel.accent }}
                />
                <span className="font-serif text-[1.05rem] leading-snug text-foreground">{book.title}</span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border/70 px-2 py-0.5 text-[10.5px] text-foreground/80">
                    {novel.kind}
                  </span>
                  <span className="font-mono text-[10.5px] text-muted-foreground">{novel.origin}</span>
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{novel.hook}</p>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-3">
                  <span className="font-mono text-[10px] text-muted-foreground">{novel.chapters} 章可读</span>
                  <Link
                    to={`/books/${novel.id}`}
                    className="flex items-center gap-1 text-[11.5px] text-primary/90 hover:text-primary"
                  >
                    开始阅读
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
