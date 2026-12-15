<script setup lang="ts">
import { ref, onMounted } from 'vue';
import Button from '@/components/ui/Button.vue';
import { useAuthStore } from '@/stores/auth';
import type { IUser, Provider, IOAuthStatus, OAuthMode } from '@/lib/auth';

const props = defineProps<{ provider: Provider }>();
const emit = defineEmits<{ challenge: [user: IUser] }>();
const auth = useAuthStore();
const error = ref('');
const busy = ref(false);
const status = ref<IOAuthStatus | null>(null);

const META: Record<'wechat' | 'qq', { mark: string; title: string; note: string }> = {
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
const kind: 'wechat' | 'qq' = props.provider === 'qq' ? 'qq' : 'wechat';
const meta = META[kind];
const modes = MODES_FOR[kind];

onMounted(() => { auth.getStatus().then((s) => (status.value = s)); });

async function authorize(mode: OAuthMode) {
  if (busy.value) return;
  error.value = '';
  busy.value = true;
  try {
    if (status.value?.modes?.[mode]?.enabled) {
      const result = await auth.oauth(mode);
      if (!result.ok) error.value = result.message ?? '授权跳转失败，请重试';
      return;
    }
    const result = await auth.startThirdParty(kind);
    if (result.ok && result.user) emit('challenge', result.user);
    else error.value = result.message ?? '授权失败，请重试';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-start gap-3 rounded-md border border-border bg-secondary px-4 py-3">
      <div class="grid size-9 shrink-0 place-items-center rounded-md bg-primary font-serif text-sm text-primary-foreground">{{ meta.mark }}</div>
      <div>
        <p class="text-sm text-foreground">{{ meta.title }}</p>
        <p class="mt-1 text-[11px] leading-relaxed text-muted-foreground">{{ meta.note }}</p>
      </div>
    </div>
    <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
    <div class="space-y-2">
      <div v-for="entry in modes" :key="entry.mode" class="space-y-1.5">
        <Button type="button" class="w-full" :disabled="busy" @click="authorize(entry.mode)">
          {{ busy ? '正在授权…' : entry.label }}
        </Button>
        <p class="text-[11px] leading-relaxed text-muted-foreground">{{ entry.hint }}</p>
      </div>
    </div>
  </div>
</template>
