<script setup lang="ts">
import { Trash2, X } from 'lucide-vue-next';
import { questionMeta } from '@/data/catalog';
import type { IQuestion } from '@/data/types';
import { cn } from '@/lib/utils';
const props = defineProps<{ question: IQuestion; selected: number }>();
const emit = defineEmits<{ remove: [] }>();
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const meta = questionMeta(props.question);
</script>

<template>
  <article class="rounded-xl border border-border bg-card px-4 py-4 md:px-5">
    <div class="flex items-center justify-between gap-3">
      <p class="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">{{ meta.tag }} · {{ meta.topicLabel }} · {{ question.level }}</p>
      <button type="button" @click="emit('remove')" class="text-muted-foreground transition-colors hover:text-destructive" aria-label="从错题本移除"><Trash2 class="size-4" /></button>
    </div>
    <p class="mt-2.5 text-sm leading-relaxed text-foreground">{{ question.stem }}</p>
    <div class="mt-3 flex flex-col gap-1.5">
      <div v-for="(option, i) in question.options" :key="i"
        :class="cn('flex items-start gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] leading-relaxed',
          i === question.answer ? 'bg-accent/70 text-accent-foreground' : 'text-muted-foreground',
          i === selected && i !== question.answer ? 'bg-destructive/10 text-foreground' : '')">
        <span class="font-mono">{{ LETTERS[i] }}</span>
        <span class="flex-1">{{ option }}</span>
        <span v-if="i === question.answer" class="text-[10px] font-medium">正确</span>
        <X v-if="i === selected && i !== question.answer" class="size-3.5 text-destructive" />
      </div>
    </div>
    <div class="mt-3 border-t border-border pt-3">
      <p class="text-[10px] tracking-[0.14em] text-muted-foreground">解析</p>
      <p class="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{{ question.explanation }}</p>
    </div>
  </article>
</template>
