<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';
import { AudioLines, BookOpenCheck, LibraryBig, MessagesSquare, NotebookPen, UserRound } from 'lucide-vue-next';
import { cn } from '@/lib/utils';
const route = useRoute();
const NAV = [
  { path: '/', label: '题库', icon: BookOpenCheck },
  { path: '/books', label: '读物', icon: LibraryBig },
  { path: '/review', label: '错题本', icon: NotebookPen },
  { path: '/community', label: '交流', icon: MessagesSquare },
  { path: '/music', label: '电台', icon: AudioLines },
  { path: '/account', label: '我的', icon: UserRound },
];
const isActive = (path: string) => path === '/' ? route.path === '/' : route.path.startsWith(path);
</script>

<template>
  <nav class="fixed inset-x-0 bottom-0 z-40 flex h-14 items-center border-t border-border/70 bg-card/80 backdrop-blur-xl md:hidden">
    <RouterLink v-for="item in NAV" :key="item.path" :to="item.path"
      :class="cn('flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px]',
        isActive(item.path) ? 'text-foreground' : 'text-muted-foreground')">
      <component :is="item.icon" :class="cn('size-[18px]', isActive(item.path) ? 'text-primary' : '')" />
      <span class="font-medium">{{ item.label }}</span>
      <span class="h-[2px] w-6 rounded-full transition-colors" :class="isActive(item.path) ? 'bg-accent' : 'bg-transparent'" />
    </RouterLink>
  </nav>
</template>
