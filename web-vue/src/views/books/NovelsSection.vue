<script setup lang="ts">
import { ref, computed } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, BookOpen } from 'lucide-vue-next';
import { NOVEL_KINDS, NOVELS, type NovelKind } from '@/data/novels';
import { findBook } from '@/data/books';
import { cn } from '@/lib/utils';
const kind = ref<NovelKind | ''>('');
const rows = computed(() => kind.value ? NOVELS.filter((n) => n.kind === kind.value) : NOVELS);
</script>

<template>
  <div>
    <div class="glass flex items-start gap-2.5 rounded-xl border-accent/30 p-4">
      <BookOpen class="mt-0.5 size-4 shrink-0 text-accent" />
      <p class="text-[12.5px] leading-relaxed text-muted-foreground">收录站内<strong class="font-medium text-foreground">公版叙事作品</strong>：古典名著、神魔志怪、讽刺与谴责小说、现代短篇。点开直接进入全文阅读器，按章翻页。</p>
    </div>
    <div class="mt-5 flex flex-wrap gap-1.5">
      <button type="button" @click="kind = ''"
        :class="cn('rounded-full border px-3 py-1.5 text-[12.5px] transition-colors', !kind ? 'border-primary/70 bg-primary/12 text-foreground' : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground')">
        全部<span class="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{{ NOVELS.length }}</span>
      </button>
      <button v-for="k in NOVEL_KINDS" :key="k" type="button" @click="kind = k"
        :class="cn('rounded-full border px-3 py-1.5 text-[12.5px] transition-colors', kind === k ? 'border-primary/70 bg-primary/12 text-foreground' : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground')">
        {{ k }}<span class="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{{ NOVELS.filter((n) => n.kind === k).length }}</span>
      </button>
    </div>
    <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <article v-for="novel in rows" :key="novel.id" class="glass flex flex-col overflow-hidden rounded-2xl">
        <div class="relative flex h-28 items-end p-4" :style="{ background: `linear-gradient(135deg, ${novel.accent}33, ${novel.accent}0d)` }">
          <div class="absolute inset-y-0 left-0 w-1" :style="{ backgroundColor: novel.accent }" />
          <span class="font-serif text-[1.05rem] leading-snug text-foreground">{{ findBook(novel.id)?.title }}</span>
        </div>
        <div class="flex flex-1 flex-col p-5">
          <div class="flex flex-wrap items-center gap-2"><span class="rounded-full border border-border/70 px-2 py-0.5 text-[10.5px] text-foreground/80">{{ novel.kind }}</span><span class="font-mono text-[10.5px] text-muted-foreground">{{ novel.origin }}</span></div>
          <p class="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{{ novel.hook }}</p>
          <div class="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-3">
            <span class="font-mono text-[10px] text-muted-foreground">{{ novel.chapters }} 章可读</span>
            <RouterLink :to="`/books/${novel.id}`" class="flex items-center gap-1 text-[11.5px] text-primary/90 hover:text-primary">开始阅读<ArrowRight class="size-3" /></RouterLink>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
