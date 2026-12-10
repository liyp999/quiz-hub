import { createContext, useContext } from 'react';
import type { IAuthResult, IUser, Provider } from '@/lib/auth';

// EXPORTS: IAuthApi, AuthContext, useAuth

export interface IAuthApi {
  user: IUser | null;
  expiresAt: number | null;
  register: (phone: string, nickname: string, password: string) => Promise<IAuthResult>;
  verifyPassword: (phone: string, password: string) => Promise<IAuthResult>;
  startThirdParty: (provider: Provider) => Promise<IAuthResult>;
  finishLogin: (userId: string, captchaId: string, code: string) => Promise<IAuthResult>;
  updatePassword: (
    phone: string,
    oldPassword: string,
    newPassword: string,
    captchaId: string,
    code: string,
  ) => Promise<IAuthResult>;
  signOut: () => void;
}

export const AuthContext = createContext<IAuthApi | null>(null);

export function useAuth(): IAuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth 只能在 AuthProvider 内使用');
  }
  return ctx;
}
