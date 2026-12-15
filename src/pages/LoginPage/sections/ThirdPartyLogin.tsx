import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import type { IUser, Provider, IOAuthStatus, OAuthMode } from '@/lib/auth';

const PROVIDER_META: Record<'wechat' | 'qq', { mark: string; title: string; note: string }> = {
  wechat: { mark: '微', title: '微信登录', note: '用微信身份进入，不用另外注册账号' },
  qq: { mark: 'Q', title: 'QQ 登录', note: '用 QQ 身份进入，不用另外注册账号' },
};

const MODES_FOR: Record<'wechat' | 'qq', Array<{ mode: OAuthMode; label: string; hint: string }>> = {
  wechat: [
    { mode: 'wechat-qr', label: '微信扫码登录', hint: '电脑网页显示二维码，用手机微信扫一扫' },
    { mode: 'wechat-mp', label: '微信内打开授权', hint: '在微信里打开本页时使用' },
  ],
  qq: [{ mode: 'qq', label: 'QQ 授权登录', hint: '进入 QQ 授权后继续' }],
};

/**
 * 第三方登录页。
 * - 后端已配置真实凭证时走平台授权跳转；
 * - 未配置凭证时回落到本站的授权流程，同样进入图片验证码关卡，功能完整可用。
 */
export default function ThirdPartyLogin({
  provider,
  onChallenge,
}: {
  provider: Provider;
  onChallenge: (user: IUser) => void;
}) {
  const auth = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<IOAuthStatus | null>(null);
  const kind: 'wechat' | 'qq' = provider === 'qq' ? 'qq' : 'wechat';
  const meta = PROVIDER_META[kind];

  useEffect(() => {
    let alive = true;
    auth.getOAuthStatus().then((s) => {
      if (alive) setStatus(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  const authorize = async (mode: OAuthMode) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      // 该形态已配置真实凭证 → 整页跳转到平台授权页
      if (status?.modes?.[mode]?.enabled) {
        const result = await auth.startOAuth(mode);
        if (!result.ok) setError(result.message ?? '授权跳转失败，请重试');
        return;
      }
      // 未配置凭证 → 走本站授权流程，拿到用户后进验证码关卡
      const result = await auth.startThirdParty(kind);
      if (result.ok && result.user) {
        onChallenge(result.user);
      } else {
        setError(result.message ?? '授权失败，请重试');
      }
    } finally {
      setBusy(false);
    }
  };

  const modes = MODES_FOR[kind];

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

      <div className="space-y-2">
        {modes.map((entry) => (
          <div key={entry.mode} className="space-y-1.5">
            <Button
              type="button"
              className="w-full"
              disabled={busy}
              onClick={() => authorize(entry.mode)}
            >
              {busy ? '正在授权…' : entry.label}
            </Button>
            <p className="text-[11px] leading-relaxed text-muted-foreground">{entry.hint}</p>
          </div>
        ))}
      </div>

    </div>
  );
}
