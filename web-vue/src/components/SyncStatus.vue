<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { CloudOff, LoaderCircle } from 'lucide-vue-next';
import { onQueueChange, pendingCount, flushQueue } from '@/lib/sync-queue';
import { cn } from '@/lib/utils';
const count = ref(pendingCount());
const busy = ref(false);
let off: (() => void) | null = null;
onMounted(() => { off = onQueueChange(() => (count.value = pendingCount())); });
onUnmounted(() => off?.());
async function retry() {
  if (busy.value) return;
  busy.value = true;
  try { await flushQueue(); } finally { busy.value = false; }
}
</script>

<template>
  <button v-if="count > 0" type="button" @click="retry"
    :class="cn('fixed bottom-[92px] right-4 z-40 flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1.5 text-[11px] text-muted-foreground shadow-lg backdrop-blur transition-colors hover:border-primary hover:text-foreground md:bottom-6 md:right-6')"
    title="有操作还没保存成功，点击立即重试">
    <LoaderCircle v-if="busy" class="size-3.5 animate-spin" />
    <CloudOff v-else class="size-3.5 text-amber-500" />
    {{ busy ? '同步中' : `${count} 条待同步` }}
  </button>
</template>
