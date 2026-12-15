<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, ListTree, ShieldAlert } from 'lucide-vue-next';
import { STAGES } from '@/data/catalog';
import { findBook, accessOf } from '@/data/books';
import { OFFICIAL_READERS, TEXT_LOADERS, chapterTitlesOf, loadChapter } from '@/data/book-texts';
import { cn } from '@/lib/utils';

const route = useRoute();
const book = computed(() => findBook(route.params.bookId as string));
const loader = computed(() => book.value ? TEXT_LOADERS[book.value.id] : undefined);
const fileTitles = computed(() => book.value ? chapterTitlesOf(book.value.id) : null);
const text = ref<any>(null);
const index = ref(0);
const error = ref(false);
const pages = ref<Record<string, string[]>>({});
const tocOpen = ref(false);
const pageKey = computed(() => `${book.value?.id}#${index.value}`);
let alive = true;

async function loadText() {
  text.value = null; error.value = false;
  if (!loader.value) return;
  try { const mod = await loader.value(); if (alive) text.value = mod.default; }
  catch { if (alive) error.value = true; }
}
async function loadPage() {
  if (!book.value || loader.value || !fileTitles.value) return;
  try { const paras = await loadChapter(book.value.id, index.value); if (alive) pages.value = { ...pages.value, [pageKey.value]: paras }; }
  catch { if (alive) error.value = true; }
}
onMounted(() => { alive = true; loadText(); loadPage(); });
onUnmounted(() => { alive = false; });
watch(() => book.value?.id, () => { index.value = 0; pages.value = {}; text.value = null; loadText(); loadPage(); });
watch(index, () => loadPage());

const access = computed(() => book.value ? accessOf(book.value) : null);
const titles = computed(() => text.value ? text.value.chapters.map((c: any) => c.title) : (fileTitles.value ?? []));
const inlineChapter = computed(() => text.value?.chapters[index.value]);
const paragraphs = computed(() => inlineChapter.value?.paragraphs ?? pages.value[pageKey.value]);
const hasText = computed(() => access.value === 'full' && titles.value.length > 0);
const practice = computed(() => book.value?.kind === '教材' ? `/practice?stage=${book.value.stage}&subject=${book.value.subject}${book.value.grades.length === 1 ? `&grade=${book.value.grades[0]}` : ''}` : null);
</script>

