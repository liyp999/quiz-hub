import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Database,
  FileClock,
  Flag,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Music2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminUiContext, type AdminUiApi } from '@/lib/admin-ui';
import { getAdminMe, sudo, SudoRequiredError } from '@/lib/admin';
import { useAuth } from '@/lib/auth-context';
import { formatTime } from '@/lib/admin-format';

const NAV = [
  { to: '/admin', label: '总览', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: '用户', icon: Users },
  { to: '/admin/content', label: '内容', icon: MessageSquare },
  { to: '/admin/reports', label: '举报', icon: Flag },
  { to: '/admin/announcements', label: '公告', icon: Megaphone },
  { to: '/admin/questions', label: '题目', icon: BookOpen },
  { to: '/admin/question-bank', label: '题库补充', icon: Sparkles },
  { to: '/admin/music', label: '音乐', icon: Music2 },
  { to: '/admin/stats', label: '数据', icon: BarChart3 },
  { to: '/admin/ops', label: '运维', icon: Database },
  { to: '/admin/audit', label: '审计', icon: FileClock },
];

export default function AdminPage() {
  const auth = useAuth();
  const [sudoUntil, setSudoUntil] = useState(0);
  const [adminPhone, setAdminPhone] = useState('');
  const [sudoOpen, setSudoOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [sudoBusy, setSudoBusy] = useState(false);
  const [sudoError, setSudoError] = useState('');
  const [toast, setToast] = useState<{ message: string; kind: 'ok' | 'error' } | null>(null);
  const pending = useRef<null | {
    task: () => Promise<unknown>;
    resolve: (value: unknown) => void;
  }>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    getAdminMe()
      .then((data) => {
        setSudoUntil(data.sudoUntil || 0);
        setAdminPhone(data.admin?.phone || '');
      })
      .catch(() => undefined);
  }, []);

  const notify = useCallback((message: string, kind: 'ok' | 'error' = 'ok') => {
    setToast({ message, kind });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const run = <T,>(task: () => Promise<T>): Promise<T | undefined> => {
    return new Promise<T | undefined>((resolve) => {
      const execute = async () => {
        try {
          const value = await task();
          resolve(value);
        } catch (error) {
          if (error instanceof SudoRequiredError) {
            // 挂起当前调用，等二次验证通过后用真实结果 resolve，
            // 否则重置密码这类「结果只在响应里」的操作会丢失临时密码。
            pending.current = { task, resolve: resolve as (v: unknown) => void };
            setSudoOpen(true);
            return;
          }
          notify(error instanceof Error ? error.message : '操作失败', 'error');
          resolve(undefined);
        }
      };
      void execute();
    });
  };

  const submitSudo = async (event: React.FormEvent) => {
    event.preventDefault();
    setSudoBusy(true);
    setSudoError('');
    try {
      const result = await sudo(password);
      if (!result.ok) {
        setSudoError(
          result.message.includes('密码不对')
            ? '密码不对：请输入当前账号的登录密码（与登录时一致）。若浏览器自动填充了其它密码，请先清空输入框再手动输入。'
            : result.message,
        );
        return;
      }
      setSudoUntil(result.sudoUntil || 0);
      setSudoOpen(false);
      setPassword('');
      const pendingTask = pending.current;
      pending.current = null;
      if (pendingTask) {
        try {
          const value = await pendingTask.task();
          pendingTask.resolve(value);
        } catch (error) {
          notify(error instanceof Error ? error.message : '操作失败', 'error');
          pendingTask.resolve(undefined);
        }
      }
    } catch (error) {
      setSudoError(error instanceof Error ? error.message : '验证失败');
    } finally {
      setSudoBusy(false);
    }
  };

  const ui: AdminUiApi = { run, notify, sudoUntil };
  const sudoActive = sudoUntil > Date.now();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center gap-3 px-4">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            返回前台
          </Link>
          <span className="h-4 w-px bg-border" />
          <span className="font-serif text-[15px] tracking-wide">运营后台</span>
          <span className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
            <ShieldCheck className={`size-3.5 ${sudoActive ? 'text-success' : 'text-muted-foreground/60'}`} />
            {sudoActive ? `已验证至 ${formatTime(sudoUntil)}` : '高危操作需二次验证'}
          </span>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">
            {auth.user?.nickname}
          </span>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1180px] gap-6 px-4 py-6">
        <aside className="hidden w-40 shrink-0 md:block">
          <nav className="sticky top-20 grid gap-0.5">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                    isActive
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                  }`
                }
              >
                <item.icon className="size-3.5" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 pb-16">
          <div className="-mx-1 mb-5 flex gap-1 overflow-x-auto pb-1 md:hidden">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 rounded-full border px-3 py-1.5 text-[12px] transition-colors ${
                    isActive
                      ? 'border-primary-border bg-primary/12 text-foreground'
                      : 'border-border text-muted-foreground'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <AdminUiContext.Provider value={ui}>
            <Outlet />
          </AdminUiContext.Provider>
        </main>
      </div>

      {toast ? (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div
            className={`rounded-md border px-3.5 py-2 text-[12px] shadow-lg ${
              toast.kind === 'error'
                ? 'border-destructive-border bg-destructive/15 text-destructive'
                : 'border-primary-border bg-primary/12 text-foreground'
            }`}
          >
            {toast.message}
          </div>
        </div>
      ) : null}

      {sudoOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
          <form
            onSubmit={submitSudo}
            className="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl"
          >
            <h2 className="font-serif text-base">确认是本人</h2>
            <p className="mt-1 text-[12px] leading-5 text-muted-foreground">
              这个操作影响面较大，请输入<strong className="font-medium text-foreground">当前登录账号{adminPhone ? `（${adminPhone}）` : ''}的登录密码</strong>，和登录时用的一样。验证后 15 分钟内不再重复询问。
            </p>
            <Input
              autoFocus
              type="password"
              name="quizhub-sudo-password"
              autoComplete="off"
              data-lpignore="true"
              placeholder="当前账号的登录密码"
              className="mt-4"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {sudoError ? <p className="mt-2 text-[11px] text-destructive">{sudoError}</p> : null}
            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  pending.current?.resolve(undefined);
                  pending.current = null;
                  setSudoOpen(false);
                }}
              >
                取消
              </Button>
              <Button type="submit" className="flex-1" disabled={sudoBusy || !password}>
                {sudoBusy ? '验证中…' : '验证'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
