<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { getOverview, getStats, type AdminOverviewStats } from '@/lib/admin';
import { formatDate } from '@/lib/admin-format';

const CARDS: { key: keyof AdminOverviewStats; label: string; hint?: string }[] = [
  { key: 'users', label: '注册用户', hint: '不含已注销' },
  { key: 'new_today', label: '今日新增' },
  { key: 'active7', label: '7 日活跃', hint: '有登录记录' },
  { key: 'answers_today', label: '今日答题' },
  { key: 'answers_total', label: '累计答题' },
  { key: 'posts', label: '帖子', hint: '不含已隐藏' },
  { key: 'replies', label: '回复' },
  { key: 'sessions', label: '在线会话' },
];
const stats = ref<AdminOverviewStats | null>(null);
const daily = ref<{ day: string; answered: number; correct: number }[]>([]);
const error = ref('');
onMounted(() => {
  Promise.all([getOverview(), getStats(7)])
    .then(([o, s]) => { stats.value = o.stats; daily.value = s.daily ?? []; })
    .catch((e) => (error.value = e instanceof Error ? e.message : '加载失败'));
});
const peak = computed(() => Math.max(1, ...daily.value.map((d) => d.answered)));
</script>

<template>
  <div v-if="error" class="text-[13px] text-destructive">{{ error }}</div>
  <div v-else-if="!stats" class="text-[13px] text-muted-foreground">载入中…</div>
  <div v-else class="space-y-6">
    <div><h1 class="font-serif text-lg">总览</h1><p class="mt-1 text-[12px] text-muted-foreground">站点当前状态一览。</p></div>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="card in CARDS" :key="card.key" class="rounded-lg bg-muted px-3.5 py-3">
        <div class="text-[11px] text-muted-foreground">{{ card.label }}</div>
        <div class="mt-1 font-mono text-xl tabular-nums">{{ stats[card.key] ?? 0 }}</div>
        <div v-if="card.hint" class="mt-0.5 text-[10px] text-muted-foreground/70">{{ card.hint }}</div>
      </div>
    </div>
    <div class="grid gap-3 sm:grid-cols-2">
      <RouterLink to="/admin/reports" class="flex items-center justify-between rounded-lg border border-card-border px-4 py-3 transition-colors hover:border-primary-border">
        <div><div class="text-[12px] text-muted-foreground">待处理举报</div><div class="mt-0.5 font-mono text-lg tabular-nums">{{ stats.pending_reports }}</div></div>
        <span class="text-[11px] text-muted-foreground">去处理 →</span>
      </RouterLink>
      <RouterLink to="/admin/questions" class="flex items-center justify-between rounded-lg border border-card-border px-4 py-3 transition-colors hover:border-primary-border">
        <div><div class="text-[12px] text-muted-foreground">待处理题目反馈</div><div class="mt-0.5 font-mono text-lg tabular-nums">{{ stats.pendingFlags }}</div></div>
        <span class="text-[11px] text-muted-foreground">去处理 →</span>
      </RouterLink>
    </div>
    <section>
      <h2 class="text-[13px] font-medium">近 7 天答题量</h2>
      <p v-if="daily.length === 0" class="mt-3 text-[12px] text-muted-foreground">这几天还没有答题记录。</p>
      <div v-else class="mt-3 flex items-end gap-2">
        <div v-for="d in daily" :key="d.day" class="flex flex-1 flex-col items-center gap-1.5">
          <div class="flex h-28 w-full items-end"><div class="w-full rounded-sm bg-primary/70" :style="{ height: `${Math.max(4, (d.answered / peak) * 100)}%` }" :title="`${d.day} 答 ${d.answered} 题，对 ${d.correct} 题`" /></div>
          <span class="font-mono text-[10px] text-muted-foreground tabular-nums">{{ formatDate(new Date(`${d.day}T00:00:00`).getTime()).slice(5) }}</span>
          <span class="font-mono text-[10px] tabular-nums">{{ d.answered }}</span>
        </div>
      </div>
    </section>
  </div>
</template>
