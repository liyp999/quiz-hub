import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import AuthShell from '@/components/auth/AuthShell';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import type { IUser } from '@/lib/auth';
import CaptchaStep from './sections/CaptchaStep';
import PhoneLoginForm from './sections/PhoneLoginForm';
import ThirdPartyLogin from './sections/ThirdPartyLogin';

type Method = 'phone' | 'wechat' | 'qq';

const METHODS: Array<{ key: Method; label: string }> = [
  { key: 'phone', label: '账号' },
  { key: 'wechat', label: '微信' },
  { key: 'qq', label: 'QQ' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();
  const [method, setMethod] = useState<Method>('phone');
  const [challenge, setChallenge] = useState<IUser | null>(null);
  const [oauthError, setOauthError] = useState('');
  // 微信/QQ 是否开放由后端总开关决定；取不到状态一律按未开放处理
  const [oauthOpen, setOauthOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    auth.getOAuthStatus().then((s) => {
      if (alive) setOauthOpen(Boolean(s?.enabled));
    });
    return () => {
      alive = false;
    };
  }, []);

  // OAuth 回调落地：?oauth=ticket&ticket=xxx 换用户进验证码关卡；?oauth=error 显示原因。
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const oauth = params.get('oauth');
    if (!oauth) return;
    if (oauth === 'error') {
      setOauthError(params.get('oauthMsg') || '第三方授权失败，请重试');
      return;
    }
    if (oauth === 'ticket') {
      const ticket = params.get('ticket') || '';
      auth.exchangeOAuthTicket(ticket).then((result) => {
        if (result.ok && result.user) {
          setChallenge(result.user);
        } else {
          setOauthError(result.message);
        }
      });
    }
    // 处理完清掉查询串，避免刷新重复消费
    navigate('/login', { replace: true });
  }, [location.search]);

  const from = (location.state as { from?: string } | null)?.from;
  const done = () => {
    navigate(from && from !== '/login' ? from : '/', { replace: true });
  };

  return (
    <AuthShell
      kicker={challenge ? 'CAPTCHA' : 'SIGN IN'}
      title={
        challenge ? (
          <>
            最后一步：<span className="marker">看图验证</span>
          </>
        ) : (
          <>
            回到<span className="marker">自习室</span>
          </>
        )
      }
      subtitle={
        challenge
          ? '验证码是张图，字符会扭、会压线，90 秒后自动换新的。看不清就点图换一张。'
          : '目前仅开放账号登录，微信、QQ 登录暂未开放。账号可用手机号或用户名，进门前都要过一道图片验证码。登录之后，错题本和听力进度才跟着你走。'
      }
      footer={
        challenge ? (
          <button
            type="button"
            onClick={() => setChallenge(null)}
            className="inline-flex items-center gap-1 text-foreground underline underline-offset-4"
          >
            <ChevronLeft className="size-3.5" />
            换个方式登录
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
            <span>
              还没有账号？
              <Link to="/register" className="text-foreground underline underline-offset-4">
                注册一个
              </Link>
            </span>
            <span className="text-border">|</span>
            <span>
              忘记密码？
              <Link to="/password" className="text-foreground underline underline-offset-4">
                修改密码
              </Link>
            </span>
          </div>
        )
      }
    >
      {challenge ? (
        <CaptchaStep user={challenge} onDone={done} />
      ) : (
        <>
          {oauthError ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {oauthError}
            </p>
          ) : null}

          <div className="flex gap-1 rounded-md border border-border bg-secondary p-1">
            {METHODS.map((item) => {
              const locked = item.key !== 'phone' && !oauthOpen;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={locked}
                  onClick={() => setMethod(item.key)}
                  title={locked ? '该登录方式暂未开放' : undefined}
                  className={cn(
                    'flex-1 rounded-sm px-3 py-1.5 text-xs transition-colors',
                    locked
                      ? 'cursor-not-allowed text-muted-foreground/50'
                      : method === item.key
                        ? 'bg-card font-medium text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item.label}登录{locked ? '（未开放）' : ''}
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            {method === 'phone' || !oauthOpen ? (
              <PhoneLoginForm onChallenge={(user) => setChallenge(user)} />
            ) : (
              <ThirdPartyLogin provider={method} onChallenge={(user) => setChallenge(user)} />
            )}
          </div>
        </>
      )}
    </AuthShell>
  );
}
