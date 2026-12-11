import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenText, Loader2, RefreshCw, Search, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import {
  SECTION_TABS,
  fetchGujiStats,
  searchGujiBooks,
  startGujiSync,
  type IGujiBook,
  type IGujiStats,
} from '@/lib/guji';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;

const SECTION_STYLE: Record<string, string> = {
  经部: 'border-accent/50 text-accent',
  史部: 'border-primary/50 text-primary',
  子部: 'border-border text-foreground/70',
  集部: 'border-border text-muted-foreground',
};

const CATEGORY_TABS = ['全部', '蒙学与声韵', '诗词选本', '文言与史传', '古典小说', '山川与工艺'];

function stamp(ms: number): string {
  if (!ms) return '尚未同步';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function GujiSection() {
  const { user } = useAuth();
  const [stats, setStats] = useState<IGujiStats | null>(null);
  const [section, setSection] = useState<string>('全部');
  const [category, setCategory] = useState<string>('全部');
  const [source, setSource] = useState<string>('全部');
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<IGujiBook[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const seq = useRef(0);

  // 输入停顿 350ms 再查，避免每敲一个字打一次接口
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(keyword.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const load = useCallback(
    async (offset: number) => {
      const ticket = ++seq.current;
      setLoading(true);
      setError('');
      try {
        const data = await searchGujiBooks({
          q: query,
          section: section === '全部' ? '' : section,
          category: category === '全部' ? '' : category,
          source: source === '全部' ? '' : source,
          offset,
          limit: PAGE_SIZE,
        });
        if (ticket !== seq.current) return;
        setTotal(data.total);
        setItems((prev) => (offset === 0 ? data.items : [...prev, ...data.items]));
      } catch (err) {
        if (ticket !== seq.current) return;
        setError(err instanceof Error ? err.message : '书库没打开，稍后再试');
      } finally {
        if (ticket === seq.current) setLoading(false);
      }
    },
    [query, section, category, source],
  );

  useEffect(() => {
    void load(0);
  }, [load]);

  useEffect(() => {
    fetchGujiStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  const onSync = async () => {
    setSyncing(true);
    try {
      await startGujiSync();
      // 同步是后台跑，隔一会儿刷新一次统计
      const timer = window.setInterval(() => {
        fetchGujiStats()
          .then((s) => {
            setStats(s);
            if (!s.sync.running) {
              window.clearInterval(timer);
              setSyncing(false);
              void load(0);
            }
          })
          .catch(() => {
            window.clearInterval(timer);
            setSyncing(false);
          });
      }, 2500);
    } catch {
      setSyncing(false);
    }
  };

  const isAdmin = user?.role === 'super_admin';

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">
          <BookOpenText className="size-3 text-primary" />
          {stats ? `${stats.total} 部可读` : '书库载入中'}
        </span>
        <span className="glass rounded-full px-3 py-1 font-mono text-[11px] text-muted-foreground">
          更新于 {stamp(stats?.lastSync ?? 0)}
        </span>
        <span className="glass rounded-full px-3 py-1 font-mono text-[11px] text-muted-foreground">
          书源 · {stats ? stats.sources.map((s) => s.label).join(' + ') : '载入中'}
        </span>
        {isAdmin && (
          <button
            type="button"
            onClick={() => void onSync()}
            disabled={syncing}
            className="flex items-center gap-1 rounded-full border border-border/70 px-3 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-60"
          >
            <RefreshCw className={cn('size-3', syncing && 'animate-spin')} />
            {syncing ? '同步中…' : '补书'}
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜书名、作者或简介"
            className="w-full rounded-lg border border-border/70 bg-card/50 py-1.5 pl-8 pr-8 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-primary/60 focus:outline-none"
          />
          {keyword && (
            <button
              type="button"
              onClick={() => setKeyword('')}
              aria-label="清空搜索"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          {loading && !items.length ? '检索中…' : `命中 ${total} 部`}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {SECTION_TABS.map((s) => {
          const active = section === s;
          const count = s === '全部' ? stats?.total : stats?.bySection[s];
          return (
            <button
              key={s}
              type="button"
              onClick={() => setSection(s)}
              className={cn(
                'rounded-full border px-3 py-1 text-[12px] transition-colors',
                active
                  ? 'border-primary/70 bg-primary/12 text-foreground'
                  : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground',
              )}
            >
              {s}
              {count ? <span className="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{count}</span> : null}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {CATEGORY_TABS.map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11.5px] transition-colors',
                active
                  ? 'bg-card/70 text-foreground ring-1 ring-primary/40'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {c}
            </button>
          );
        })}
      </div>

      {stats && stats.sources.length > 1 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10.5px] text-muted-foreground">书源</span>
          {[
            { name: '全部', label: '全部', count: stats.total },
            ...stats.sources.map((s) => ({ name: s.name, label: s.label, count: s.bookCount })),
          ].map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => setSource(s.name)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11.5px] transition-colors',
                source === s.name
                  ? 'bg-card/70 text-foreground ring-1 ring-primary/40'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
              <span className="ml-1 font-mono text-[10px] text-muted-foreground/70">{s.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="mt-6 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
          {error}
        </p>
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((book) => (
              <BookCard key={book.id} book={book} primarySource={stats?.sources[0]?.name} />
            ))}
          </div>

          {!items.length && !loading && (
            <p className="mt-8 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
              这个范围里还没有书，换个关键词试试。
            </p>
          )}

          {items.length < total && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => void load(items.length)}
                disabled={loading}
                className="flex items-center gap-1.5 rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-60"
              >
                {loading ? <Loader2 className="size-3.5 animate-spin" /> : null}
                {loading ? '加载中…' : `再看 ${Math.min(PAGE_SIZE, total - items.length)} 部`}
              </button>
            </div>
          )}
        </>
      )}

      <p className="mt-8 text-[11px] leading-relaxed text-muted-foreground/80">
        古籍正文取自{stats ? stats.sources.map((s) => `「${s.label}」`).join('、') : '公开书源'}的公版整理本，
        繁体已转简体；不同书源的同名书会自动关联，主源抓不到时可从其它书源续读。书源更新后书目会自动补齐。
      </p>
    </div>
  );
}

function BookCard({ book, primarySource }: { book: IGujiBook; primarySource?: string }) {
  const meta = [book.dynasty, book.author].filter(Boolean).join(' · ');
  const fromAlt = primarySource && book.source !== primarySource;
  return (
    <Link
      to={`/books/guji/${book.id}`}
      className="glass group flex flex-col rounded-2xl p-4 transition-colors hover:border-primary/45"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[14.5px] leading-snug text-foreground">{book.title}</p>
        <span
          className={cn(
            'shrink-0 rounded-full border px-1.5 py-0.5 text-[10px]',
            SECTION_STYLE[book.section] ?? 'border-border text-muted-foreground',
          )}
        >
          {book.section}
        </span>
      </div>

      <p className="mt-1 font-mono text-[10.5px] text-muted-foreground">
        {meta || book.tag}
        {book.chapterCount ? ` · ${book.chapterCount} 篇` : ''}
        {fromAlt ? ` · ${book.sourceLabel}` : ''}
      </p>

      <p
        className="mt-2 overflow-hidden text-[12px] leading-[1.6] text-muted-foreground"
        style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}
      >
        {book.summary || '暂无简介，点开直接读。'}
      </p>

      <div className="mt-auto flex items-center justify-between pt-3">
        <span className="font-mono text-[10px] text-muted-foreground/70">{book.category}</span>
        <span className="flex items-center gap-1 text-[11.5px] text-primary/90 group-hover:text-primary">
          去读
          <ArrowRight className="size-3" />
        </span>
      </div>
    </Link>
  );
}
