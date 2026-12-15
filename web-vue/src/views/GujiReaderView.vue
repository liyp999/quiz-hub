<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { ArrowLeft, ArrowRight, ExternalLink, ListTree, Loader2, ScrollText } from 'lucide-vue-next';
import { fetchGujiBook, fetchGujiChapter, type IGujiDetail } from '@/lib/guji';
import { cn } from '@/lib/utils';

const route = useRoute();
const bookId = computed(() => (route.params.bookId as string) || '');
const detail = ref<IGujiDetail | null>(null);
const index = ref(0);
const paragraphs = ref<string[] | null>(null);
const loadingText = ref(false);
const error = ref('');
const tocOpen = ref(false);
let alive = true;

function posKey(id: string) { return `quiz-hub:guji-pos:${id}`; }
function readPos(id: string): number { try { const raw = localStorage.getItem(posKey(id)); const n = raw ? Number(raw) : 0; return Number.isFinite(n) && n >= 0 ? n : 0; } catch { return 0; } }
function savePos(id: string, idx: number) { try { localStorage.setItem(posKey(id), String(idx)); } catch { /* 隐私模式 */ } }

async function loadBook() {
  alive = true; detail.value = null; error.value = '';
  try {
    const data = await fetchGujiBook(bookId.value);
    if (!alive) return;
    detail.value = data;
    const saved = readPos(bookId.value);
    index.value = saved < data.chapters.length ? saved : 0;
  } catch (e) { if (alive) error.value = e instanceof Error ? e.message : '这本书暂时打不开'; }
}
async function loadChapter() {
  if (!detail.value) return;
  alive = true; loadingText.value = true; paragraphs.value = null;
  try { const data = await fetchGujiChapter(bookId.value, index.value); if (!alive) return; paragraphs.value = data.paragraphs; savePos(bookId.value, index.value); }
  catch (e) { if (alive) error.value = e instanceof Error ? e.message : '这一篇没取到正文'; }
  finally { if (alive) loadingText.value = false; }
}
onMounted(() => loadBook());
onUnmounted(() => { alive = false; });
watch(bookId, () => { detail.value = null; paragraphs.value = null; loadBook(); });
watch(index, () => loadChapter());

