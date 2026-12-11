import { Link, useNavigate } from 'react-router-dom';
import { LogOut, KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import InstallCard from './sections/InstallCard';
import StudyStats from './sections/StudyStats';

const PROVIDER_LABEL: Record<string, string> = {
  phone: '账号登录',
  wechat: '微信登录',
  qq: 'QQ 登录',
};

function dateLabel(value: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(value));
}

export default function AccountPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const user = auth.user;

  if (!user) return null;

  const signOut = () => {
    auth.signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-5xl px-5 pt-9 md:px-10 md:pt-14">
      <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">ACCOUNT</p>
      <h1 className="mt-3 text-[2rem] leading-[1.15] md:text-[2.6rem]">
        这张<span className="marker">自习桌</span>归你
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
        账号、密码和登录方式都在这一页管。换设备要重新登录，记录不会跟着走；登录态每次 8 小时后自动失效。
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card p-5 md:p-6">
        <div className="flex items-center gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-md bg-primary font-serif text-lg text-primary-foreground">
            {user.nickname.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <p className="truncate font-serif text-lg text-foreground">{user.nickname}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {PROVIDER_LABEL[user.provider] ?? user.provider}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[11px] text-muted-foreground">注册时间</p>
            <p className="mt-0.5 text-sm font-medium text-foreground">{dateLabel(user.createdAt)}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">数据存放</p>
            <p className="mt-0.5 text-sm font-medium text-foreground">跟随账号，换设备也在</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[11px] text-muted-foreground">登录校验</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
              <ShieldCheck className="size-3.5 text-primary" />
              图片验证码 · 90 秒一换
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {user.role === 'super_admin' ? (
            <Button asChild>
              <Link to="/admin">
                <ShieldCheck className="size-4" />
                运营后台
              </Link>
            </Button>
          ) : null}
          {user.phone ? (
            <Button asChild variant="outline">
              <Link to="/password">
                <KeyRound className="size-4" />
                修改密码
              </Link>
            </Button>
          ) : null}
          <Button variant="secondary" onClick={signOut}>
            <LogOut className="size-4" />
            退出登录
          </Button>
        </div>

        {user.role === 'super_admin' ? (
          <p className="mt-3 text-[11px] text-muted-foreground">
            当前身份：<span className="text-primary">超级管理员</span>，可管理用户、内容与系统。
          </p>
        ) : null}

        {!user.phone ? (
          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            当前账号通过第三方授权登录，没有设置密码。如需用密码登录，请用账号注册一个。
          </p>
        ) : null}
      </div>

      <StudyStats />
      <InstallCard />
    </div>
  );
}
