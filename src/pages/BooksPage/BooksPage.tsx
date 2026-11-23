import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, Layers, LibraryBig } from 'lucide-react';
import { STAGES, gradeName, subjectMeta } from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import { BOOKS, CATEGORIES, TEXTBOOKS, KIND_ORDER } from '@/data/books';
import { cn } from '@/lib/utils';

const KIND_STYLE: Record<string, string> = {
  名著: 'border-accent/60 text-accent',
  读物: 'border-primary/50 text-primary',
};

export default function BooksPage() {
  const [category, setCategory] = useState('');
  const rows = category ? BOOKS.filter((b) => b.category === category) : BOOKS;
  const sorted = [...rows].sort((a, b) => {
    const ca = CATEGORIES.indexOf(a.category ?? CATEGORIES[0]);
    const cb = CATEGORIES.indexOf(b.category ?? CATEGORIES[0]);
    return ca - cb || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
  });

  return (
    <div className="mx-auto max-w-5xl px-5 pb-10 md:px-10">
      <section className="relative -mx-5 overflow-hidden px-5 pb-8 pt-9 md:-mx-10 md:px-10 md:pt-12">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_srgb,var(--primary)_10%,transparent),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px hairline-glow" />

        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-foreground/80">
          <span className="size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
          SHELF · 课外读物
        </p>
        <h1 className="mt-4 text-[1.85rem] leading-[1.2] text-foreground md:text-[2.6rem]">
          想读哪本就点开，
          <br />
          直接<span className="text-aurora">翻页就读</span>
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
          不分学段、不分科目，只按体裁归类：蒙学、诗词、现代文学、古典小说、文言史传、山川工艺。每一本都是公版全文，点开就是阅读器。
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            <LibraryBig className="size-3 text-primary" />
            {BOOKS.length} 本可读
          </span>
          <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            <Layers className="size-3 text-primary" />
            {CATEGORIES.length} 类体裁
          </span>
          <span className="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
            另 {TEXTBOOKS.length} 本官方课本
          </span>
        </div>
      </section>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategory('')}
          className={cn(
            'rounded-full border px-3 py-1.5 text-[12.5px] transition-colors',
            !category
              ? 'border-primary/70 bg-primary/12 text-foreground'
              : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground',
          )}
        >
          全部
          <span className="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{BOOKS.length}</span>
        </button>
        {CATEGORIES.map((c) => {
          const count = BOOKS.filter((b) => b.category === c).length;
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[12.5px] transition-colors',
                active
                  ? 'border-primary/70 bg-primary/12 text-foreground'
                  : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground',
              )}
            >
              {c}
              <span className="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((book) => (
          <article key={book.id} className="glass flex flex-col rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md bg-primary/12 text-primary">
                  <BookMarked className="size-4" />
                </div>
                <div>
                  <p className="text-[15px] leading-snug text-foreground">{book.title}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{book.publisher}</p>
                </div>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full border px-2 py-0.5 text-[10.5px]',
                  KIND_STYLE[book.kind] ?? 'border-border text-muted-foreground',
                )}
              >
                {book.kind}
              </span>
            </div>

            <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{book.summary}</p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {book.chapters.slice(0, 4).map((ch) => (
                <span key={ch} className="rounded-md bg-card/60 px-2 py-1 text-[11.5px] text-foreground/80">
                  {ch}
                </span>
              ))}
            </div>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-3">
              <span className="font-mono text-[10px] text-muted-foreground">{book.category}</span>
              <Link
                to={`/books/${book.id}`}
                className="flex items-center gap-1 text-[11.5px] text-primary/90 hover:text-primary"
              >
                打开阅读
                <ArrowRight className="size-3" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {!sorted.length && (
        <p className="mt-8 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
          这一类还没有收录书目。
        </p>
      )}

      <section className="mt-10">
        <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">官方课本</p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          教材正文受版权保护，不在站内收录。按学段与科目到官方平台免费在线阅读。
        </p>
        <div className="mt-4 space-y-4">
          {STAGES.map((stage) => {
            const items = TEXTBOOKS.filter((b) => b.stage === stage.id);
            if (!items.length) return null;
            return (
              <div key={stage.id} className="glass rounded-xl p-4">
                <p className="text-[13px] text-foreground">{stage.name}</p>
                <div className="mt-2 divide-y divide-border/40">
                  {items.map((book) => {
                    const subject = subjectMeta(stage.id as StageId, book.subject);
                    return (
                      <div key={book.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                        <span className="font-mono text-[10.5px] text-muted-foreground">{subject?.name}</span>
                        <span className="text-[12.5px] text-foreground">{book.title}</span>
                        <span className="font-mono text-[10.5px] text-muted-foreground">
                          {book.grades.map((g) => gradeName(stage.id as StageId, book.subject, g)).join(' / ')}
                        </span>
                        <a
                          href="https://basic.smartedu.cn/tchMaterial"
                          target="_blank"
                          rel="noreferrer"
                          className="ml-auto flex items-center gap-1 text-[11.5px] text-primary hover:underline"
                        >
                          去平台读 <ArrowRight className="size-3" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
