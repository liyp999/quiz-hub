<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { AudioLines, RotateCcw } from 'lucide-vue-next';
import type { IQuestion } from '@/data/types';
const props = defineProps<{ title: string; questions: IQuestion[]; answers: Record<string, number> }>();
const emit = defineEmits<{ restart: [] }>();
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const correct = computed(() => props.questions.filter((q) => props.answers[q.id] === q.answer).length);
const percent = computed(() => props.questions.length > 0 ? Math.round((correct.value / props.questions.length) * 100) : 0);
const mistakes = computed(() => props.questions.filter((q) => props.answers[q.id] !== q.answer));
</script>

<template>
  <div class="mt-8">
    <p class="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">{{ title }} · 本轮结束</p>
    <h1 class="mt-2 text-3xl text-foreground">这一轮做完了</h1>
    <div class="mt-6 flex items-end gap-4">
      <p class="font-mono text-[3.6rem] leading-none text-foreground">{{ percent }}<span class="text-xl">%</span></p>
      <div class="pb-1.5 text-sm text-muted-foreground">
        <p>正确 <span class="font-mono text-foreground">{{ correct }}</span> / {{ questions.length }} 题</p>
        <p class="mt-0.5">错题已自动收进错题本：<span class="font-mono text-foreground">{{ mistakes.length }}</span> 道</p>
      </div>
    </div>
    <div class="mt-5 h-2 overflow-hidden rounded-full bg-border"><div class="h-full rounded-full bg-primary" :style="{ width: `${percent}%` }" /></div>
    <section v-if="mistakes.length" class="mt-9">
      <h2 class="text-lg text-foreground">这轮错了 <span class="marker-soft">{{ mistakes.length }} 道</span></h2>
      <ul class="mt-3 flex flex-col gap-3">
        <li v-for="q in mistakes" :key="q.id" class="rounded-lg border border-border bg-card p-4">
          <p class="text-sm leading-relaxed text-foreground">{{ q.stem }}</p>
          <p class="mt-2 flex flex-wrap gap-x-4 font-mono text-[11px]">
            <span class="text-destructive">你的选择 {{ answers[q.id] !== undefined ? LETTERS[answers[q.id]] : '未作答' }}</span>
            <span class="text-primary">正确答案 {{ LETTERS[q.answer] }}</span>
          </p>
          <p class="mt-2 text-[12px] leading-relaxed text-muted-foreground">{{ q.explanation }}</p>
        </li>
      </ul>
    </section>
    <p v-else class="mt-8 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3.5 text-sm text-foreground">全对。这一组可以划掉了，换一个专题继续。</p>
    <div class="mt-8 flex flex-wrap gap-2.5">
      <button type="button" @click="emit('restart')" class="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm text-primary-foreground transition-colors hover:bg-primary/90"><RotateCcw class="size-4" />再来一轮</button>
      <RouterLink to="/review" class="rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground transition-colors hover:border-primary">打开错题本</RouterLink>
      <RouterLink to="/" class="rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground transition-colors hover:border-primary">回到题库</RouterLink>
      <RouterLink to="/music" class="flex items-center gap-1.5 rounded-md border border-border bg-card px-4 py-2.5 text-sm text-foreground transition-colors hover:border-primary"><AudioLines class="size-4" />放首曲子</RouterLink>
    </div>
  </div>
</template>
