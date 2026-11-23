import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import AuthShell from '@/components/auth/AuthShell';
import { cn } from '@/lib/utils';
import type { IUser } from '@/lib/auth';
import CaptchaStep from './sections/CaptchaStep';
import PhoneLoginForm from './sections/PhoneLoginForm';
import ThirdPartyLogin from './sections/ThirdPartyLogin';

type Method = 'phone' | 'wechat' | 'qq';

const METHODS: Array<{ key: Method; label: string }> = [
  { key: 'phone', label: '手机号' },
  { key: 'wechat', label: '微信' },
  { key: 'qq', label: 'QQ' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [method, setMethod] = useState<Method>('phone');
  const [challenge, setChallenge] = useState<IUser | null>(null);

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
          : '手机号、微信、QQ 三种入口都能进，进门前都要过一道图片验证码。登录之后，错题本和听力进度才跟着你走。'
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
          <div className="flex gap-1 rounded-md border border-border bg-secondary p-1">
            {METHODS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setMethod(item.key)}
                className={cn(
                  'flex-1 rounded-sm px-3 py-1.5 text-xs transition-colors',
                  method === item.key
                    ? 'bg-card font-medium text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {item.label}登录
              </button>
            ))}
          </div>

          <div className="mt-5">
            {method === 'phone' ? (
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
