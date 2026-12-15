<script setup lang="ts">
import { Play } from 'lucide-vue-next';
import { usePlayerStore } from '@/stores/player';
import { cn } from '@/lib/utils';
const player = usePlayerStore();
const ARTISTS = ['晨光钢琴', '氛围节拍'] as const;
const tunes = () => player.tracks.filter((t) => (ARTISTS as readonly string[]).includes(t.artist));
</script>

<template>
  <section class="mt-12">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-xl text-foreground">华语轻音乐</h2>
        <p class="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">挑一首当背景音，戴上耳机继续刷题。</p>
      </div>
    </div>
    <div class="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
      <div v-for="artist in ARTISTS" :key="artist" class="glass min-w-0 rounded-2xl p-4 md:p-5">
        <template v-if="tunes().filter((t) => t.artist === artist).length">
          <div class="flex items-center justify-between gap-2">
            <h3 class="truncate font-serif text-lg text-foreground">{{ artist }}</h3>
            <span class="shrink-0 font-mono text-[10px] tracking-[0.14em] text-muted-foreground">{{ tunes().filter((t) => t.artist === artist).length }} TRACKS</span>
          </div>
          <ul class="mt-3 space-y-1">
            <li v-for="tune in tunes().filter((t) => t.artist === artist)" :key="tune.id">
              <div class="group flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-secondary/50"
                :class="player.current?.id === tune.id ? 'bg-secondary/40' : ''">
                <span class="grid size-7 shrink-0 place-items-center rounded-md border border-border font-serif text-xs text-foreground/80" :class="tune.tone" aria-hidden>{{ tune.title.slice(0, 1) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13px] text-foreground">{{ tune.title }}</span>
                  <span class="mt-0.5 block truncate text-[11px] text-muted-foreground">{{ tune.note }}</span>
                </span>
                <button type="button" @click="player.playTune(tune.id)"
                  class="flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-foreground transition-colors hover:border-primary"
                  :aria-label="`播放《${tune.title}》`">
                  <span v-if="player.current?.id === tune.id && player.isPlaying" class="w-7 text-center font-mono text-[10px] text-primary">PLAY</span>
                  <Play v-else class="size-3" />
                </button>
              </div>
            </li>
          </ul>
        </template>
      </div>
    </div>
  </section>
</template>
