import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import type { IUser, Provider } from '@/lib/auth';

const PROVIDER_META: Record<'wechat' | 'qq', { mark: string; title: string; note: string }> = {
  wechat: { mark: '微', title: '微信授权登录', note: '真实 OAuth 需要微信开放平台 AppID 与服务端回调' },
  qq: { mark: 'Q', title: 'QQ 授权登录', note: '真实 OAuth 需要 QQ 互联 AppID 与服务端回调' },
};

export default function ThirdPartyLogin({
  provider,
  onChallenge,
}: {
  provider: Provider;
  onChallenge: (user: IUser) => void;
}) {
  const auth = useAuth();
  const [error, setError] = useState('');
  const meta = PROVIDER_META[provider === 'qq' ? 'qq' : 'wechat'];

  const authorize = async () => {
    setError('');
    const result = await auth.startThirdParty(provider === 'qq' ? 'qq' : 'wechat');
    if (result.ok && result.user) {
      onChallenge(result.user);
      return;
    }
    setError(result.message);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-md border border-border bg-secondary px-4 py-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-md bg-primary font-serif text-sm text-primary-foreground">
          {meta.mark}
        </div>
        <div>
          <p className="text-sm text-foreground">{meta.title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{meta.note}</p>
        </div>
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <Button type="button" className="w-full" onClick={authorize}>
        模拟授权并继续
      </Button>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        本地演示：点击后进入一个「{provider === 'qq' ? 'QQ 用户' : '微信用户'}」演示账号，仍需过一道图片验证码才算登录。
        真实授权回调等上云后再接。
      </p>
    </div>
  );
}
