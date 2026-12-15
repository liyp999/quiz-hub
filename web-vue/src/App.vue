<script setup lang="ts">
import { computed } from 'vue';
import { useAuthStore } from '@/stores/auth';
import GlobalAudio from '@/components/player/GlobalAudio.vue';
import GlobalToaster from '@/components/GlobalToaster.vue';

const auth = useAuthStore();
const ready = computed(() => auth.ready);
</script>

<template>
  <div v-if="!ready" class="grid min-h-screen place-items-center bg-background text-foreground">
    <div class="flex flex-col items-center gap-3">
      <span class="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span class="font-mono text-[11px] tracking-widest text-muted-foreground">NIGHT STUDY · 载入中</span>
    </div>
  </div>
  <template v-else>
    <RouterView />
    <GlobalAudio />
    <GlobalToaster />
  </template>
</template>
