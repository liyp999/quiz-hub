import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getAdminMe, sudo, SudoRequiredError } from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

export const useAdminUiStore = defineStore('adminUi', () => {
  const sudoUntil = ref(0);
  const adminPhone = ref('');
  const sudoOpen = ref(false);
  const password = ref('');
  const sudoBusy = ref(false);
  const sudoError = ref('');
  const toast = ref<{ message: string; kind: 'ok' | 'error' } | null>(null);

  let pending: null | { task: () => Promise<unknown>; resolve: (v: unknown) => void } = null;
  let toastTimer: number | null = null;

  async function init() {
    try {
      const data = await getAdminMe();
      sudoUntil.value = data.sudoUntil || 0;
      adminPhone.value = data.admin?.phone || '';
    } catch {
      // 忽略
    }
  }

  function notify(message: string, kind: 'ok' | 'error' = 'ok') {
    toast.value = { message, kind };
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.value = null), 3400);
  }

  function run<T>(task: () => Promise<T>): Promise<T | undefined> {
    return new Promise((resolve) => {
      const execute = async () => {
        try {
          const value = await task();
          resolve(value);
        } catch (error) {
          if (error instanceof SudoRequiredError) {
            pending = { task, resolve: resolve as (v: unknown) => void };
            sudoOpen.value = true;
            return;
          }
          notify(error instanceof Error ? error.message : '操作失败', 'error');
          resolve(undefined);
        }
      };
      void execute();
    });
  }

  async function submitSudo() {
    sudoBusy.value = true;
    sudoError.value = '';
    try {
      const result = await sudo(password.value);
      if (!result.ok) {
        sudoError.value = result.message.includes('密码不对')
          ? '密码不对：请输入当前账号的登录密码（与登录时一致）。若浏览器自动填充了其它密码，请先清空输入框再手动输入。'
          : result.message;
        return;
      }
      sudoUntil.value = result.sudoUntil || 0;
      sudoOpen.value = false;
      password.value = '';
      const p = pending;
      pending = null;
      if (p) {
        try {
          const value = await p.task();
          p.resolve(value);
        } catch (error) {
          notify(error instanceof Error ? error.message : '操作失败', 'error');
          p.resolve(undefined);
        }
      }
    } catch (error) {
      sudoError.value = error instanceof Error ? error.message : '验证失败';
    } finally {
      sudoBusy.value = false;
    }
  }

  function cancelSudo() {
    pending?.resolve(undefined);
    pending = null;
    sudoOpen.value = false;
  }

  return {
    sudoUntil, adminPhone, sudoOpen, password, sudoBusy, sudoError, toast,
    init, notify, run, submitSudo, cancelSudo, formatTime,
  };
});
