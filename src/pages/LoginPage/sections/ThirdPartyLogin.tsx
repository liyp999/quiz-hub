import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import type { IUser, Provider, IOAuthStatus, OAuthMode } from '@/lib/auth';

const PROVIDER_META: Record<'wechat' | 'qq', { mark: string; title: string; note: string }> = {
  wechat: { mark: '微', title: '微信授权登录', note: '用微信身份进入，不用另外注册账号' },
  qq: { mark: 'Q', title: 'QQ 授权登录', note: '用 QQ 身份进入，不用另外注册账号' },
};

const MODES_FOR: Record<'wechat' | 'qq', Array<{ mode: OAuthMode; label: string; hint: string }>> = {
  wechat: [
    { mode: 'wechat-qr', label: '微信扫码登录', hint: '电脑网页显示二维码，用手机微信扫一扫' },
    { mode: 'wechat-mp', label: '微信内打开授权', hint: '在微信里打开本页时使用' },
  ],
  qq: [{ mode: 'qq', label: 'QQ 授权登录', hint: '跳转到 QQ 互联授权页' }],
};

/** 第三方登录页。是否开放完全由后端 OAUTH_ENABLED 总开关决定，未开放时入口禁用。 */
export default function ThirdPartyLogin({
  provider,
  onChallenge,
}: {
  provider: Provider;
  onChallenge: (user: IUser) => void;
}) {
  const auth = useAuth();
  const [error, setError] = useState('');
  const [status, setStatus] = useState<IOAuthStatus | null>(null);
  const kind: 'wechat' | 'qq' = provider === 'qq' ? 'qq' : 'wechat';
  const meta = PROVIDER_META[kind];
  const opened = Boolean(status?.enabled);

  useEffect(() => {
    let alive = true;
    auth.getOAuthStatus().then((s) => {
      if (alive) setStatus(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  const authorize = async (mode: OAuthMode, enabled: boolean) => {
    setError('');
    if (!enabled) {
      setError('该登录方式暂未开放，请改用账号登录');
      return;
    }
    // 已开放且凭证齐备：整页跳到第三方授权页，成功时不返回
    const result = await auth.startOAuth(mode);
    if (!result.ok) setError(result.message ?? '授权跳转失败');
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
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {opened ? meta.note : '该登录方式暂未开放，目前请使用账号登录。'}
          </p>
        </div>
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <div className="space-y-2">
        {modes.map((entry) => {
          const enabled = Boolean(status?.modes?.[entry.mode]?.enabled);
          return (
            <div key={entry.mode} className="space-y-1.5">
              <Button
                type="button"
                className="w-full"
                disabled={!enabled}
                onClick={() => authorize(entry.mode, enabled)}
              >
                {entry.label}
                {enabled ? '' : '（暂未开放）'}
              </Button>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {enabled ? entry.hint : '正式开放需配置平台凭证并开启第三方登录总开关。'}
              </p>
            </div>
          );
        })}
      </div>

      {!status ? <p className="text-[11px] text-muted-foreground">正在检测授权方式…</p> : null}
      {status && !opened ? (
        <p className="rounded-md border border-border bg-secondary px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          微信、QQ 登录目前处于未开放状态，开放时间请留意站内公告。
        </p>
      ) : null}
    </div>
  );
}
