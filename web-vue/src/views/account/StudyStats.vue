<script setup lang="ts">
import { computed } from 'vue';
import { BarChart3, Target, TrendingUp } from 'lucide-vue-next';
import { dailySeries, overallStats, readAnswers } from '@/lib/progress';
import * as catalog from '@/data/catalog';
import { useCatalogReady } from '@/lib/use-catalog';
const ready = useCatalogReady();
const series = computed(() => dailySeries(7));
const overall = computed(() => overallStats());
const weekAnswered = computed(() => series.value.reduce((s, p) => s + p.answered, 0));
const weekCorrect = computed(() => series.value.reduce((s, p) => s + p.correct, 0));
const weekRate = computed(() => weekAnswered.value > 0 ? Math.round((weekCorrect.value / weekAnswered.value) * 100) : null);
const maxAnswered = computed(() => Math.max(1, ...series.value.map((p) => p.answered)));
const rateOf = (g: { total: number; correct: number }) => g.total > 0 ? Math.round((g.correct / g.total) * 100) : 0;
const { subjects, weakTopics } = computed(() => {
  if (!ready.value) return { subjects: [] as any[], weakTopics: [] as any[] };
  const answers = readAnswers();
  const bySubject = new Map<string, any>();
  const byTopic = new Map<string, any>();
  for (const [id, attempt] of Object.entries(answers)) {
    const q = catalog.QUESTION_MAP[id];
    if (!q) continue;
    const subjectLabel = catalog.subjectMeta(q.stage, q.subject)?.name ?? q.subject;
    const sub = bySubject.get(q.subject) ?? { key: q.subject, label: subjectLabel, total: 0, correct: 0 };
    sub.total += 1; if (attempt.correct) sub.correct += 1; bySubject.set(q.subject, sub);
    if (q.topic) {
      const tp = byTopic.get(q.topic) ?? { key: q.topic, label: catalog.topicLabel(q.topic), total: 0, correct: 0 };
      tp.total += 1; if (attempt.correct) tp.correct += 1; byTopic.set(q.topic, tp);
    }
  }
  return {
    subjects: Array.from(bySubject.values()).sort((a, b) => b.total - a.total).slice(0, 6),
    weakTopics: Array.from(byTopic.values()).filter((g) => g.total >= 2 && rateOf(g) < 60).sort((a, b) => rateOf(a) - rateOf(b) || b.total - a.total).slice(0, 3),
  };
}).value;
</script>

<template>
  <section class="mt-8 rounded-xl border border-border bg-card p-5 md:p-6">
    <div class="flex items-center gap-2"><BarChart3 class="size-4 text-primary" /><h2 class="font-serif text-lg text-foreground">学习统计</h2></div>
    <p class="mt-1.5 text-xs leading-relaxed text-muted-foreground">数据跟着账号走，换设备登录后依然在。</p>
    <div class="mt-5 grid grid-cols-3 gap-3">
      <div class="rounded-lg border border-border/70 bg-background/40 px-3 py-2.5"><p class="text-[10px] text-muted-foreground">累计作答</p><p class="mt-1 font-mono text-xl text-foreground">{{ overall.answered }}<span class="ml-0.5 text-xs text-muted-foreground">题</span></p></div>
      <div class="rounded-lg border border-border/70 bg-background/40 px-3 py-2.5"><p class="text-[10px] text-muted-foreground">近 7 天</p><p class="mt-1 font-mono text-xl text-foreground">{{ weekAnswered }}<span class="ml-0.5 text-xs text-muted-foreground">题</span></p></div>
      <div class="rounded-lg border border-border/70 bg-background/40 px-3 py-2.5"><p class="text-[10px] text-muted-foreground">近 7 天正确率</p><p class="mt-1 font-mono text-xl text-foreground">{{ weekRate === null ? '—' : weekRate }}<span class="ml-0.5 text-xs text-muted-foreground">{{ weekRate === null ? '' : '%' }}</span></p></div>
    </div>
    <div class="mt-6">
      <div class="flex items-center gap-1.5"><TrendingUp class="size-3.5 text-primary" /><p class="text-xs font-medium text-foreground">近 7 天答题量与正确率</p></div>
      <div class="mt-3 flex h-[104px] items-end gap-2">
        <div v-for="point in series" :key="point.day" class="flex flex-1 flex-col items-center gap-1">
          <span class="font-mono text-[10px] text-muted-foreground">{{ point.answered > 0 ? `${Math.round((point.correct / point.answered) * 100)}%` : '—' }}</span>
          <div :class="point.answered > 0 ? 'w-full rounded-t-sm bg-primary/75' : 'w-full rounded-t-sm bg-border'"
            :style="{ height: `${Math.max(3, Math.round((point.answered / maxAnswered) * 64))}px` }" :title="`${point.day} · ${point.answered} 题`" />
          <span class="font-mono text-[10px] text-muted-foreground">{{ point.day.slice(5) }}</span>
        </div>
      </div>
      <p v-if="weekAnswered === 0" class="mt-2 text-center text-[11px] text-muted-foreground">这一周还没有答题记录，去题库练几道吧</p>
    </div>
    <div class="mt-6 border-t border-border pt-5">
      <div class="flex items-center gap-1.5"><Target class="size-3.5 text-primary" /><p class="text-xs font-medium text-foreground">科目掌握度</p></div>
      <p v-if="!ready" class="mt-3 text-[11px] text-muted-foreground">题库加载中，稍等一下…</p>
      <p v-else-if="subjects.length === 0" class="mt-3 text-[11px] text-muted-foreground">还没有答题记录，做题后这里会显示各科正确率</p>
      <div v-else class="mt-3 space-y-2.5">
        <div v-for="group in subjects" :key="group.key" class="flex items-center gap-3">
          <span class="w-20 shrink-0 truncate text-xs text-foreground">{{ group.label }}</span>
          <div class="h-2 flex-1 overflow-hidden rounded-full bg-secondary"><div class="h-full rounded-full bg-primary transition-all" :style="{ width: `${rateOf(group)}%` }" /></div>
          <span class="w-[76px] shrink-0 text-right font-mono text-[10px] text-muted-foreground">{{ rateOf(group) }}% · {{ group.total }}题</span>
        </div>
      </div>
      <div v-if="ready && weakTopics.length" class="mt-4 rounded-lg border border-dashed border-border p-3">
        <p class="text-[11px] text-muted-foreground">最该回头补的知识点</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <span v-for="g in weakTopics" :key="g.key" class="rounded-md bg-secondary px-2 py-1 text-[11px] text-foreground">{{ g.label }} · 正确率 {{ rateOf(g) }}%</span>
        </div>
      </div>
    </div>
  </section>
</template>
