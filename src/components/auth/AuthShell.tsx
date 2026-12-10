import type { ReactNode } from 'react';
import { BookOpenCheck } from 'lucide-react';
import NightSky from '@/components/NightSky';

interface IAuthShellProps {
  kicker: string;
  title: ReactNode;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export default function AuthShell({ kicker, title, subtitle, children, footer }: IAuthShellProps) {
  return (
    <div className="paper-grid relative flex min-h-dvh flex-col text-foreground">
      <NightSky />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
            <BookOpenCheck className="size-5" />
          </div>
          <span className="ml-auto font-mono text-[10px] tracking-[0.18em] text-muted-foreground">
            EST. 22:00
          </span>
        </div>

        <div className="glass mt-7 rounded-2xl p-6 md:p-8">
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">{kicker}</p>
          <h1 className="mt-2 text-[1.65rem] leading-[1.2] text-foreground">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>

          <div className="mt-6">{children}</div>

          {footer ? (
            <div className="mt-6 border-t border-border pt-4 text-sm text-muted-foreground">{footer}</div>
          ) : null}
        </div>

        <p className="mt-5 text-center font-mono text-[10px] leading-relaxed tracking-wider text-muted-foreground">
          Python 后端驱动 · 数据云端同步
        </p>
      </div>
    </div>
  );
}
