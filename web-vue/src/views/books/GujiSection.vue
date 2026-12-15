<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { RouterLink } from 'vue-router';
import { ArrowRight, BookOpenText, Loader2, RefreshCw, Search, X } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { SECTION_TABS, fetchGujiStats, searchGujiBooks, startGujiSync, type IGujiBook, type IGujiStats } from '@/lib/guji';
import { cn } from '@/lib/utils';
const PAGE_SIZE = 30;
const SECTION_STYLE: Record<string, string> = { 经部: 'border-accent/50 text-accent', 史部: 'border-primary/50 text-primary', 子部: 'border-border text-foreground/70', 集部: 'border-border text-muted-foreground' };
const CATEGORY_TABS = ['全部', '蒙学与声韵', '诗词选本', '文言与史传', '古典小说', '山川与工艺'];
function stamp(ms: number): string { if (!ms) return '尚未同步'; const d = new Date(ms); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }

const auth = useAuthStore();
const stats = ref<IGujiStats | null>(null);
const section = ref('全部');
const category = ref('全部');
const source = ref('全部');
const keyword = ref('');
const query = ref('');
const items = ref<IGujiBook[]>([]);
const total = ref(0);
const loading = ref(false);
const error = ref('');
const syncing = ref(false);
let seq = 0;

let debounceTimer: number | null = null;
watch(keyword, (v) => { if (debounceTimer) window.clearTimeout(debounceTimer); debounceTimer = window.setTimeout(() => (query.value = v.trim()), 350); });
onUnmounted(() => { if (debounceTimer) window.clearTimeout(debounceTimer); });
async function load(offset: number) {
  const ticket = ++seq;
  loading.value = true; error.value = '';
  try {
    const data = await searchGujiBooks({ q: query.value, section: section.value === '全部' ? '' : section.value, category: category.value === '全部' ? '' : category.value, source: source.value === '全部' ? '' : source.value, offset, limit: PAGE_SIZE });
    if (ticket !== seq) return;
    total.value = data.total;
    items.value = offset === 0 ? data.items : [...items.value, ...data.items];
  } catch (e) { if (ticket !== seq) return; error.value = e instanceof Error ? e.message : '书库没打开，稍后再试'; }
  finally { if (ticket === seq) loading.value = false; }
}
watch([query, section, category, source], () => load(0));
onMounted(() => { load(0); fetchGujiStats().then((s) => (stats.value = s)).catch(() => (stats.value = null)); });

