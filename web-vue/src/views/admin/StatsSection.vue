<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { getStats } from '@/lib/admin';
import { useAdminUiStore } from '@/stores/adminUi';
const STAGE_LABEL: Record<string, string> = { pre: '学前', pri: '小学', jun: '初中', sen: '高中', col: '大学', car: '职场' };
const ui = useAdminUiStore();
const days = ref(7);
const data = ref<any>(null);
const loading = ref(true);
async function load() {
  loading.value = true;
  try { data.value = await getStats(days.value); }
  catch (e) { ui.notify(e instanceof Error ? e.message : '加载失败', 'error'); }
  finally { loading.value = false; }
}
watch(days, () => load());
onMounted(() => load());
</script>

<template>
  <div v-if="loading && !data" class="text-[13px] text-muted-foreground">载入中…</div>
  <div v-else-if="data" class="space-y-6">
    <div class="flex flex-wrap items-center gap-2">
      <div><h1 class="font-serif text-lg">数据</h1><p class="mt-0.5 text-[11px] text-muted-foreground">按每日汇总表统计，不含未落库的离线数据。</p></div>
      <div class="ml-auto flex gap-1">
        <button v-for="v in [7, 14, 30]" :key="v" type="button" @click="days = v"
          :class="`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${days === v ? 'border-primary-border bg-primary/12 text-foreground' : 'border-border text-muted-foreground'}`">{{ v }} 天</button>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="rounded-lg bg-muted px-3.5 py-3"><div class="text-[11px] text-muted-foreground">注册用户</div><div class="mt-1 font-mono text-xl tabular-nums">{{ data.users.users }}</div></div>
      <div class="rounded-lg bg-muted px-3.5 py-3"><div class="text-[11px] text-muted-foreground">7 日活跃</div><div class="mt-1 font-mono text-xl tabular-nums">{{ data.users.active7 }}</div></div>
      <div class="rounded-lg bg-muted px-3.5 py-3"><div class="text-[11px] text-muted-foreground">{{ days }} 天答题</div><div class="mt-1 font-mono text-xl tabular-nums">{{ (data.daily ?? []).reduce((s: number, d: any) => s + d.answered, 0) }}</div></div>
      <div class="rounded-lg bg-muted px-3.5 py-3"><div class="text-[11px] text-muted-foreground">整体正确率</div><div class="mt-1 font-mono text-xl tabular-nums">{{ (() => { const t = (data.daily ?? []).reduce((s: number, d: any) => s + d.answered, 0); const c = (data.daily ?? []).reduce((s: number, d: any) => s + d.correct, 0); return t ? `${((c / t) * 100).toFixed(1)}%` : '—'; })() }}</div></div>
    </div>
    <section>
      <h2 class="text-[13px] font-medium">答题趋势</h2>
      <p v-if="!(data.daily ?? []).length" class="mt-2 text-[12px] text-muted-foreground">这段时间没有答题记录。</p>
      <div v-else class="mt-3 flex items-end gap-1.5">
        <div v-for="d in data.daily" :key="d.day" class="flex flex-1 flex-col items-center gap-1">
          <div class="flex h-32 w-full items-end"><div class="w-full rounded-sm bg-primary/70" :style="{ height: `${Math.max(3, (d.answered / Math.max(1, ...data.daily.map((x: any) => x.answered))) * 100)}%` }" :title="`${d.day}：${d.answered} 题，正确 ${d.correct}`" /></div>
          <span class="font-mono text-[9px] text-muted-foreground tabular-nums">{{ d.day.slice(5) }}</span>
        </div>
      </div>
    </section>
    <section>
      <h2 class="text-[13px] font-medium">学段答题分布</h2>
      <div class="mt-2 space-y-1.5">
        <p v-if="!(data.stages ?? []).length" class="text-[12px] text-muted-foreground">暂无数据。</p>
        <div v-for="item in data.stages" :key="item.stage" class="flex items-center gap-2 text-[11px]">
          <span class="w-8 text-muted-foreground">{{ STAGE_LABEL[item.stage] ?? item.stage }}</span>
          <div class="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div class="h-full rounded-full bg-primary/60" :style="{ width: `${(item.n / Math.max(1, data.stages.reduce((s: number, x: any) => s + x.n, 0))) * 100}%` }" /></div>
          <span class="w-10 text-right font-mono tabular-nums">{{ item.n }}</span>
        </div>
      </div>
    </section>
    <section>
      <h2 class="text-[13px] font-medium">错得最多的 20 道题</h2>
      <p v-if="!(data.topWrong ?? []).length" class="mt-2 text-[12px] text-muted-foreground">还没有错题记录。</p>
      <div v-else class="mt-2 grid gap-1 sm:grid-cols-2">
        <div v-for="item in data.topWrong" :key="item.question_id" class="flex items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-[11px]">
          <span class="font-mono text-foreground">{{ item.question_id }}</span><span class="ml-auto font-mono text-muted-foreground tabular-nums">{{ item.n }} 人错</span>
        </div>
      </div>
    </section>
  </div>
</template>
