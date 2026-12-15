<script setup lang="ts">
import { computed } from 'vue';
import { Check, ChevronRight, X } from 'lucide-vue-next';
import { cn } from '@/lib/utils';
import type { IQuestion } from '@/data/types';

const props = defineProps<{
  question: IQuestion; order: number; total: number;
  selected: number | null; revealed: boolean; isLast: boolean;
}>();
const emit = defineEmits<{ pick: [option: number]; confirm: []; next: [] }>();
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const isRight = computed(() => props.revealed && props.selected === props.question.answer);
const canConfirm = computed(() => props.selected !== null && !props.revealed);
function hideBroken(e: Event) { (e.target as HTMLImageElement).style.display = 'none'; }
</script>

<template>
  <div class="mt-6 rounded-xl border border-border bg-card">
    <div class="flex items-center justify-between border-b border-border px-5 py-3">
      <p class="font-mono text-[11px] tracking-[0.12em] text-muted-foreground">单项选择 · {{ question.level }}</p>
      <p class="font-mono text-[11px] text-muted-foreground">{{ `${order}`.padStart(2, '0') }} / {{ `${total}`.padStart(2, '0') }}</p>
    </div>
    <div class="px-5 py-6 md:px-7">
      <h2 class="text-base leading-[1.75] text-foreground md:text-lg">{{ question.stem }}</h2>
      <img v-if="question.image" :src="question.image" alt="题目配图" loading="lazy" decoding="async"
        class="mt-3 max-h-64 max-w-full rounded-lg border border-border object-contain" @error="hideBroken" />
      <div class="mt-5 flex flex-col gap-2.5">
        <button v-for="(option, i) in question.options" :key="i" type="button" :disabled="revealed"
          :aria-pressed="selected === i" @click="emit('pick', i)"
          :class="cn('flex items-start gap-3 rounded-lg border px-3.5 py-3 text-left text-sm transition-colors',
            revealed && i === question.answer ? 'border-transparent bg-accent/80 text-accent-foreground'
            : revealed && selected === i && i !== question.answer ? 'border-destructive/40 bg-destructive/10 text-foreground'
            : selected === i ? 'border-primary bg-primary/5 text-foreground'
            : 'border-border bg-card text-foreground hover:border-primary/60 hover:bg-secondary/40',
            revealed ? 'cursor-default' : '')">
          <span :class="cn('grid size-6 shrink-0 place-items-center rounded-sm font-mono text-xs',
            revealed && i === question.answer ? 'bg-accent-foreground text-accent'
            : revealed && selected === i && i !== question.answer ? 'bg-destructive text-destructive-foreground'
            : selected === i ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')">{{ LETTERS[i] }}</span>
          <span class="pt-0.5 leading-relaxed">{{ option }}</span>
          <Check v-if="revealed && i === question.answer" class="ml-auto size-4 shrink-0" />
          <X v-if="revealed && selected === i && i !== question.answer" class="ml-auto size-4 shrink-0 text-destructive" />
        </button>
      </div>
      <div v-if="revealed" class="mt-5 rounded-lg border px-4 py-3.5"
        :class="isRight ? 'border-primary/30 bg-primary/5' : 'border-destructive/30 bg-destructive/5'">
        <p class="flex items-center gap-2 text-sm font-medium text-foreground">
          <Check v-if="isRight" class="size-4 text-primary" /><X v-else class="size-4 text-destructive" />
          {{ isRight ? '答对了' : `答错了，正确选项是 ${LETTERS[question.answer]}` }}
        </p>
        <p class="mt-2 text-[13px] leading-relaxed text-muted-foreground">{{ question.explanation }}</p>
      </div>
      <div class="mt-6 flex items-center justify-between gap-3">
        <p class="text-[11px] text-muted-foreground">{{ revealed ? '看完解析再下一题 · Enter 继续' : '数字键或 A-D 选项 · Enter 确认' }}</p>
        <button v-if="revealed" type="button" @click="emit('next')"
          class="flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm text-primary-foreground transition-colors hover:bg-primary/90">
          {{ isLast ? '看本轮成绩' : '下一题' }}<ChevronRight class="size-4" />
        </button>
        <button v-else type="button" :disabled="!canConfirm" @click="emit('confirm')"
          :class="cn('rounded-md px-4 py-2.5 text-sm transition-colors',
            canConfirm ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'cursor-not-allowed bg-secondary text-muted-foreground')">
          确认答案
        </button>
      </div>
    </div>
  </div>
</template>
