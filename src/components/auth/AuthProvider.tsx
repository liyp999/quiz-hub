import { useState, useMemo, useEffect, type ReactNode } from 'react';
import { AuthContext } from '@/lib/auth-context';
import {
  currentUser,
  sessionExpiresAt,
  logout,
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

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!currentUser()) {
        setUser(null);
        setExpiresAt(null);
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const api = useMemo(
    () => ({
      user,
      expiresAt,
      register: (phone: string, nickname: string, password: string): IAuthResult => {
        const result = registerAccount(phone, nickname, password);
        if (result.ok && result.user) {
          setUser(result.user);
          setExpiresAt(sessionExpiresAt());
        }
        return result;
      },
      verifyPassword: (phone: string, password: string): IAuthResult =>
        verifyPassword(phone, password),
      startThirdParty: (provider: 'wechat' | 'qq'): IAuthResult => loginWithThirdParty(provider),
      finishLogin: (userId: string, captchaId: string, code: string): IAuthResult => {
        const result = finishLogin(userId, captchaId, code);
        if (result.ok && result.user) {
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
      ): IAuthResult => changePassword(phone, oldPassword, newPassword, captchaId, code),
      signOut: () => {
        logout();
        setUser(null);
        setExpiresAt(null);
      },
    }),
    [user, expiresAt],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}
