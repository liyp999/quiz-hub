<script setup lang="ts">
import { ref } from 'vue';
import Button from '@/components/ui/Button.vue';
import CaptchaField from '@/components/auth/CaptchaField.vue';
import { useAuthStore } from '@/stores/auth';
import type { IUser } from '@/lib/auth';

const props = defineProps<{ user: IUser }>();
const emit = defineEmits<{ done: [] }>();
const auth = useAuthStore();
const ticket = ref({ code: '', id: '' });
const error = ref('');

async function submit() {
  error.value = '';
  const result = await auth.finish(props.user.id, ticket.value.id, ticket.value.code);
  if (result.ok) { emit('done'); return; }
  error.value = result.message;
}
</script>

<template>
  <form @submit.prevent="submit" class="space-y-4">
    <div class="rounded-md border border-border bg-secondary px-4 py-3">
      <p class="text-sm text-foreground">最后一步，看图验证</p>
      <p class="mt-1 text-[11px] leading-relaxed text-muted-foreground">把右侧图片里的 4 个字符输进去即可。</p>
    </div>
    <CaptchaField v-model="ticket" input-id="login-captcha" />
    <p v-if="error" class="text-xs text-destructive">{{ error }}</p>
    <Button type="submit" class="w-full" :disabled="ticket.code.length < 4">进入自习室</Button>
    <p class="text-[11px] leading-relaxed text-muted-foreground">看不清可以点图片换一张。</p>
  </form>
</template>
