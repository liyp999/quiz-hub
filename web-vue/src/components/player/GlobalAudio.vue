<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { usePlayerStore } from '@/stores/player';

const player = usePlayerStore();
const el = ref<HTMLAudioElement | null>(null);

onMounted(() => {
  player.audioEl = el.value;
  if (el.value) el.value.volume = player.volume;
});

watch(
  () => player.isPlaying,
  () => player.syncPlaying(),
);
watch(
  () => player.currentUrl,
  () => player.syncPlaying(),
);
watch(
  () => player.volume,
  (v) => { if (el.value) el.value.volume = v; },
);
</script>

<template>
  <audio
    ref="el"
    :src="player.currentUrl"
    preload="metadata"
    @timeupdate="player.progress = ($event.target as HTMLAudioElement).currentTime"
    @loadedmetadata="player.duration = ($event.target as HTMLAudioElement).duration || 0"
    @error="player.isPlaying = false"
    @ended="player.onEnded()"
  />
</template>