function go(next: number) {
  if (!detail.value) return;
  index.value = Math.max(0, Math.min(detail.value.chapters.length - 1, next));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
const chapterTitle = computed(() => detail.value?.chapters[index.value]?.title ?? '');
</script>

<template>
  <div v-if="error && !detail" class="mx-auto max-w-3xl px-5 py-16 text-center md:px-10">
    <p class="text-[15px] text-foreground">{{ error }}</p>
    <RouterLink to="/books" class="mt-4 inline-flex items-center gap-1 text-sm text-primary">回书架 <ArrowRight class="size-4" /></RouterLink>
  </div>
  <div v-else-if="!detail" class="mx-auto flex max-w-3xl items-center justify-center gap-2 px-5 py-24 text-sm text-muted-foreground"><Loader2 class="size-4 animate-spin" />正在打开…</div>
  <div v-else class="mx-auto max-w-5xl px-5 pb-12 md:px-10">
    <div class="flex items-center justify-between gap-3 pr-12 pt-8">
      <RouterLink to="/books" class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft class="size-3.5" />回书架</RouterLink>
      <a :href="detail.url" target="_blank" rel="noreferrer" class="flex items-center gap-1 font-mono text-[10px] tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground">书源原文<ExternalLink class="size-3" /></a>
    </div>
    <header class="mt-5 border-b border-border/60 pb-5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full border border-primary/50 px-2 py-0.5 text-[10.5px] text-primary">{{ detail.section }}</span>
        <span class="font-mono text-[10.5px] text-muted-foreground">{{ detail.tag }}</span>
        <span v-if="detail.marks" class="rounded-full border border-accent/50 px-2 py-0.5 text-[10.5px] text-accent">{{ detail.marks }}</span>
        <span class="font-mono text-[10.5px] text-muted-foreground">{{ detail.chapters.length }} 篇</span>
      </div>
      <h1 class="mt-3 font-serif text-[1.7rem] leading-tight text-foreground md:text-[2.1rem]">{{ detail.title }}</h1>
      <p v-if="detail.author || detail.dynasty" class="mt-1.5 text-[12.5px] text-muted-foreground">{{ [detail.dynasty, detail.author].filter(Boolean).join(' · ') }}</p>
      <p v-if="detail.summary" class="mt-3 max-w-3xl text-[13px] leading-relaxed text-muted-foreground">{{ detail.summary }}</p>
    </header>
    <div class="mt-6 grid items-start gap-6" :class="tocOpen ? 'md:grid-cols-[220px_minmax(0,1fr)]' : 'grid-cols-1'">
      <aside class="md:sticky md:top-6 md:self-start" :class="tocOpen ? 'block' : 'hidden'">
        <div class="flex items-center justify-between gap-2">
          <p class="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">目录 · {{ detail.chapters.length }} 篇</p>
          <button type="button" @click="tocOpen = false" class="rounded-md border border-border/60 px-2 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground">收起</button>
        </div>
        <select :value="index" @change="go(Number(($event.target as HTMLSelectElement).value))" class="mt-2 w-full rounded-md border border-border/70 bg-card/60 px-2 py-1.5 text-[12.5px] text-foreground md:hidden">
          <option v-for="c in detail.chapters" :key="c.idx" :value="c.idx">{{ c.idx + 1 }}. {{ c.title }}</option>
        </select>
        <div class="mt-2 hidden max-h-[70vh] flex-col gap-0.5 overflow-y-auto pr-1 md:flex">
          <button v-for="c in detail.chapters" :key="c.idx" type="button" @click="go(c.idx)"
            :class="cn('rounded-md px-2 py-1.5 text-left text-[12px] leading-snug transition-colors', c.idx === index ? 'bg-primary/12 text-foreground' : 'text-muted-foreground hover:bg-card/60 hover:text-foreground')">
            <span class="mr-1.5 font-mono text-[10px] text-muted-foreground/70">{{ String(c.idx + 1).padStart(2, '0') }}</span>{{ c.title }}
          </button>
        </div>
      </aside>
      <article class="glass w-full self-start rounded-2xl p-6 md:p-8">
        <button v-if="!tocOpen" type="button" @click="tocOpen = true" class="mb-4 flex items-center gap-1 rounded-md border border-border/60 px-2 py-1 text-[11.5px] text-muted-foreground hover:text-foreground"><ListTree class="size-3.5 text-primary" />展开目录 · {{ detail.chapters.length }} 篇</button>
        <h2 class="font-serif text-[1.3rem] leading-snug text-foreground">{{ chapterTitle }}</h2>
        <p class="mt-1 text-[11.5px] text-muted-foreground">{{ detail.title }} 第 {{ index + 1 }} 篇</p>
        <div v-if="paragraphs" class="mt-5 space-y-3 font-serif text-[15.5px] leading-[1.95] text-foreground/90">
          <p v-for="(p, i) in paragraphs" :key="i" class="indent-8">{{ p }}</p>
        </div>
        <p v-else-if="loadingText" class="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 class="size-3.5 animate-spin" />正在取这一篇的正文…</p>
        <p v-else class="mt-6 text-sm text-muted-foreground">{{ error || '这一篇没取到正文，刷新再试。' }}</p>
        <div class="mt-8 flex items-center justify-between border-t border-border/50 pt-4">
          <button type="button" :disabled="index === 0" @click="go(index - 1)" class="flex items-center gap-1 text-[12px] text-muted-foreground disabled:opacity-30"><ArrowLeft class="size-3.5" /> 上一篇</button>
          <span class="font-mono text-[10.5px] text-muted-foreground">{{ index + 1 }} / {{ detail.chapters.length }}</span>
          <button type="button" :disabled="index >= detail.chapters.length - 1" @click="go(index + 1)" class="flex items-center gap-1 text-[12px] text-primary disabled:opacity-30">下一篇 <ArrowRight class="size-3.5" /></button>
        </div>
      </article>
    </div>
    <p class="mt-6 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground/80"><ScrollText class="mt-0.5 size-3 shrink-0" />正文为公版古籍，由公开书源「{{ detail.sourceLabel || '汉典古籍' }}」整理，本站仅作阅读与检索；繁简差异以书源为准。</p>
  </div>
</template>
