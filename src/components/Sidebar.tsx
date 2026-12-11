import { Link, NavLink, useLocation } from 'react-router-dom';
import StudyClock from '@/components/StudyClock';
import { AudioLines, BookOpenCheck, LibraryBig, MessagesSquare, NotebookPen, Pause, Play, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePlayer } from '@/lib/player-context';
import { useAuth } from '@/lib/auth-context';

const NAV = [
  { path: '/', label: '题库', hint: '选学段 · 挑科目', icon: BookOpenCheck },
  { path: '/books', label: '课外读物', hint: '公版全文 · 点开就读', icon: LibraryBig },
  { path: '/review', label: '错题本', hint: '错过的再走一遍', icon: NotebookPen },
  { path: '/community', label: '交流区', hint: '聊方法 · 换经验', icon: MessagesSquare },
  { path: '/music', label: '电台', hint: '做题时放点声音', icon: AudioLines },
  { path: '/account', label: '我的', hint: '账号与登录方式', icon: UserRound },
];

export default function Sidebar() {
  const { pathname } = useLocation();
  const player = usePlayer();
  const auth = useAuth();

  return (
    <aside className="glass fixed left-0 top-0 bottom-[72px] z-30 hidden w-[248px] flex-col overflow-hidden rounded-none border-y-0 border-l-0 px-5 py-6 md:flex">
      <div className="flex shrink-0 items-center gap-3">
        <div className="relative grid size-10 place-items-center rounded-md bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
          <BookOpenCheck className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-serif text-[15px] leading-tight text-foreground">夜自习</p>
          <p className="truncate font-mono text-[10px] tracking-[0.14em] text-muted-foreground">
            NIGHT STUDY
          </p>
        </div>
      </div>

      <nav className="mt-7 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-0.5">
        {NAV.map(({ path, label, hint, icon: Icon }) => {
          const active = path === '/' ? pathname === '/' : pathname.startsWith(path);
          return (
            <NavLink
              key={path}
              to={path}
              className={cn(
                'group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors',
                active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:bg-card/60',
              )}
            >
              <Icon className={cn('size-4', active ? 'text-primary' : '')} />
              <span className="flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-[11px] text-muted-foreground">{hint}</span>
              </span>
              {active ? <span className="h-6 w-[3px] rounded-full bg-accent" /> : null}
            </NavLink>
          );
        })}
      </nav>

      <StudyClock className="mt-3 shrink-0" />

      <div className="mt-3 shrink-0">
        <Link
          to="/account"
          className="flex items-center gap-2.5 rounded-md px-3 py-2 transition-colors hover:bg-card/60"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-serif text-[11px] text-primary-foreground">
            {auth.user ? auth.user.nickname.slice(0, 1) : '客'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-foreground">
              {auth.user ? auth.user.nickname : '未登录'}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {auth.user?.phone || (auth.user ? '第三方登录' : '去登录')}
            </span>
          </span>
        </Link>

        <div className="mt-3 rounded-lg border border-border bg-card p-3">
          <p className="font-mono text-[10px] tracking-widest text-muted-foreground">NOW PLAYING</p>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={player.toggle}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
              aria-label={player.isPlaying ? '暂停' : '播放'}
            >
              {player.isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm text-foreground">
                {player.current ? player.current.title : '还没有开始'}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {player.current ? player.current.artist : '去电台挑一首'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
