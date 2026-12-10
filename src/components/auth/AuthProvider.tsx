import { useState, useMemo, useEffect, type ReactNode } from 'react';
import { AuthContext } from '@/lib/auth-context';
import { hydrateProgress, resetProgressMirror } from '@/lib/progress';
import { hydrateCommunity, resetCommunityMirror } from '@/lib/community';
import {
  currentUser,
  sessionExpiresAt,
  logout,
  refreshSession,
  registerAccount,
  verifyPassword,
  loginWithThirdParty,
  finishLogin,
  changePassword,
  type IUser,
  type IAuthResult,
} from '@/lib/auth';

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<IUser | null>(() => currentUser());
  const [expiresAt, setExpiresAt] = useState<number | null>(() => sessionExpiresAt());
  // 首屏先等会话校验和服务端数据拉取完成，避免页面读到未填充的镜像
  const [ready, setReady] = useState(false);

  // 挂载后向服务端校验会话：有效则以服务端数据为准，无效则清除本地登录态。
  useEffect(() => {
    let alive = true;
    refreshSession().then(async (fresh) => {
      if (fresh) {
        // 已登录：从服务端拉取进度与交流区，覆盖本地镜像
        await Promise.all([hydrateProgress(), hydrateCommunity()]);
      }
      if (!alive) return;
      setUser(fresh);
      setExpiresAt(fresh ? sessionExpiresAt() : null);
      setReady(true);
    });
    const timer = window.setInterval(() => {
      if (freshExpired()) {
        setUser(null);
        setExpiresAt(null);
      }
    }, 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const api = useMemo(
    () => ({
      user,
      expiresAt,
      register: async (phone: string, nickname: string, password: string): Promise<IAuthResult> => {
        const result = await registerAccount(phone, nickname, password);
        if (result.ok && result.user) {
          await Promise.all([hydrateProgress(), hydrateCommunity()]);
          setUser(result.user);
          setExpiresAt(sessionExpiresAt());
        }
        return result;
      },
      verifyPassword: (phone: string, password: string) => verifyPassword(phone, password),
      startThirdParty: (provider: 'wechat' | 'qq') => loginWithThirdParty(provider),
      finishLogin: async (userId: string, captchaId: string, code: string): Promise<IAuthResult> => {
        const result = await finishLogin(userId, captchaId, code);
        if (result.ok && result.user) {
          await Promise.all([hydrateProgress(), hydrateCommunity()]);
          setUser(result.user);
          setExpiresAt(sessionExpiresAt());
        }
        return result;
      },
      updatePassword: (
        phone: string,
        oldPassword: string,
        newPassword: string,
        captchaId: string,
        code: string,
      ) => changePassword(phone, oldPassword, newPassword, captchaId, code),
      signOut: () => {
        logout();
        resetProgressMirror();
        resetCommunityMirror();
        setUser(null);
        setExpiresAt(null);
      },
    }),
    [user, expiresAt],
  );

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <span className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="font-mono text-[11px] tracking-widest text-muted-foreground">
            NIGHT STUDY · 载入中
          </span>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

function freshExpired(): boolean {
  const expires = sessionExpiresAt();
  return !expires || Date.now() > expires || !currentUser();
}
