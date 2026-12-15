<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, BookMarked, BookOpenText, Layers, LibraryBig, ScrollText, Sparkles } from 'lucide-vue-next';
import { STAGES, gradeName, subjectMeta } from '@/data/catalog';
import type { StageId } from '@/data/catalog';
import { BOOKS, CATEGORIES, TEXTBOOKS, KIND_ORDER } from '@/data/books';
import { COMIC_SOURCES } from '@/data/comics';
import { NOVELS } from '@/data/novels';
import { fetchGujiStats } from '@/lib/guji';
import { cn } from '@/lib/utils';
import ComicsSection from './books/ComicsSection.vue';
import GujiSection from './books/GujiSection.vue';
import NovelsSection from './books/NovelsSection.vue';

const KIND_STYLE: Record<string, string> = { 名著: 'border-accent/60 text-accent', 读物: 'border-primary/50 text-primary' };
type Tab = 'books' | 'guji' | 'comics' | 'novels';
const TABS: Array<{ id: Tab; label: string; icon: any; hint: string }> = [
  { id: 'books', label: '图书', icon: LibraryBig, hint: '公版全文 · 点开就读' },
  { id: 'guji', label: '古籍', icon: BookOpenText, hint: '全库书目 · 按章阅读' },
  { id: 'comics', label: '漫画', icon: Sparkles, hint: '正版平台 · 外链阅读' },
  { id: 'novels', label: '小说', icon: ScrollText, hint: '叙事作品 · 按章翻页' },
];
const TAB_IDS: Tab[] = ['books', 'guji', 'comics', 'novels'];
const fromUrl = (new URLSearchParams(window.location.search).get('tab') ?? '') as Tab;
const tab = ref<Tab>(TAB_IDS.includes(fromUrl) ? fromUrl : 'books');
function setTab(next: Tab) { tab.value = next; const url = new URL(window.location.href); url.searchParams.set('tab', next); window.history.replaceState({}, '', url); }
const category = ref('');
const gujiTotal = ref(0);
onMounted(() => { fetchGujiStats().then((s) => (gujiTotal.value = s.total)).catch(() => (gujiTotal.value = 0)); });

