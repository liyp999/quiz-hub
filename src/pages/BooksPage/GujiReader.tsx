import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  ListTree,
  Loader2,
  ScrollText,
} from 'lucide-react';
import { fetchGujiBook, fetchGujiChapter, type IGujiDetail } from '@/lib/guji';
import { cn } from '@/lib/utils';

/** 记住每本书读到第几篇，下次点进来接着读。 */
function posKey(id: string) {
  return `quiz-hub:guji-pos:${id}`;
}
function readPos(id: string): number {
  try {
    const raw = localStorage.getItem(posKey(id));
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}
function savePos(id: string, idx: number) {
  try {
    localStorage.setItem(posKey(id), String(idx));
  } catch {
    /* 隐私模式忽略 */
  }
}

export default function GujiReader() {
  const { bookId = '' } = useParams();
  const [detail, setDetail] = useState<IGujiDetail | null>(null);
  const [index, setIndex] = useState(0);
  const [paragraphs, setParagraphs] = useState<string[] | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [error, setError] = useState('');
  const [tocOpen, setTocOpen] = useState(false);
  const articleRef = useRef<HTMLElement | null>(null);

  // 打开书目：先取目录，再定位到上次读到的那一篇
  useEffect(() => {
    let alive = true;
    setDetail(null);
    setError('');
    fetchGujiBook(bookId)
      .then((data) => {
        if (!alive) return;
        setDetail(data);
        const saved = readPos(bookId);
        setIndex(saved < data.chapters.length ? saved : 0);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : '这本书暂时打不开');
      });
    return () => {
      alive = false;
    };
  }, [bookId]);

  // 取正文：命中服务端缓存时很快，首次要现抓
  useEffect(() => {
    if (!detail) return;
    let alive = true;
    setLoadingText(true);
    setParagraphs(null);
    fetchGujiChapter(bookId, index)
      .then((data) => {
        if (!alive) return;
        setParagraphs(data.paragraphs);
        savePos(bookId, index);
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : '这一篇没取到正文');
      })
      .finally(() => {
        if (alive) setLoadingText(false);
      });
    return () => {
      alive = false;
    };
  }, [bookId, detail, index]);

  const go = useCallback(
    (next: number) => {
      if (!detail) return;
      const target = Math.max(0, Math.min(detail.chapters.length - 1, next));
      setIndex(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [detail],
  );

  if (error && !detail) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 text-center md:px-10">
        <p className="text-[15px] text-foreground">{error}</p>
        <Link to="/books" className="mt-4 inline-flex items-center gap-1 text-sm text-primary">
          回书架 <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 px-5 py-24 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        正在打开…
      </div>
    );
  }

  const chapterTitle = detail.chapters[index]?.title ?? '';

  return (
    <div className="mx-auto max-w-5xl px-5 pb-12 md:px-10">
      <div className="flex items-center justify-between gap-3 pr-12 pt-8">
        <Link
          to="/books"
          className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          回书架
        </Link>
        <a
          href={detail.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 font-mono text-[10px] tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground"
        >
          书源原文
          <ExternalLink className="size-3" />
        </a>
      </div>

      <header className="mt-5 border-b border-border/60 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-primary/50 px-2 py-0.5 text-[10.5px] text-primary">
            {detail.section}
          </span>
          <span className="font-mono text-[10.5px] text-muted-foreground">{detail.tag}</span>
          {detail.marks && (
            <span className="rounded-full border border-accent/50 px-2 py-0.5 text-[10.5px] text-accent">
              {detail.marks}
            </span>
          )}
          <span className="font-mono text-[10.5px] text-muted-foreground">
            {detail.chapters.length} 篇
          </span>
        </div>
        <h1 className="mt-3 font-serif text-[1.7rem] leading-tight text-foreground md:text-[2.1rem]">
          {detail.title}
        </h1>
        {(detail.author || detail.dynasty) && (
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">
            {[detail.dynasty, detail.author].filter(Boolean).join(' · ')}
          </p>
        )}
        {detail.summary && (
          <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-muted-foreground">
            {detail.summary}
          </p>
        )}
      </header>

      <div
        className={cn(
          'mt-6 grid items-start gap-6',
          tocOpen ? 'md:grid-cols-[220px_minmax(0,1fr)]' : 'grid-cols-1',
        )}
      >
        <aside className={cn('md:sticky md:top-6 md:self-start', tocOpen ? 'block' : 'hidden')}>
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
              目录 · {detail.chapters.length} 篇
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
            onChange={(e) => go(Number(e.target.value))}
            className="mt-2 w-full rounded-md border border-border/70 bg-card/60 px-2 py-1.5 text-[12.5px] text-foreground md:hidden"
          >
            {detail.chapters.map((c) => (
              <option key={c.idx} value={c.idx}>
                {c.idx + 1}. {c.title}
              </option>
            ))}
          </select>
          <div className="mt-2 hidden max-h-[70vh] flex-col gap-0.5 overflow-y-auto pr-1 md:flex">
            {detail.chapters.map((c) => (
              <button
                key={c.idx}
                type="button"
                onClick={() => go(c.idx)}
                className={cn(
                  'rounded-md px-2 py-1.5 text-left text-[12px] leading-snug transition-colors',
                  c.idx === index
                    ? 'bg-primary/12 text-foreground'
                    : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                )}
              >
                <span className="mr-1.5 font-mono text-[10px] text-muted-foreground/70">
                  {String(c.idx + 1).padStart(2, '0')}
                </span>
                {c.title}
              </button>
            ))}
          </div>
        </aside>

        <article ref={articleRef} className="glass w-full self-start rounded-2xl p-6 md:p-8">
          {!tocOpen && (
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              className="mb-4 flex items-center gap-1 rounded-md border border-border/60 px-2 py-1 text-[11.5px] text-muted-foreground hover:text-foreground"
            >
              <ListTree className="size-3.5 text-primary" />
              展开目录 · {detail.chapters.length} 篇
            </button>
          )}

          <h2 className="font-serif text-[1.3rem] leading-snug text-foreground">{chapterTitle}</h2>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            {detail.title} 第 {index + 1} 篇
          </p>

          {paragraphs ? (
            <div className="mt-5 space-y-3 font-serif text-[15.5px] leading-[1.95] text-foreground/90">
              {paragraphs.map((p, i) => (
                <p key={i} className="indent-8">
                  {p}
                </p>
              ))}
            </div>
          ) : loadingText ? (
            <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              正在取这一篇的正文…
            </p>
          ) : (
            <p className="mt-6 text-sm text-muted-foreground">{error || '这一篇没取到正文，刷新再试。'}</p>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-border/50 pt-4">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => go(index - 1)}
              className="flex items-center gap-1 text-[12px] text-muted-foreground disabled:opacity-30"
            >
              <ArrowLeft className="size-3.5" /> 上一篇
            </button>
            <span className="font-mono text-[10.5px] text-muted-foreground">
              {index + 1} / {detail.chapters.length}
            </span>
            <button
              type="button"
              disabled={index >= detail.chapters.length - 1}
              onClick={() => go(index + 1)}
              className="flex items-center gap-1 text-[12px] text-primary disabled:opacity-30"
            >
              下一篇 <ArrowRight className="size-3.5" />
            </button>
          </div>
        </article>
      </div>

      <p className="mt-6 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground/80">
        <ScrollText className="mt-0.5 size-3 shrink-0" />
        正文为公版古籍，由公开书源「{detail.sourceLabel || '汉典古籍'}」整理，本站仅作阅读与检索；繁简差异以书源为准。
      </p>
    </div>
  );
}
