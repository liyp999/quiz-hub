<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { Hourglass, Pause, Play, RotateCcw } from 'lucide-vue-next';
import {
  formatClockTime, formatBarDate, formatDuration, formatSession, formatTodayLabel,
  resetStudy, toggleStudyPause, useStudyClock,
} from '@/lib/study-clock';
import { useToastStore } from '@/stores/toast';
import { cn } from '@/lib/utils';

const props = withDefaults(defineProps<{ variant?: 'card' | 'bar'; class?: string }>(), { variant: 'card' });
const { snapshot } = useStudyClock();
const toast = useToastStore();
const confirming = ref(false);
const stuck = ref(false);
let confirmTimer: number | null = null;

function onReset() {
  if (!confirming.value) {
    confirming.value = true;
    if (confirmTimer) window.clearTimeout(confirmTimer);
    confirmTimer = window.setTimeout(() => (confirming.value = false), 3000);
    return;
  }
  resetStudy();
  confirming.value = false;
  toast.show('已重置', 'default', '本次自习与今日累计都从 0 开始');
}
const onScroll = () => (stuck.value = window.scrollY > 8);
onMounted(() => { onScroll(); window.addEventListener('scroll', onScroll, { passive: true }); });
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);
  if (confirmTimer) window.clearTimeout(confirmTimer);
});
const s = computed(() => snapshot.value);
</script>

<template>
  <div v-if="variant === 'bar'"
    :class="cn('sticky top-0 z-30 border-b transition-colors duration-200 md:hidden',
      stuck ? 'border-border/40 bg-background/95 backdrop-blur-md' : 'border-transparent', props.class)"
    :style="{ paddingTop: 'env(safe-area-inset-top)' }">
    <div class="mx-auto flex w-full max-w-5xl items-center gap-1.5 px-4 py-2 md:px-8">
      <span class="shrink-0 font-mono text-[13px] leading-none tabular-nums text-foreground">{{ formatClockTime(s.now) }}</span>
      <span class="min-w-0 truncate text-[11px] leading-none text-muted-foreground">{{ formatBarDate(s.now) }}</span>
      <div class="ml-auto flex shrink-0 items-center gap-2">
        <span class="hidden text-[11px] text-muted-foreground sm:inline">本次自习</span>
        <span class="flex items-center gap-1 font-mono text-[12.5px] leading-none tabular-nums"
          :class="s.paused ? 'text-muted-foreground' : 'text-primary'">
          <Hourglass class="size-3" />{{ formatSession(s.sessionMs) }}
        </span>
        <span class="h-4 w-px bg-border/70" aria-hidden />
        <div class="flex items-center">
          <button type="button" @click="toggleStudyPause" :aria-label="s.paused ? '继续计时' : '暂停计时'"
            :class="cn('grid size-8 place-items-center rounded-md transition-colors hover:bg-foreground/10',
              s.paused ? 'text-primary' : 'text-muted-foreground hover:text-foreground')">
            <Play v-if="s.paused" class="size-4" /><Pause v-else class="size-4" />
          </button>
          <button type="button" @click="onReset" :aria-label="confirming ? '确认重置' : '重置时长'"
            :class="cn('grid h-8 place-items-center rounded-md text-[11px] transition-colors',
              confirming ? 'w-auto bg-destructive/15 px-2 text-destructive' : 'w-8 text-muted-foreground hover:bg-foreground/10 hover:text-foreground')">
            {{ confirming ? '确认' : '' }}<RotateCcw v-if="!confirming" class="size-4" />
          </button>
        </div>
      </div>
    </div>
  </div>

  <div v-else :class="cn('rounded-lg border border-border bg-card/70 p-3', props.class)">
    <div class="flex items-center justify-between gap-2">
      <p class="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">BEIJING TIME</p>
      <span class="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
        <span class="size-1.5 rounded-full" :class="s.paused ? 'bg-muted-foreground' : 'animate-pulse bg-primary'" />
        {{ s.paused ? '已暂停' : '自习中' }}
      </span>
    </div>
    <p class="mt-1.5 font-mono text-[1.45rem] leading-none tabular-nums"
      :class="s.paused ? 'text-muted-foreground' : 'text-foreground'">{{ formatClockTime(s.now) }}</p>
    <p class="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{{ formatTodayLabel(s.now) }}</p>
    <div class="mt-2.5 space-y-1.5 border-t border-border/60 pt-2.5">
      <div class="flex items-baseline justify-between gap-2">
        <span class="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Hourglass class="size-3 text-primary" />本次自习</span>
        <span class="font-mono text-[12px] tabular-nums" :class="s.paused ? 'text-muted-foreground' : 'text-foreground'">{{ formatSession(s.sessionMs) }}</span>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-[11px] text-muted-foreground">今日累计</span>
        <span class="text-[11px] text-foreground tabular-nums">{{ formatDuration(s.todayMs) }}</span>
      </div>
    </div>
    <div class="mt-2.5 flex gap-1.5">
      <button type="button" @click="toggleStudyPause"
        class="flex flex-1 items-center justify-center gap-1 rounded-md border border-border/70 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
        <Play v-if="s.paused" class="size-3" /><Pause v-else class="size-3" />{{ s.paused ? '继续' : '暂停' }}
      </button>
      <button type="button" @click="onReset"
        class="flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px] transition-colors"
        :class="confirming ? 'border-destructive/60 bg-destructive/10 text-destructive' : 'border-border/70 text-muted-foreground hover:border-primary hover:text-foreground'">
        <RotateCcw class="size-3" />{{ confirming ? '确认重置' : '重置' }}
      </button>
    </div>
  </div>
</template>
