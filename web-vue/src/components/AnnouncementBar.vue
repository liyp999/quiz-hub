<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { Megaphone, X } from 'lucide-vue-next';
import { apiGet } from '@/lib/api';

interface Announcement { id: string; title: string; body: string; level: 'info' | 'important' | 'urgent'; pinned: number; at: number }
const DISMISS_KEY = 'quiz-hub:dismissed-announcements';
const LEVEL_STYLE: Record<string, string> = { info: 'border-l-primary', important: 'border-l-warning', urgent: 'border-l-destructive' };
function readDismissed(): string[] { try { const raw = localStorage.getItem(DISMISS_KEY); return raw ? JSON.parse(raw) : []; } catch { return []; } }

const items = ref<Announcement[]>([]);
const dismissed = ref<string[]>(readDismissed());
const expanded = ref<string | null>(null);
const visible = computed(() => items.value.filter((i) => !dismissed.value.includes(i.id)));
onMounted(() => {
  apiGet<{ announcements: Announcement[] }>('/announcements').then((d) => (items.value = d.announcements ?? [])).catch(() => undefined);
});
function dismiss(id: string) {
  const next = [...dismissed.value, id].slice(-50);
  dismissed.value = next;
  try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* 隐私模式 */ }
}
</script>

<template>
  <div v-if="visible.length" class="mb-4 space-y-2">
    <div v-for="item in visible" :key="item.id"
      class="rounded-r-md border border-border border-l-2 bg-card px-3 py-2"
      :class="LEVEL_STYLE[item.level] ?? 'border-l-primary'">
      <div class="flex items-start gap-2">
        <Megaphone class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
        <button type="button" @click="expanded = expanded === item.id ? null : item.id" class="min-w-0 flex-1 text-left">
          <span class="text-[13px] text-foreground">{{ item.title }}</span>
          <span class="ml-2 text-[12px] text-muted-foreground" :class="expanded === item.id ? '' : 'line-clamp-1'">{{ item.body }}</span>
        </button>
        <button type="button" @click="dismiss(item.id)" aria-label="关闭公告" class="grid size-6 shrink-0 place-items-center rounded text-muted-foreground transition-colors hover:text-foreground">
          <X class="size-3.5" />
        </button>
      </div>
      <p v-if="expanded === item.id" class="mt-1.5 whitespace-pre-wrap pl-5 text-[12px] leading-relaxed text-muted-foreground">{{ item.body }}</p>
    </div>
  </div>
</template>
