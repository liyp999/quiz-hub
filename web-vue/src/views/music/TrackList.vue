<script setup lang="ts">
import { Play } from 'lucide-vue-next';
import { usePlayerStore } from '@/stores/player';
import { cn } from '@/lib/utils';
import TrackCover from '@/components/player/TrackCover.vue';
const player = usePlayerStore();
</script>

<template>
  <section class="mt-10">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-xl text-foreground">播放列表</h2>
        <p class="mt-1 text-xs text-muted-foreground">氛围曲与原创轻音乐，点一下就能听。</p>
      </div>
    </div>
    <ul class="mt-4 divide-y divide-border border-y border-border">
      <li v-for="(track, i) in player.tracks" :key="track.id">
        <button type="button" @click="player.goTo(i)"
          :class="cn('flex w-full items-center gap-2.5 rounded-lg px-2 py-3 text-left transition-colors',
            i === player.index ? 'bg-secondary/40 text-foreground' : 'text-foreground/90 hover:bg-secondary/30')">
          <span class="w-5 font-mono text-[11px] text-muted-foreground">{{ `${i + 1}`.padStart(2, '0') }}</span>
          <TrackCover :track="track" :index="i" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm">{{ track.title }}</span>
            <span class="mt-0.5 block truncate text-[11px] text-muted-foreground">{{ track.artist }} · {{ track.note }}</span>
          </span>
          <span v-if="i === player.index" class="shrink-0 font-mono text-[10px] tracking-wider text-primary">{{ player.isPlaying ? 'PLAY' : 'PAUSE' }}</span>
          <Play v-else class="size-3 shrink-0 text-muted-foreground" />
        </button>
      </li>
    </ul>
  </section>
</template>
