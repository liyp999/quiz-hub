import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  currentUser,
  sessionExpiresAt,
  logout,
  refreshSession,
  registerAccount,
  verifyPassword,
  loginWithThirdParty,
  finishLogin,
  getOAuthStatus,
  startOAuth,
  exchangeOAuthTicket,
  changePassword,
  type IUser,
  type IAuthResult,
  type Provider,
  type OAuthMode,
  type IOAuthStatus,
} from '@/lib/auth';
import { hydrateProgress, resetProgressMirror } from '@/lib/progress';
import { hydrateCommunity, resetCommunityMirror } from '@/lib/community';
import { startSyncQueue, flushQueue, clearQueue } from '@/lib/sync-queue';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<IUser | null>(currentUser());
  const expiresAt = ref<number | null>(sessionExpiresAt());
  const ready = ref(false);
  let queueStopped: (() => void) | null = null;

  function freshExpired(): boolean {
    const exp = sessionExpiresAt();
    return !exp || Date.now() > exp || !currentUser();
  }

  async function init() {
    if (queueStopped) queueStopped();
    queueStopped = startSyncQueue();
    const fresh = await refreshSession();
    if (fresh && !fresh.passwordWeak) {
      await flushQueue();
      await Promise.allSettled([hydrateProgress(), hydrateCommunity()]);
    }
    user.value = fresh;
    expiresAt.value = fresh ? sessionExpiresAt() : null;
    ready.value = true;
    window.setInterval(() => {
      if (freshExpired()) {
        user.value = null;
        expiresAt.value = null;
      }
    }, 60_000);
  }

  async function register(phone: string, nickname: string, password: string): Promise<IAuthResult> {
    const result = await registerAccount(phone, nickname, password);
    if (result.ok && result.user) {
      await Promise.all([hydrateProgress(), hydrateCommunity()]);
      user.value = result.user;
      expiresAt.value = sessionExpiresAt();
    }
    return result;
  }

  function verifyPasswordFor(phone: string, password: string): Promise<IAuthResult> {
    return verifyPassword(phone, password);
  }
  const startThirdParty = (provider: Provider) => loginWithThirdParty(provider);
  const getStatus = () => getOAuthStatus();
  const oauth = (mode: OAuthMode) => startOAuth(mode);
  const ticket = (t: string) => exchangeOAuthTicket(t);

  async function finish(userId: string, captchaId: string, code: string): Promise<IAuthResult> {
    const result = await finishLogin(userId, captchaId, code);
    if (result.ok && result.user) {
      await Promise.all([hydrateProgress(), hydrateCommunity()]);
      user.value = result.user;
      expiresAt.value = sessionExpiresAt();
    }
    return result;
  }

  const updatePassword = (
    phone: string,
    oldPassword: string,
    newPassword: string,
    captchaId: string,
    code: string,
  ) => changePassword(phone, oldPassword, newPassword, captchaId, code);

  async function refreshUser() {
    const fresh = await refreshSession();
    user.value = fresh;
    expiresAt.value = fresh ? sessionExpiresAt() : null;
  }

  function signOut() {
    logout();
    clearQueue();
    resetProgressMirror();
    resetCommunityMirror();
    user.value = null;
    expiresAt.value = null;
  }

  const isLoggedIn = computed(() => !!user.value);

  return {
    user,
    expiresAt,
    ready,
    isLoggedIn,
    init,
    register,
    verifyPassword: verifyPasswordFor,
    startThirdParty,
    getStatus,
    oauth,
    ticket,
    finish,
    updatePassword,
    refreshUser,
    signOut,
  };
});
