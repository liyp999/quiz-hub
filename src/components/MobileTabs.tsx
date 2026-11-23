import { NavLink, useLocation } from 'react-router-dom';
import { AudioLines, BookOpenCheck, LibraryBig, MessagesSquare, NotebookPen, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { path: '/', label: '题库', icon: BookOpenCheck },
  { path: '/books', label: '读物', icon: LibraryBig },
  { path: '/review', label: '错题本', icon: NotebookPen },
  { path: '/community', label: '交流', icon: MessagesSquare },
  { path: '/music', label: '电台', icon: AudioLines },
  { path: '/account', label: '我的', icon: UserRound },
];

export default function MobileTabs() {
  const { pathname } = useLocation();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-center border-t border-border/70 bg-card/80 backdrop-blur-xl md:hidden">
      {NAV.map(({ path, label, icon: Icon }) => {
        const active = path === '/' ? pathname === '/' : pathname.startsWith(path);
        return (
          <NavLink
            key={path}
            to={path}
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px]',
              active ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <Icon className={cn('size-[18px]', active ? 'text-primary' : '')} />
            <span className="font-medium">{label}</span>
            <span
              className={cn(
                'h-[2px] w-6 rounded-full transition-colors',
                active ? 'bg-accent' : 'bg-transparent',
              )}
            />
          </NavLink>
        );
      })}
    </nav>
  );
}
