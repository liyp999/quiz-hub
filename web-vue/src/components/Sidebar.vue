<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';
import { computed } from 'vue';
import { AudioLines, BookOpenCheck, LibraryBig, MessagesSquare, NotebookPen, Pause, Play, UserRound } from 'lucide-vue-next';
import StudyClock from './StudyClock.vue';
import { cn } from '@/lib/utils';
import { usePlayerStore } from '@/stores/player';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const player = usePlayerStore();
const auth = useAuthStore();
const NAV = [
  { path: '/', label: '题库', hint: '选学段 · 挑科目', icon: BookOpenCheck },
  { path: '/books', label: '课外读物', hint: '公版全文 · 点开就读', icon: LibraryBig },
  { path: '/review', label: '错题本', hint: '错过的再走一遍', icon: NotebookPen },
  { path: '/community', label: '交流区', hint: '聊方法 · 换经验', icon: MessagesSquare },
  { path: '/music', label: '电台', hint: '做题时放点声音', icon: AudioLines },
  { path: '/account', label: '我的', hint: '账号与登录方式', icon: UserRound },
];
const isActive = (path: string) => path === '/' ? route.path === '/' : route.path.startsWith(path);
const initial = computed(() => auth.user ? auth.user.nickname.slice(0, 1) : '客');
</script>

<template>
  <aside class="glass fixed left-0 top-0 bottom-[72px] z-30 hidden w-[248px] flex-col overflow-hidden rounded-none border-y-0 border-l-0 px-5 py-6 md:flex">
    <div class="flex shrink-0 items-center gap-3">
      <div class="relative grid size-10 place-items-center rounded-md bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
        <BookOpenCheck class="size-5" />
      </div>
      <div class="min-w-0">
        <p class="truncate font-serif text-[15px] leading-tight text-foreground">夜自习</p>
        <p class="truncate font-mono text-[10px] tracking-[0.14em] text-muted-foreground">NIGHT STUDY</p>
      </div>
    </div>
    <nav class="mt-7 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-0.5">
      <RouterLink v-for="item in NAV" :key="item.path" :to="item.path"
        :class="cn('group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors',
          isActive(item.path) ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:bg-card/60')">
        <component :is="item.icon" :class="cn('size-4', isActive(item.path) ? 'text-primary' : '')" />
        <span class="flex-1">
          <span class="block text-sm font-medium">{{ item.label }}</span>
          <span class="block text-[11px] text-muted-foreground">{{ item.hint }}</span>
        </span>
        <span v-if="isActive(item.path)" class="h-6 w-[3px] rounded-full bg-accent" />
      </RouterLink>
    </nav>
    <StudyClock class="mt-3 shrink-0" />
    <div class="mt-3 shrink-0">
      <RouterLink to="/account" class="flex items-center gap-2.5 rounded-md px-3 py-2 transition-colors hover:bg-card/60">
        <span class="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-serif text-[11px] text-primary-foreground">{{ initial }}</span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm text-foreground">{{ auth.user ? auth.user.nickname : '未登录' }}</span>
          <span class="block truncate text-[11px] text-muted-foreground">{{ auth.user?.phone || (auth.user ? '第三方登录' : '去登录') }}</span>
        </span>
      </RouterLink>
      <div class="mt-3 rounded-lg border border-border bg-card p-3">
        <p class="font-mono text-[10px] tracking-widest text-muted-foreground">NOW PLAYING</p>
        <div class="mt-2 flex items-center gap-2">
          <button type="button" @click="player.toggle()"
            class="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
            :aria-label="player.isPlaying ? '暂停' : '播放'">
            <Pause v-if="player.isPlaying" class="size-3.5" /><Play v-else class="size-3.5" />
          </button>
          <div class="min-w-0">
            <p class="truncate text-sm text-foreground">{{ player.current ? player.current.title : '还没有开始' }}</p>
            <p class="truncate text-[11px] text-muted-foreground">{{ player.current ? player.current.artist : '去电台挑一首' }}</p>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>
