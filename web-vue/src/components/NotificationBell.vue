<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { Bell, CheckCheck, Heart, MessageCircle } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';
import {
  fetchUnreadCount, fetchNotifications, markAllNotificationsRead, markNotificationRead,
  type INotification,
} from '@/lib/notifications';

const POLL_MS = 15_000;
const auth = useAuthStore();
const router = useRouter();
const unread = ref(0);
const items = ref<INotification[]>([]);
const open = ref(false);
const wrapRef = ref<HTMLElement | null>(null);

function timeLabel(at: number): string {
  const diff = Date.now() - at;
  const minute = 60 * 1000;
  if (diff < minute) return '刚刚';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} 小时前`;
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(at));
}

async function refresh() {
  if (!auth.user || document.hidden) return;
  try {
    unread.value = await fetchUnreadCount();
    if (open.value) items.value = await fetchNotifications();
  } catch { /* 保留上次结果 */ }
}

let timer: number | null = null;
watch(() => auth.user, (u) => {
  if (!u) {
    unread.value = 0; items.value = []; open.value = false;
  }
}, { immediate: true });
onMounted(() => { void refresh(); timer = window.setInterval(() => void refresh(), POLL_MS); });
onUnmounted(() => { if (timer) window.clearInterval(timer); });

function onDown(e: MouseEvent) {
  if (open.value && wrapRef.value && !wrapRef.value.contains(e.target as Node)) open.value = false;
}
onMounted(() => document.addEventListener('mousedown', onDown));
onUnmounted(() => document.removeEventListener('mousedown', onDown));

async function toggleOpen() {
  open.value = !open.value;
  if (open.value) {
    try { items.value = await fetchNotifications(); } catch { /* 离线保留 */ }
  }
}
async function markRead() {
  try {
    await markAllNotificationsRead();
    unread.value = 0;
    items.value = items.value.map((i) => ({ ...i, read: true }));
  } catch { /* 忽略 */ }
}
async function openItem(item: INotification) {
  open.value = false;
  if (!item.read) {
    try {
      const left = await markNotificationRead(item.id);
      unread.value = left;
      items.value = items.value.map((n) => (n.id === item.id ? { ...n, read: true } : n));
    } catch { /* 忽略 */ }
  }
  if (item.postId !== 'demo') {
    try {
      sessionStorage.setItem('quiz-hub:focus-post', JSON.stringify({ id: item.postId, reply: item.type === 'reply' }));
    } catch { /* 隐私模式 */ }
    window.dispatchEvent(new Event('quiz-hub:focus-post'));
  }
  router.push('/community');
}
</script>

<template>
  <div v-if="auth.user" ref="wrapRef" class="fixed bottom-[132px] right-4 z-50 md:bottom-auto md:right-6 md:top-6">
    <button type="button" @click="toggleOpen" aria-label="站内提醒"
      :class="cn('relative grid size-10 place-items-center rounded-full border bg-card/90 text-foreground shadow-sm backdrop-blur transition-colors',
        open ? 'border-primary' : 'border-border hover:border-primary')">
      <Bell class="size-[18px]" />
      <span v-if="unread > 0" class="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-destructive px-1 text-[10px] font-medium leading-[18px] text-destructive-foreground shadow">
        {{ unread > 99 ? '99+' : unread }}
      </span>
    </button>
    <div v-if="open" class="glass absolute bottom-12 right-0 w-[min(88vw,350px)] rounded-xl border border-border p-2 shadow-2xl md:bottom-auto md:top-12">
      <div class="flex items-center justify-between px-2 pb-2 pt-1">
        <div>
          <p class="text-sm font-medium text-foreground">站内提醒</p>
          <p class="font-mono text-[10px] tracking-wider text-muted-foreground">{{ unread > 0 ? `${unread} 条未读` : '暂无未读' }}</p>
        </div>
        <button type="button" @click="markRead" :disabled="unread === 0"
          class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:opacity-40">
          <CheckCheck class="size-3.5" />全部已读
        </button>
      </div>
      <div class="max-h-[min(60vh,380px)] overflow-y-auto rounded-lg border border-border/60">
        <p v-if="items.length === 0" class="px-3 py-10 text-center text-xs text-muted-foreground">还没有提醒。别人回复或点赞你的帖子后会出现在这里。</p>
        <ul v-else class="divide-y divide-border/60">
          <li v-for="item in items" :key="item.id">
            <button type="button" @click="openItem(item)" class="flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-card/70">
              <span class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <Heart v-if="item.type === 'like'" class="size-3.5" /><MessageCircle v-else class="size-3.5" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-xs text-foreground"><span class="font-medium">{{ item.actorName }}</span>{{ item.type === 'like' ? ' 赞了你的帖子' : ' 回复了你的帖子' }}</span>
                <span class="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{{ item.excerpt }}</span>
                <span class="mt-1 block font-mono text-[10px] text-muted-foreground">{{ timeLabel(item.at) }}</span>
              </span>
              <span v-if="!item.read" class="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
            </button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
