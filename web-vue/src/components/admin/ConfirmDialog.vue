<script setup lang="ts">
import { ref, watch } from 'vue';
import Button from '@/components/ui/Button.vue';

const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  danger?: boolean;
  /** 需要用户原样输入这段文字才能确认（高危操作） */
  requireText?: string;
  busy?: boolean;
}>(), {
  description: '',
  confirmText: '确认',
  danger: false,
  requireText: '',
  busy: false,
});

const emit = defineEmits<{
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();

const typed = ref('');
watch(() => props.open, (open) => { if (open) typed.value = ''; });

const matched = () => !props.requireText || typed.value.trim() === props.requireText;
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
    <div class="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
      <h2 class="font-serif text-base" :class="danger ? 'text-destructive' : ''">{{ title }}</h2>
      <p v-if="description" class="mt-1.5 text-[12px] leading-5 text-muted-foreground">{{ description }}</p>
      <div v-if="requireText" class="mt-3">
        <p class="text-[11px] text-muted-foreground">
          请输入 <span class="font-mono text-foreground">{{ requireText }}</span> 确认：
        </p>
        <input v-model="typed" autofocus :placeholder="requireText"
          class="mt-1.5 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm outline-none focus-visible:border-ring" />
      </div>
      <div class="mt-4 flex gap-2">
        <Button type="button" variant="outline" class="flex-1" :disabled="busy" @click="emit('cancel')">取消</Button>
        <Button type="button" class="flex-1" :variant="danger ? 'destructive' : 'default'" :disabled="busy || !matched()" @click="emit('confirm')">
          {{ busy ? '处理中…' : confirmText }}
        </Button>
      </div>
    </div>
  </div>
</template>
