<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next';
import type { ISubject, StageId } from '@/data/catalog';
import { questionsOf } from '@/data/catalog';
import { cn } from '@/lib/utils';
const props = defineProps<{
  stage: StageId; subject: ISubject; total: number;
  gradeRows: Array<{ id: string; name: string; total: number }>;
  doneIds: Record<string, unknown>;
}>();
const emit = defineEmits<{ open: [grade?: string] }>();
const done = () => questionsOf(props.stage, props.subject.id).filter((q) => props.doneIds[q.id] !== undefined).length;
const percent = () => props.total > 0 ? Math.round((done() / props.total) * 100) : 0;
</script>

<template>
  <div class="glass glow-hover flex h-full flex-col rounded-2xl p-5">
    <div class="flex items-center justify-between gap-2">
      <span class="truncate rounded-sm bg-secondary px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-muted-foreground">{{ subject.hint }}</span>
      <span class="shrink-0 font-mono text-[11px] text-primary/80">{{ done() }}/{{ total }}</span>
    </div>
    <h2 class="mt-3 text-2xl leading-tight text-foreground">{{ subject.name }}</h2>
    <p class="mt-1.5 font-mono text-[10.5px] tracking-[0.08em] text-muted-foreground">
      {{ gradeRows.length > 0 ? `${gradeRows.length} 个年级 · ${gradeRows.reduce((a, g) => a + g.total, 0)} 道题` : '暂无题目' }}
    </p>
    <div class="mt-3 h-[3px] overflow-hidden rounded-full bg-border/70">
      <div class="h-full rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" :style="{ width: `${percent()}%` }" />
    </div>
    <div v-if="gradeRows.length > 0" class="mt-4 grid grid-cols-3 gap-1.5">
      <button v-for="row in gradeRows" :key="row.id" type="button" @click="emit('open', row.id)"
        :class="cn('flex min-h-[46px] flex-col items-center justify-center rounded-md border border-border px-1 py-1.5 transition-colors', 'hover:border-primary/70 hover:bg-primary/10')">
        <span class="w-full truncate text-center text-[11.5px] text-foreground">{{ row.name }}</span>
        <span class="mt-0.5 font-mono text-[10px] text-muted-foreground">{{ row.total }} 题</span>
      </button>
    </div>
    <button type="button" @click="emit('open')"
      class="mt-auto flex items-center justify-between rounded-md bg-primary px-3.5 py-2.5 text-sm text-primary-foreground shadow-[0_10px_30px_-14px_var(--primary)] transition-colors hover:bg-primary/90">
      练{{ subject.name }}全部年级<ArrowRight class="size-4" />
    </button>
  </div>
</template>