const rows = computed(() => category.value ? BOOKS.filter((b) => b.category === category.value) : BOOKS);
const sorted = computed(() => [...rows.value].sort((a, b) => {
  const ca = CATEGORIES.indexOf(a.category ?? CATEGORIES[0]);
  const cb = CATEGORIES.indexOf(b.category ?? CATEGORIES[0]);
  return ca - cb || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
}));
const intro = computed(() => ({
  books: ['想读哪本就点开，', '直接翻页就读', '不分学段、不分科目，只按体裁归类：蒙学、诗词、现代文学、古典小说、文言史传、山川工艺。每一本都是公版全文，点开就是阅读器。'],
  guji: ['经史子集都在，', '按章慢慢读', '接公开书源的全库书目：经、史、子、集四部上千部公版古籍，可搜可筛，点开按篇阅读；书源有更新时会自动补进书架。'],
  comics: ['换个口味，', '去正版平台看漫画', '站内不转载漫画正文，整理国内与海外正版平台的官方入口，点击在新标签页打开。免费范围以各平台页面为准。'],
  novels: ['故事在这里，', '一部部接着读', '从古典名著到现代短篇，收录站内公版叙事作品。按题材筛选，点开直接进入全文阅读器，按章翻页。'],
}[tab.value]));
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 pb-10 md:px-10">
    <section class="relative -mx-5 overflow-hidden px-5 pb-8 pt-9 md:-mx-10 md:px-10 md:pt-12">
      <div class="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_srgb,var(--primary)_10%,transparent),transparent_70%)]" />
      <div class="pointer-events-none absolute inset-x-8 top-0 h-px hairline-glow" />
      <p class="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-foreground/80"><span class="size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />SHELF · 课外读物</p>
      <h1 class="mt-4 text-[1.85rem] leading-[1.2] text-foreground md:text-[2.6rem]">{{ intro[0] }}<br /><span class="text-aurora">{{ intro[1] }}</span></h1>
      <p class="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">{{ intro[2] }}</p>
      <div class="mt-5 flex flex-wrap items-center gap-2">
        <template v-if="tab === 'books'">
          <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><LibraryBig class="size-3 text-primary" />{{ BOOKS.length }} 本可读</span>
          <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><Layers class="size-3 text-primary" />{{ CATEGORIES.length }} 类体裁</span>
          <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">另 {{ TEXTBOOKS.length }} 本官方课本</span>
        </template>
        <template v-else-if="tab === 'guji'">
          <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><BookOpenText class="size-3 text-primary" />{{ gujiTotal ? `${gujiTotal} 部古籍` : '全库书目' }}</span>
          <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">经 · 史 · 子 · 集</span>
        </template>
        <template v-else-if="tab === 'comics'">
          <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><Sparkles class="size-3 text-primary" />{{ COMIC_SOURCES.length }} 个正版平台</span>
          <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">国内 / 海外 · 多语言</span>
        </template>
        <template v-else>
          <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><ScrollText class="size-3 text-primary" />{{ NOVELS.length }} 部叙事作品</span>
          <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80">全文可读 · 按章翻页</span>
        </template>
      </div>
    </section>

    <div class="mt-2 flex gap-1.5 border-b border-border/60 pb-0">
      <button v-for="t in TABS" :key="t.id" type="button" @click="setTab(t.id)"
        :class="cn('relative flex items-center gap-2 px-4 py-2.5 text-[13.5px] transition-colors', tab === t.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')">
        <component :is="t.icon" :class="cn('size-4', tab === t.id ? 'text-primary' : '')" />
        <span class="font-medium">{{ t.label }}</span>
        <span class="hidden font-mono text-[10px] text-muted-foreground/70 sm:inline">{{ t.hint }}</span>
        <span v-if="tab === t.id" class="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />
      </button>
    </div>

    <div v-if="tab === 'books'" class="pt-6">
      <div class="flex flex-wrap gap-1.5">
        <button type="button" @click="category = ''"
          :class="cn('rounded-full border px-3 py-1.5 text-[12.5px] transition-colors', !category ? 'border-primary/70 bg-primary/12 text-foreground' : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground')">
          全部<span class="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{{ BOOKS.length }}</span>
        </button>
        <button v-for="c in CATEGORIES" :key="c" type="button" @click="category = c"
          :class="cn('rounded-full border px-3 py-1.5 text-[12.5px] transition-colors', category === c ? 'border-primary/70 bg-primary/12 text-foreground' : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground')">
          {{ c }}<span class="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{{ BOOKS.filter((b) => b.category === c).length }}</span>
        </button>
      </div>
      <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article v-for="book in sorted" :key="book.id" class="glass flex flex-col rounded-2xl p-5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-2.5">
              <div class="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md bg-primary/12 text-primary"><BookMarked class="size-4" /></div>
              <div><p class="text-[15px] leading-snug text-foreground">{{ book.title }}</p><p class="mt-1 text-[11px] text-muted-foreground">{{ book.publisher }}</p></div>
            </div>
            <span class="shrink-0 rounded-full border px-2 py-0.5 text-[10.5px]" :class="KIND_STYLE[book.kind] ?? 'border-border text-muted-foreground'">{{ book.kind }}</span>
          </div>
          <p class="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{{ book.summary }}</p>
          <div class="mt-3 flex flex-wrap gap-1.5"><span v-for="ch in book.chapters.slice(0, 4)" :key="ch" class="rounded-md bg-card/60 px-2 py-1 text-[11.5px] text-foreground/80">{{ ch }}</span></div>
          <div class="mt-auto flex items-center justify-between gap-2 border-t border-border/50 pt-3">
            <span class="font-mono text-[10px] text-muted-foreground">{{ book.category }}</span>
            <RouterLink :to="`/books/${book.id}`" class="flex items-center gap-1 text-[11.5px] text-primary/90 hover:text-primary">打开阅读<ArrowRight class="size-3" /></RouterLink>
          </div>
        </article>
      </div>
      <p v-if="!sorted.length" class="mt-8 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">这一类还没有收录书目。</p>
      <section class="mt-10">
        <p class="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">官方课本</p>
        <p class="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">教材正文受版权保护，不在站内收录。按学段与科目到官方平台免费在线阅读。</p>
        <div class="mt-4 space-y-4">
          <div v-for="stage in STAGES" :key="stage.id" class="glass rounded-xl p-4">
            <template v-if="TEXTBOOKS.filter((b) => b.stage === stage.id).length">
              <p class="text-[13px] text-foreground">{{ stage.name }}</p>
              <div class="mt-2 divide-y divide-border/40">
                <div v-for="book in TEXTBOOKS.filter((b) => b.stage === stage.id)" :key="book.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span class="font-mono text-[10.5px] text-muted-foreground">{{ subjectMeta(stage.id as StageId, book.subject)?.name }}</span>
                  <span class="text-[12.5px] text-foreground">{{ book.title }}</span>
                  <span class="font-mono text-[10.5px] text-muted-foreground">{{ book.grades.map((g) => gradeName(stage.id as StageId, book.subject, g)).join(' / ') }}</span>
                  <a href="https://basic.smartedu.cn/tchMaterial" target="_blank" rel="noreferrer" class="ml-auto flex items-center gap-1 text-[11.5px] text-primary hover:underline">去平台读 <ArrowRight class="size-3" /></a>
                </div>
              </div>
            </template>
          </div>
        </div>
      </section>
    </div>
    <div v-else-if="tab === 'guji'" class="pt-6"><GujiSection /></div>
    <div v-else-if="tab === 'comics'" class="pt-6"><ComicsSection /></div>
    <div v-else class="pt-6"><NovelsSection /></div>
  </div>
</template>