<template>
  <div v-if="!book" class="mx-auto max-w-3xl px-5 py-16 text-center md:px-10">
    <p class="text-lg text-foreground">这本书不在书架里</p>
    <RouterLink to="/books" class="mt-4 inline-flex items-center gap-1 text-sm text-primary">回书架 <ArrowRight class="size-4" /></RouterLink>
  </div>
  <div v-else class="mx-auto max-w-5xl px-5 pb-8 md:px-10">
    <div class="flex items-center justify-between gap-3 pt-8">
      <RouterLink to="/books" class="flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft class="size-3.5" />回书架</RouterLink>
      <span class="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">{{ book?.category ?? STAGES.find((s) => s.id === book?.stage)?.name }}</span>
    </div>
    <header class="mt-5 border-b border-border/60 pb-6">
      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-full border border-primary/50 px-2 py-0.5 text-[10.5px] text-primary">{{ book.kind }}</span>
        <span class="font-mono text-[10.5px] text-muted-foreground">{{ book.publisher }}</span>
        <span v-if="access === 'full'" class="rounded-full border border-accent/50 px-2 py-0.5 text-[10.5px] text-accent">全文可读</span>
      </div>
      <h1 class="mt-3 text-[1.7rem] leading-tight text-foreground md:text-[2.1rem]">{{ book.title }}</h1>
      <p class="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{{ book.summary }}</p>
      <div class="mt-4 flex flex-wrap items-center gap-2 text-[11.5px] text-muted-foreground"><span>{{ book.category }}</span><span class="text-border">·</span><span>{{ titles.length }} 篇</span></div>
    </header>

    <div v-if="hasText" class="mt-6 grid items-start gap-6" :class="tocOpen ? 'md:grid-cols-[230px_minmax(0,1fr)]' : 'grid-cols-1'">
      <aside class="md:sticky md:top-6 md:self-start" :class="tocOpen ? 'block' : 'hidden'">
        <div class="flex items-center justify-between gap-2">
          <p class="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">目录 · {{ titles.length }} 篇</p>
          <button type="button" @click="tocOpen = false" class="rounded-md border border-border/60 px-2 py-0.5 text-[10.5px] text-muted-foreground hover:text-foreground">收起</button>
        </div>
        <select :value="index" @change="index = Number(($event.target as HTMLSelectElement).value)" class="mt-2 w-full rounded-md border border-border/70 bg-card/60 px-2 py-1.5 text-[12.5px] text-foreground md:hidden">
          <option v-for="(t, i) in titles" :key="`${t}-${i}`" :value="i">{{ i + 1 }}. {{ t }}</option>
        </select>
        <div class="mt-2 hidden flex-col gap-0.5 md:flex">
          <button v-for="(t, i) in titles" :key="`${t}-${i}`" type="button" @click="index = i"
            :class="cn('rounded-md px-2 py-1.5 text-left text-[12px] leading-snug transition-colors', i === index ? 'bg-primary/12 text-foreground' : 'text-muted-foreground hover:bg-card/60 hover:text-foreground')">
            <span class="mr-1.5 font-mono text-[10px] text-muted-foreground/70">{{ String(i + 1).padStart(2, '0') }}</span>{{ t }}
          </button>
        </div>
      </aside>
      <article class="glass w-full self-start rounded-2xl p-6 md:p-8">
        <button v-if="!tocOpen" type="button" @click="tocOpen = true" class="mb-4 flex items-center gap-1 rounded-md border border-border/60 px-2 py-1 text-[11.5px] text-muted-foreground hover:text-foreground"><ListTree class="size-3.5 text-primary" />展开目录 · {{ titles.length }} 篇</button>
        <h2 class="font-serif text-[1.35rem] leading-snug text-foreground">{{ titles[index] }}</h2>
        <p class="mt-1 text-[11.5px] text-muted-foreground">{{ inlineChapter?.author ? `${inlineChapter.author} · ` : '' }}{{ book.title }} 第 {{ index + 1 }} 篇</p>
        <div v-if="paragraphs" class="mt-5 space-y-3 font-serif text-[15.5px] leading-[1.95] text-foreground/90">
          <p v-for="(p, i) in paragraphs" :key="i" class="indent-8">{{ p }}</p>
        </div>
        <p v-else-if="error" class="mt-6 text-sm text-muted-foreground">这一章没取到正文，刷新页面再试。</p>
        <p v-else class="mt-6 text-sm text-muted-foreground">正文加载中…</p>
        <div class="mt-8 flex items-center justify-between border-t border-border/50 pt-4">
          <button type="button" :disabled="index === 0" @click="index = Math.max(0, index - 1)" class="flex items-center gap-1 text-[12px] text-muted-foreground disabled:opacity-30"><ArrowLeft class="size-3.5" /> 上一篇</button>
          <span class="font-mono text-[10.5px] text-muted-foreground">{{ index + 1 }} / {{ titles.length }}</span>
          <button type="button" :disabled="index >= titles.length - 1" @click="index = Math.min(titles.length - 1, index + 1)" class="flex items-center gap-1 text-[12px] text-primary disabled:opacity-30">下一篇 <ArrowRight class="size-3.5" /></button>
        </div>
      </article>
    </div>

    <section v-if="access === 'official'" class="mt-6">
      <p class="flex items-center gap-2 text-[13px] text-foreground"><ShieldAlert class="size-4 text-accent" />教材正文由出版方授权，在官方平台免费在线阅读</p>
      <p class="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">按「学段 + 学科 + 年级」在官方平台检索对应册次即可翻页阅读；本页同时保留这本书的知识点目录与练习入口。</p>
      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        <a v-for="r in OFFICIAL_READERS" :key="r.url" :href="r.url" target="_blank" rel="noreferrer" class="glass flex flex-col rounded-xl p-4 transition-colors hover:border-primary/50">
          <span class="flex items-center gap-1.5 text-[13px] text-foreground"><BookOpen class="size-3.5 text-primary" />{{ r.name }}<ExternalLink class="ml-auto size-3 text-muted-foreground" /></span>
          <span class="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">{{ r.desc }}</span>
        </a>
      </div>
    </section>

    <section v-if="access !== 'full'" class="mt-6">
      <div class="glass rounded-xl p-5">
        <p class="font-mono text-[10px] tracking-[0.14em] text-muted-foreground">知识点目录</p>
        <div class="mt-2 flex flex-wrap gap-1.5"><span v-for="ch in book.chapters" :key="ch" class="rounded-md bg-card/60 px-2 py-1 text-[11.5px] text-foreground/80">{{ ch }}</span></div>
        <RouterLink v-if="practice" :to="practice" class="mt-4 inline-flex items-center gap-1 text-[12px] text-primary hover:underline">按这本书的范围练题 <ArrowRight class="size-3.5" /></RouterLink>
      </div>
    </section>
  </div>
</template>
