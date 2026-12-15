<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { RefreshCw } from 'lucide-vue-next';
import Input from '@/components/ui/Input.vue';
import { CAPTCHA_TTL, issueCaptcha, type ICaptcha } from '@/lib/captcha';

const props = withDefaults(defineProps<{ inputId?: string; modelValue?: { code: string; id: string } }>(), { inputId: 'captcha-input' });
const emit = defineEmits<{ 'update:modelValue': [v: { code: string; id: string }] }>();
const captcha = ref<ICaptcha | null>(null);
const code = ref('');
const left = ref(Math.ceil(CAPTCHA_TTL / 1000));
let timer: number | null = null;

async function refresh() {
  const next = await issueCaptcha();
  captcha.value = next;
  code.value = '';
  left.value = Math.ceil((next.expiresAt - Date.now()) / 1000);
}
onMounted(() => {
  void refresh();
  timer = window.setInterval(() => {
    if (!captcha.value) return;
    const rest = Math.ceil((captcha.value.expiresAt - Date.now()) / 1000);
    if (rest <= 0) { void refresh(); return; }
    left.value = rest;
  }, 1000);
});
onUnmounted(() => { if (timer) window.clearInterval(timer); });
watch([code, captcha], () => {
  if (captcha.value) emit('update:modelValue', { code: code.value, id: captcha.value.id });
});
function onInput(e: Event) {
  code.value = (e.target as HTMLInputElement).value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center gap-3">
      <Input :id="inputId" autocomplete="off" maxlength="4" placeholder="请输入图片验证码"
        :value="code" @input="onInput"
        class="font-mono tracking-[0.22em] placeholder:font-sans placeholder:tracking-normal placeholder:text-[13px]" />
      <button type="button" @click="refresh" title="换一张" aria-label="换一张验证码"
        class="group relative shrink-0 overflow-hidden rounded-md border border-border bg-secondary">
        <img v-if="captcha" :src="captcha.dataUrl" alt="图片验证码" class="block h-10 w-[132px]" />
        <span v-else class="block h-10 w-[132px] animate-pulse" />
        <span class="absolute inset-0 grid place-items-center bg-card/80 text-foreground opacity-0 transition-opacity group-hover:opacity-100">
          <RefreshCw class="size-4" />
        </span>
      </button>
    </div>
    <p class="font-mono text-[11px] text-muted-foreground">{{ left }}s 内有效 · 点图片换一张</p>
  </div>
</template>
