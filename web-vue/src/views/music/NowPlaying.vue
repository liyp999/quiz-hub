<script setup lang="ts">
import { AudioLines, Pause, Play, Repeat, SkipBack, SkipForward, Volume2 } from 'lucide-vue-next';
import { usePlayerStore } from '@/stores/player';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import Slider from '@/components/ui/Slider.vue';
import TrackCover from '@/components/player/TrackCover.vue';
const player = usePlayerStore();
</script>

<template>
  <section v-if="player.current" class="mt-8 grid gap-5 rounded-xl border border-border bg-card p-5 md:grid-cols-[auto_1fr] md:items-center md:p-6">
    <TrackCover :track="player.current" :index="player.index" big />
    <div class="min-w-0">
      <p class="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-muted-foreground"><AudioLines class="size-3.5" />NOW PLAYING · {{ player.index + 1 }}/{{ player.tracks.length }}</p>
      <h2 class="mt-1.5 font-serif text-2xl text-foreground">{{ player.current.title }}</h2>
      <p class="mt-0.5 text-xs text-muted-foreground">{{ player.current.artist }}</p>
      <p class="mt-2 text-xs leading-relaxed text-muted-foreground">{{ player.current.note }}</p>
      <div class="mt-4">
        <Slider :model-value="Math.min(player.progress, player.duration || 0)" :max="player.duration || 0" :step="1" @update:model-value="player.seek($event)" aria-label="播放进度" />
        <div class="mt-1 flex justify-between font-mono text-[11px] text-muted-foreground"><span>{{ formatTime(player.progress) }}</span><span>{{ formatTime(player.duration) }}</span></div>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-1.5">
        <button type="button" @click="player.prev()" class="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label="上一首"><SkipBack class="size-4" /></button>
        <button type="button" @click="player.toggle()" class="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105" aria-label="播放/暂停">
          <Pause v-if="player.isPlaying" class="size-4" /><Play v-else class="size-4" />
        </button>
        <button type="button" @click="player.next()" class="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label="下一首"><SkipForward class="size-4" /></button>
        <button type="button" @click="player.toggleRepeat()"
          :class="cn('grid size-9 place-items-center rounded-full transition-colors', player.repeat ? 'bg-accent/70 text-accent-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')"
          :aria-label="player.repeat ? '关闭单曲循环' : '开启单曲循环'" :aria-pressed="player.repeat"><Repeat class="size-4" /></button>
        <div class="ml-auto flex items-center gap-2">
          <Volume2 class="size-4 text-muted-foreground" />
          <Slider :model-value="player.volume * 100" :max="100" :step="1" @update:model-value="player.changeVolume($event / 100)" class="w-24" aria-label="音量" />
        </div>
      </div>
    </div>
  </section>
  <section v-else class="mt-8 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">还没有正在播放的曲目，到下面挑一首吧。</section>
</template>
