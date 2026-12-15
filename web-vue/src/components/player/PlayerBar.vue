<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { Pause, Play, SkipBack, SkipForward, Volume2, AudioLines } from 'lucide-vue-next';
import { useIsMobile } from '@/lib/use-mobile';
import { usePlayerStore } from '@/stores/player';
import { formatTime } from '@/lib/format';
import Slider from '@/components/ui/Slider.vue';
import TrackCover from './TrackCover.vue';

const isMobile = useIsMobile();
const player = usePlayerStore();
const percent = computed(() => player.duration > 0 ? Math.min(100, (player.progress / player.duration) * 100) : 0);
</script>

<template>
  <div class="fixed inset-x-0 z-40 border-t border-border/70 bg-card/70 backdrop-blur-xl"
    :style="{ bottom: isMobile ? '56px' : '0px' }">
    <div v-if="isMobile" class="absolute inset-x-0 top-0 h-[2px] bg-border">
      <div class="h-full bg-primary transition-[width]" :style="{ width: `${percent}%` }" />
    </div>
    <div class="mx-auto flex h-16 items-center gap-3 px-4 md:h-[72px] md:pl-[272px] md:pr-8">
      <RouterLink to="/music" class="flex min-w-0 items-center gap-3">
        <TrackCover v-if="player.current" :track="player.current" :index="player.index" />
        <div class="min-w-0">
          <p class="truncate text-sm font-medium text-foreground">{{ player.current ? player.current.title : '选一首曲子' }}</p>
          <p class="truncate text-xs text-muted-foreground">{{ player.current ? player.current.artist : '做题时放点声音' }}</p>
        </div>
      </RouterLink>
      <div class="ml-auto flex items-center gap-1.5 md:gap-2">
        <button v-if="!isMobile" type="button" @click="player.prev()" class="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label="上一首">
          <SkipBack class="size-4" />
        </button>
        <button type="button" @click="player.toggle()" class="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105" :aria-label="player.isPlaying ? '暂停' : '播放'">
          <Pause v-if="player.isPlaying" class="size-4" /><Play v-else class="size-4" />
        </button>
        <button type="button" @click="player.next()" class="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label="下一首">
          <SkipForward class="size-4" />
        </button>
      </div>
      <RouterLink v-if="isMobile" to="/music" class="grid size-9 place-items-center rounded-full text-muted-foreground hover:text-foreground" aria-label="查看播放列表">
        <AudioLines class="size-4" />
      </RouterLink>
      <div v-else class="hidden flex-1 items-center gap-3 md:flex">
        <span class="w-10 text-right font-mono text-xs text-muted-foreground">{{ formatTime(player.progress) }}</span>
        <Slider :model-value="Math.min(player.progress, player.duration || 0)" :max="player.duration || 0" :step="1"
          @update:model-value="player.seek($event)" class="max-w-xs" aria-label="播放进度" />
        <span class="w-10 font-mono text-xs text-muted-foreground">{{ formatTime(player.duration) }}</span>
        <div class="ml-2 flex items-center gap-2">
          <Volume2 class="size-4 text-muted-foreground" />
          <Slider :model-value="player.volume * 100" :max="100" :step="1"
            @update:model-value="player.changeVolume($event / 100)" class="w-24" aria-label="音量" />
        </div>
      </div>
    </div>
  </div>
</template>
