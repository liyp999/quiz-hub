<script setup lang="ts">
import { ref, computed } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowLeft, RotateCcw, Trash2 } from 'lucide-vue-next';
import { QUESTION_MAP, STAGES } from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import { clearWrong, removeWrong, wrongList } from '@/lib/progress';
import { useCatalogReady } from '@/lib/use-catalog';
import { useToastStore } from '@/stores/toast';
import { cn } from '@/lib/utils';
import WrongItem from './review/WrongItem.vue';

const catalogReady = useCatalogReady();
const toast = useToastStore();
const entries = ref(wrongList());
const filter = ref<'all' | StageId>('all');
const confirmClear = ref(false);
const FILTERS: Array<{ id: 'all' | StageId; label: string }> = [
  { id: 'all', label: '全部' },
  ...STAGES.map((s) => ({ id: s.id, label: s.name })),
];
const list = computed(() => entries.value
  .map((e) => ({ entry: e, question: QUESTION_MAP[e.id] }))
  .filter((x) => Boolean(x.question))
  .filter((x) => filter.value === 'all' || x.question.stage === filter.value));

function remove(id: string) {
  removeWrong(id);
  entries.value = entries.value.filter((e) => e.id !== id);
  toast.success('已移出错题本');
}
function clearAll() {
  clearWrong();
  entries.value = [];
  confirmClear.value = false;
  toast.success('错题本已清空');
}
</script>

<template>
  <div v-if="!catalogReady" class="grid min-h-[60vh] place-items-center px-5">
    <div class="flex flex-col items-center gap-3"><span class="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /><span class="font-mono text-[11px] tracking-widest text-muted-foreground">题库加载中</span></div>
  </div>
  <div v-else class="mx-auto max-w-3xl px-5 pt-8 md:px-8 md:pt-12">
    <RouterLink to="/" class="flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft class="size-3.5" />题库</RouterLink>
    <div class="mt-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">WRONG BOOK</p>
        <h1 class="mt-1.5 text-2xl text-foreground md:text-[1.9rem]">错过的题，<span class="marker">再走一遍</span></h1>
      </div>
      <div v-if="entries.length" class="flex items-center gap-2">
        <RouterLink to="/practice?source=wrong" class="flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm text-primary-foreground transition-colors hover:bg-primary/90"><RotateCcw class="size-3.5" />重做 {{ entries.length }} 道</RouterLink>
        <button type="button" @click="confirmClear = true" class="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"><Trash2 class="size-3.5" />清空</button>
      </div>
    </div>
    <div class="mt-6 flex flex-wrap gap-1.5">
      <button v-for="item in FILTERS" :key="item.id" type="button" @click="filter = item.id"
        :class="cn('rounded-full border px-3 py-1 text-xs transition-colors',
          filter === item.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-primary hover:text-foreground')">{{ item.label }}</button>
    </div>
    <div v-if="list.length === 0" class="mt-8 rounded-xl border border-dashed border-border p-8 text-center">
      <p class="font-serif text-xl text-foreground">{{ entries.length === 0 ? '错题本还是空的' : '这个学段暂时没有错题' }}</p>
      <p class="mt-2 text-sm text-muted-foreground">{{ entries.length === 0 ? '答错的题会自动记在这里，连同当时的选项和解析。' : '切换「全部」看看其他学段的错题。' }}</p>
      <RouterLink to="/" class="mt-5 inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">去题库刷题</RouterLink>
    </div>
    <ul v-else class="mt-6 flex flex-col gap-3">
      <li v-for="row in list" :key="row.entry.id"><WrongItem :question="row.question" :selected="row.entry.selected" @remove="remove(row.entry.id)" /></li>
    </ul>
  </div>

  <div v-if="confirmClear" class="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
    <div class="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
      <h2 class="font-serif text-base">清空错题本？</h2>
      <p class="mt-2 text-[12px] leading-5 text-muted-foreground">这会删掉全部 {{ entries.length }} 道错题的记录，答题统计不受影响，但错题本会变成空的。此操作不能撤销。</p>
      <div class="mt-4 flex gap-2 justify-end">
        <button type="button" @click="confirmClear = false" class="rounded-md border border-border px-3 py-2 text-sm">先留着</button>
        <button type="button" @click="clearAll" class="rounded-md bg-destructive px-3 py-2 text-sm text-destructive-foreground">确认清空</button>
      </div>
    </div>
  </div>
</template>
