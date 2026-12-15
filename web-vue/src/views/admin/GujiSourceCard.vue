<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { RefreshCw, Zap } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import { fetchGujiStats, startGujiPrewarm, startGujiSync, type IGujiStats } from '@/lib/guji';
import { cn } from '@/lib/utils';

function stamp(ms: number): string {
  if (!ms) return '尚未运行';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 运维页的「古籍书源」卡片：看各书源规模、关联与预热进度，必要时手动补一次。 */
const stats = ref<IGujiStats | null>(null);
const busy = ref<'sync' | 'prewarm' | null>(null);
let timer: number | null = null;

function load() {
  fetchGujiStats()
    .then((s) => {
      stats.value = s;
      if (!s.sync.running && !s.prewarm?.running && timer) {
        window.clearInterval(timer);
        timer = null;
        busy.value = null;
      }
    })
    .catch(() => { stats.value = null; });
}

async function run(kind: 'sync' | 'prewarm') {
  busy.value = kind;
  try {
    if (kind === 'sync') await startGujiSync();
    else await startGujiPrewarm();
    if (!timer) timer = window.setInterval(load, 2500);
  } catch {
    busy.value = null;
  }
}

onMounted(() => load());
onUnmounted(() => { if (timer) window.clearInterval(timer); });

const syncing = () => Boolean(stats.value?.sync.running);
const prewarming = () => Boolean(stats.value?.prewarm?.running);
</script>

<template>
  <section>
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="text-[13px] font-medium">古籍书源</h2>
      <Button size="sm" variant="outline" class="ml-auto h-7 text-[11px]" :disabled="!!busy || syncing()" @click="run('sync')">
        <RefreshCw :class="cn('mr-1 size-3', (busy === 'sync' || syncing()) && 'animate-spin')" />
        {{ syncing() ? '同步中' : '同步书目' }}
      </Button>
      <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="!!busy || prewarming()" @click="run('prewarm')">
        <Zap :class="cn('mr-1 size-3', (busy === 'prewarm' || prewarming()) && 'animate-pulse')" />
        {{ prewarming() ? '预热中' : '批量预热' }}
      </Button>
    </div>
    <p class="mt-0.5 text-[11px] text-muted-foreground">
      各书源每天自动核对一次书目；同名书自动关联，主源抓不到正文时按顺序回落到其它书源。
      常读经典与按经史子集均衡挑选的书目由后台预热目录与首篇，点开即读，不必等网络。
    </p>

    <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div class="rounded-lg border border-card-border px-3 py-2">
        <p class="text-[10.5px] text-muted-foreground">书源</p>
        <p class="mt-0.5 font-mono text-[12px] text-foreground">{{ stats ? `${stats.sources.length} 个` : '—' }}</p>
      </div>
      <div class="rounded-lg border border-card-border px-3 py-2">
        <p class="text-[10.5px] text-muted-foreground">书目</p>
        <p class="mt-0.5 font-mono text-[12px] text-foreground">{{ stats ? `${stats.total} 部` : '—' }}</p>
      </div>
      <div class="rounded-lg border border-card-border px-3 py-2">
        <p class="text-[10.5px] text-muted-foreground">跨源关联</p>
        <p class="mt-0.5 font-mono text-[12px] text-foreground">{{ stats ? `${stats.linked} 部` : '—' }}</p>
      </div>
      <div class="rounded-lg border border-card-border px-3 py-2">
        <p class="text-[10.5px] text-muted-foreground">已缓存章节</p>
        <p class="mt-0.5 font-mono text-[12px] text-foreground">{{ stats ? `${stats.chaptersCached} 篇` : '—' }}</p>
      </div>
    </div>

    <div v-if="stats" class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      <span v-for="s in stats.sources" :key="s.name" class="font-mono">
        {{ s.label }} {{ s.bookCount }} 部 · {{ stamp(s.lastSync) }}
      </span>
    </div>

    <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      <span>上次预热 {{ stamp(stats?.lastPrewarm ?? 0) }}</span>
      <span v-if="syncing() && stats?.sync" class="font-mono">同步 {{ stats.sync.done }}/{{ stats.sync.total }}</span>
      <span v-if="prewarming() && stats?.prewarm" class="font-mono">
        预热 {{ stats.prewarm.done }}/{{ stats.prewarm.total }}{{ stats.prewarm.current ? ` · ${stats.prewarm.current}` : '' }}
      </span>
      <span v-if="stats?.sync.error" class="text-destructive">{{ stats.sync.error }}</span>
      <span v-if="stats?.prewarm?.error" class="text-destructive">{{ stats.prewarm.error }}</span>
    </div>
  </section>
</template>
