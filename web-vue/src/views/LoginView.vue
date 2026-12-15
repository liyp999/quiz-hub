<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { ChevronLeft } from 'lucide-vue-next';
import AuthShell from '@/components/auth/AuthShell.vue';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth';
import type { IUser } from '@/lib/auth';
import CaptchaStep from './login/CaptchaStep.vue';
import PhoneLoginForm from './login/PhoneLoginForm.vue';
import ThirdPartyLogin from './login/ThirdPartyLogin.vue';

type Method = 'phone' | 'wechat' | 'qq';
const METHODS: Array<{ key: Method; label: string }> = [
  { key: 'phone', label: '账号' },
  { key: 'wechat', label: '微信' },
  { key: 'qq', label: 'QQ' },
];
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const method = ref<Method>('phone');
const challenge = ref<IUser | null>(null);
const oauthError = ref('');

onMounted(async () => {
  const params = new URLSearchParams(window.location.search);
  const oauth = params.get('oauth');
  if (!oauth) return;
  if (oauth === 'error') {
    oauthError.value = params.get('oauthMsg') || '第三方授权失败，请重试';
  } else if (oauth === 'ticket') {
    const result = await auth.ticket(params.get('ticket') || '');
    if (result.ok && result.user) challenge.value = result.user;
    else oauthError.value = result.message;
  }
  router.replace('/login');
});

const from = (route.query.redirect as string) || '/';
function done() { router.replace(from !== '/login' ? from : '/'); }
</script>

<template>
  <AuthShell :kicker="challenge ? 'CAPTCHA' : 'SIGN IN'"
    :subtitle="challenge ? '输入右侧图片中的字符即可进入，看不清可以点图片换一张。' : '回来继续今天的练习，每一步进度都替你记着。'">
    <template #title>
      <span v-if="challenge">最后一步：<span class="marker">看图验证</span></span>
      <span v-else>回到<span class="marker">自习室</span></span>
    </template>
    <template #footer>
      <button v-if="challenge" type="button" @click="challenge = null"
        class="inline-flex items-center gap-1 text-foreground underline underline-offset-4">
        <ChevronLeft class="size-3.5" />换个方式登录
      </button>
      <div v-else class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
        <span>还没有账号？<RouterLink to="/register" class="text-foreground underline underline-offset-4">注册一个</RouterLink></span>
        <span class="text-border">|</span>
        <span>忘记密码？<RouterLink to="/password" class="text-foreground underline underline-offset-4">修改密码</RouterLink></span>
      </div>
    </template>

    <CaptchaStep v-if="challenge" :user="challenge" @done="done" />
    <template v-else>
      <p v-if="oauthError" class="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{{ oauthError }}</p>
      <div class="flex gap-1 rounded-md border border-border bg-secondary p-1">
        <button v-for="item in METHODS" :key="item.key" type="button" @click="method = item.key"
          :class="cn('flex-1 rounded-sm px-3 py-1.5 text-xs transition-colors',
            method === item.key ? 'bg-card font-medium text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')">
          {{ item.label }}登录
        </button>
      </div>
      <div class="mt-5">
        <PhoneLoginForm v-if="method === 'phone'" @challenge="challenge = $event" />
        <ThirdPartyLogin v-else :provider="method" @challenge="challenge = $event" />
      </div>
    </template>
  </AuthShell>
</template>