async function onSync() {
  syncing.value = true;
  try {
    await startGujiSync();
    const timer = window.setInterval(() => {
      fetchGujiStats().then((s) => { stats.value = s; if (!s.sync.running) { window.clearInterval(timer); syncing.value = false; load(0); } })
        .catch(() => { window.clearInterval(timer); syncing.value = false; });
    }, 2500);
  } catch { syncing.value = false; }
}
const isAdmin = () => auth.user?.role === 'super_admin';
function metaOf(book: IGujiBook) { return [book.dynasty, book.author].filter(Boolean).join(' · '); }
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="glass flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] text-foreground/80"><BookOpenText class="size-3 text-primary" />{{ stats ? `${stats.total} 部可读` : '书库载入中' }}</span>
      <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-muted-foreground">更新于 {{ stamp(stats?.lastSync ?? 0) }}</span>
      <span class="glass rounded-full px-3 py-1 font-mono text-[11px] text-muted-foreground">书源 · {{ stats ? stats.sources.map((s) => s.label).join(' + ') : '载入中' }}</span>
      <button v-if="isAdmin()" type="button" @click="onSync" :disabled="syncing"
        class="flex items-center gap-1 rounded-full border border-border/70 px-3 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-60">
        <RefreshCw :class="cn('size-3', syncing && 'animate-spin')" />{{ syncing ? '同步中…' : '补书' }}
      </button>
    </div>
    <div class="mt-4 flex flex-wrap items-center gap-2">
      <div class="relative flex-1 sm:max-w-xs">
        <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input v-model="keyword" placeholder="搜书名、作者或简介"
          class="w-full rounded-lg border border-border/70 bg-card/50 py-1.5 pl-8 pr-8 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 focus:border-primary/60 focus:outline-none" />
        <button v-if="keyword" type="button" @click="keyword = ''" aria-label="清空搜索" class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X class="size-3.5" /></button>
      </div>
      <span class="font-mono text-[11px] text-muted-foreground">{{ loading && !items.length ? '检索中…' : `命中 ${total} 部` }}</span>
    </div>
    <div class="mt-3 flex flex-wrap gap-1.5">
      <button v-for="s in SECTION_TABS" :key="s" type="button" @click="section = s"
        :class="cn('rounded-full border px-3 py-1 text-[12px] transition-colors', section === s ? 'border-primary/70 bg-primary/12 text-foreground' : 'border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground')">
        {{ s }}<span v-if="s === '全部' ? stats?.total : stats?.bySection[s]" class="ml-1.5 font-mono text-[10px] text-muted-foreground/80">{{ s === '全部' ? stats?.total : stats?.bySection[s] }}</span>
      </button>
    </div>
    <div class="mt-2 flex flex-wrap gap-1.5">
      <button v-for="c in CATEGORY_TABS" :key="c" type="button" @click="category = c"
        :class="cn('rounded-full px-2.5 py-1 text-[11.5px] transition-colors', category === c ? 'bg-card/70 text-foreground ring-1 ring-primary/40' : 'text-muted-foreground hover:text-foreground')">{{ c }}</button>
    </div>
    <div v-if="stats && stats.sources.length > 1" class="mt-2 flex flex-wrap items-center gap-1.5">
      <span class="mr-1 font-mono text-[10.5px] text-muted-foreground">书源</span>
      <button v-for="s in [{ name: '全部', label: '全部', count: stats.total }, ...stats.sources.map((x) => ({ name: x.name, label: x.label, count: x.bookCount }))]" :key="s.name" type="button" @click="source = s.name"
        :class="cn('rounded-full px-2.5 py-1 text-[11.5px] transition-colors', source === s.name ? 'bg-card/70 text-foreground ring-1 ring-primary/40' : 'text-muted-foreground hover:text-foreground')">{{ s.label }}<span class="ml-1 font-mono text-[10px] text-muted-foreground/70">{{ s.count }}</span></button>
    </div>
    <p v-if="error" class="mt-6 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">{{ error }}</p>
    <template v-else>
      <div class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink v-for="book in items" :key="book.id" :to="`/books/guji/${book.id}`" class="glass group flex flex-col rounded-2xl p-4 transition-colors hover:border-primary/45">
          <div class="flex items-start justify-between gap-2">
            <p class="text-[14.5px] leading-snug text-foreground">{{ book.title }}</p>
            <span class="shrink-0 rounded-full border px-1.5 py-0.5 text-[10px]" :class="SECTION_STYLE[book.section] ?? 'border-border text-muted-foreground'">{{ book.section }}</span>
          </div>
          <p class="mt-1 font-mono text-[10.5px] text-muted-foreground">{{ metaOf(book) || book.tag }}{{ book.chapterCount ? ` · ${book.chapterCount} 篇` : '' }}{{ stats?.sources[0]?.name && book.source !== stats.sources[0].name ? ` · ${book.sourceLabel}` : '' }}</p>
          <p class="mt-2 overflow-hidden text-[12px] leading-[1.6] text-muted-foreground" style="display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical">{{ book.summary || '暂无简介，点开直接读。' }}</p>
          <div class="mt-auto flex items-center justify-between pt-3"><span class="font-mono text-[10px] text-muted-foreground/70">{{ book.category }}</span><span class="flex items-center gap-1 text-[11.5px] text-primary/90 group-hover:text-primary">去读<ArrowRight class="size-3" /></span></div>
        </RouterLink>
      </div>
      <p v-if="!items.length && !loading" class="mt-8 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">这个范围里还没有书，换个关键词试试。</p>
      <div v-if="items.length < total" class="mt-5 flex justify-center">
        <button type="button" @click="load(items.length)" :disabled="loading" class="flex items-center gap-1.5 rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-60">
          <Loader2 v-if="loading" class="size-3.5 animate-spin" />{{ loading ? '加载中…' : `再看 ${Math.min(PAGE_SIZE, total - items.length)} 部` }}
        </button>
      </div>
    </template>
    <p class="mt-8 text-[11px] leading-relaxed text-muted-foreground/80">古籍正文取自{{ stats ? stats.sources.map((s) => `「${s.label}」`).join('、') : '公开书源' }}的公版整理本，繁体已转简体；不同书源的同名书会自动关联，主源抓不到时可从其它书源续读。书源更新后书目会自动补齐。</p>
  </div>
</template>
