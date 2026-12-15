<script setup lang="ts">
import NowPlaying from './music/NowPlaying.vue';
import TrackList from './music/TrackList.vue';
import TuneList from './music/TuneList.vue';
</script>

<template>
  <div class="mx-auto max-w-4xl px-5 pt-9 md:px-10 md:pt-14">
    <p class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">SELF-STUDY RADIO</p>
    <h1 class="mt-4 text-[2.1rem] leading-[1.15] text-foreground md:text-[3rem]">做题的时候，<span class="marker">耳朵别闲着</span></h1>
    <p class="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">挑一首氛围曲或原创轻音乐当背景音，戴上耳机就能安安静静刷下去。</p>
    <NowPlaying />
    <TrackList />
    <TuneList />
    <p class="mt-10 border-t border-border pt-4 text-[11px] leading-relaxed text-muted-foreground">戴上耳机，挑一首当背景音就好。</p>
  </div>
</template>
