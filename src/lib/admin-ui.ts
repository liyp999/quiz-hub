import { createContext, useContext } from 'react';

// EXPORTS: AdminUiApi, AdminUiContext, useAdminUi
//
// 后台页面的公共能力：run() 负责捕获 sudo 过期并弹二次验证后自动重试，
// notify() 给出操作结果提示。各功能页只管调接口，不用重复处理这两件事。

export interface AdminUiApi {
  /** 执行一个写操作；遇到 sudo 过期时弹窗验证，通过后自动重试。 */
  run: <T>(task: () => Promise<T>) => Promise<T | undefined>;
  notify: (message: string, kind?: 'ok' | 'error') => void;
  /** 当前 sudo 有效期（毫秒时间戳），0 表示未验证。 */
  sudoUntil: number;
}

export const AdminUiContext = createContext<AdminUiApi | null>(null);

export function useAdminUi(): AdminUiApi {
  const ctx = useContext(AdminUiContext);
  if (!ctx) {
    throw new Error('useAdminUi 只能在 AdminPage 内使用');
  }
  return ctx;
}
