import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, ListTree, ShieldAlert } from 'lucide-react';
import { STAGES } from '@/data/catalog';
import { findBook, accessOf, type IBook } from '@/data/books';
import {
  OFFICIAL_READERS,
  TEXT_LOADERS,
  chapterTitlesOf,
  loadChapter,
  type IBookText,
} from '@/data/book-texts';
import { cn } from '@/lib/utils';

export default function BookPage() {
  const { bookId } = useParams();
  const book = findBook(bookId);

  if (!book) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 text-center md:px-10">
        <p className="text-lg text-foreground">这本书不在书架里</p>
        <Link to="/books" className="mt-4 inline-flex items-center gap-1 text-sm text-primary">
          回书架 <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  return <BookDetail key={book.id} book={book} />;
}

function BookDetail({ book }: { book: IBook }) {
  const loader = TEXT_LOADERS[book.id];
  const fileTitles = chapterTitlesOf(book.id);
  const [text, setText] = useState<IBookText | null>(null);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState(false);
  const [pages, setPages] = useState<Record<string, string[]>>({});
  const [tocOpen, setTocOpen] = useState(false);
  const pageKey = `${book.id}#${index}`;

  useEffect(() => {
    if (!loader) return;
    let alive = true;
    loader()
      .then((mod) => {
        if (alive) setText(mod.default);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [loader]);

  useEffect(() => {
    if (loader || !fileTitles) return;
    let alive = true;
    loadChapter(book.id, index)
      .then((paras) => {
        if (alive) setPages((prev) => ({ ...prev, [pageKey]: paras }));
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [book.id, index, loader, fileTitles, pageKey]);

  const access = accessOf(book);
  const titles = text ? text.chapters.map((c) => c.title) : (fileTitles ?? []);
  const inlineChapter = text?.chapters[index];
  const paragraphs = inlineChapter?.paragraphs ?? pages[pageKey];
  const hasText = access === 'full' && titles.length > 0;
  const practice =
    book.kind === '教材'
      ? `/practice?stage=${book.stage}&subject=${book.subject}${
          book.grades.length === 1 ? `&grade=${book.grades[0]}` : ''
        }`
      : null;

  return (
    <div className="mx-auto max-w-5xl px-5 pb-8 md:px-10">
      <div className="flex items-center justify-between gap-3 pt-8">
        <Link
          to="/books"
          className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          回书架
        </Link>
        <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
          {book.category ?? STAGES.find((s) => s.id === book.stage)?.name}
        </span>
      </div>

      <header className="mt-5 border-b border-border/60 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-primary/50 px-2 py-0.5 text-[10.5px] text-primary">
            {book.kind}
          </span>
          <span className="font-mono text-[10.5px] text-muted-foreground">{book.publisher}</span>
          {access === 'full' && (
            <span className="rounded-full border border-accent/50 px-2 py-0.5 text-[10.5px] text-accent">
              全文可读
            </span>
          )}
        </div>
        <h1 className="mt-3 text-[1.7rem] leading-tight text-foreground md:text-[2.1rem]">{book.title}</h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{book.summary}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11.5px] text-muted-foreground">
          <span>{book.category}</span>
          <span className="text-border">·</span>
          <span>{titles.length} 篇</span>
        </div>
      </header>

      {hasText && (
        <div
          className={cn(
            'mt-6 grid items-start gap-6',
            tocOpen ? 'md:grid-cols-[230px_minmax(0,1fr)]' : 'grid-cols-1',
          )}
        >
          <aside className={cn('md:sticky md:top-6 md:self-start', tocOpen ? 'block' : 'hidden')}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
                目录 · {titles.length} 篇
              </p>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="rounded-md border border-border/60 px-2 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground"
              >
                收起
              </button>
            </div>
            <select
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
              className="mt-2 w-full rounded-md border border-border/70 bg-card/60 px-2 py-1.5 text-[12.5px] text-foreground md:hidden"
            >
              {titles.map((t, i) => (
                <option key={`${t}-${i}`} value={i}>
                  {i + 1}. {t}
                </option>
              ))}
            </select>
            <div className="mt-2 hidden flex-col gap-0.5 md:flex">
              {titles.map((t, i) => (
                <button
                  key={`${t}-${i}`}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={cn(
                    'rounded-md px-2 py-1.5 text-left text-[12px] leading-snug transition-colors',
                    i === index
                      ? 'bg-primary/12 text-foreground'
                      : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                  )}
                >
                  <span className="mr-1.5 font-mono text-[10px] text-muted-foreground/70">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {t}
                </button>
              ))}
            </div>
          </aside>

          <article className="glass w-full self-start rounded-2xl p-6 md:p-8">
            {!tocOpen && (
              <button
                type="button"
                onClick={() => setTocOpen(true)}
                className="mb-4 flex items-center gap-1 rounded-md border border-border/60 px-2 py-1 text-[11.5px] text-muted-foreground hover:text-foreground"
              >
                <ListTree className="size-3.5 text-primary" />
                展开目录 · {titles.length} 篇
              </button>
            )}
            <h2 className="font-serif text-[1.35rem] leading-snug text-foreground">{titles[index]}</h2>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              {inlineChapter?.author ? `${inlineChapter.author} · ` : ''}
              {book.title} 第 {index + 1} 篇
            </p>
            {paragraphs ? (
              <div className="mt-5 space-y-3 font-serif text-[15.5px] leading-[1.95] text-foreground/90">
                {paragraphs.map((p, i) => (
                  <p key={i} className="indent-8">
                    {p}
                  </p>
                ))}
              </div>
            ) : error ? (
              <p className="mt-6 text-sm text-muted-foreground">这一章没取到正文，刷新页面再试。</p>
            ) : (
              <p className="mt-6 text-sm text-muted-foreground">正文加载中…</p>
            )}
            <div className="mt-8 flex items-center justify-between border-t border-border/50 pt-4">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => setIndex((v) => Math.max(0, v - 1))}
                className="flex items-center gap-1 text-[12px] text-muted-foreground disabled:opacity-30"
              >
                <ArrowLeft className="size-3.5" /> 上一篇
              </button>
              <span className="font-mono text-[10.5px] text-muted-foreground">
                {index + 1} / {titles.length}
              </span>
              <button
                type="button"
                disabled={index >= titles.length - 1}
                onClick={() => setIndex((v) => Math.min(titles.length - 1, v + 1))}
                className="flex items-center gap-1 text-[12px] text-primary disabled:opacity-30"
              >
                下一篇 <ArrowRight className="size-3.5" />
              </button>
            </div>
          </article>
        </div>
      )}

      {access === 'official' && (
        <section className="mt-6">
          <p className="flex items-center gap-2 text-[13px] text-foreground">
            <ShieldAlert className="size-4 text-accent" />
            教材正文由出版方授权，在官方平台免费在线阅读
          </p>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">
            按「学段 + 学科 + 年级」在官方平台检索对应册次即可翻页阅读；本页同时保留这本书的知识点目录与练习入口。
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {OFFICIAL_READERS.map((r) => (
              <a
                key={r.url}
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="glass flex flex-col rounded-xl p-4 transition-colors hover:border-primary/50"
              >
                <span className="flex items-center gap-1.5 text-[13px] text-foreground">
                  <BookOpen className="size-3.5 text-primary" />
                  {r.name}
                  <ExternalLink className="ml-auto size-3 text-muted-foreground" />
                </span>
                <span className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">{r.desc}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {access !== 'full' && (
        <section className="mt-6">
          <div className="glass rounded-xl p-5">
            <p className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">知识点目录</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {book.chapters.map((ch) => (
                <span key={ch} className="rounded-md bg-card/60 px-2 py-1 text-[11.5px] text-foreground/80">
                  {ch}
                </span>
              ))}
            </div>
            {practice && (
              <Link
                to={practice}
                className="mt-4 inline-flex items-center gap-1 text-[12px] text-primary hover:underline"
              >
                按这本书的范围练题 <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
