<script setup lang="ts">
import { cn } from '@/lib/utils';
import type { ITrack } from '@/data/tracks';
const props = withDefaults(
  defineProps<{ track: ITrack; index: number; big?: boolean; class?: string }>(),
  { big: false },
);
</script>

<template>
  <div :class="cn('relative shrink-0 overflow-hidden rounded-md border border-border bg-card',
    props.big ? 'size-40 md:size-48' : 'size-10', props.class)">
    <div :class="cn('absolute inset-x-0 top-0', track.tone, props.big ? 'h-2' : 'h-1')" />
    <div class="paper-grid absolute inset-0 opacity-60" aria-hidden />
    <div :class="cn('absolute inset-0 grid place-items-center',
      props.big ? 'font-serif text-5xl text-foreground/80' : 'font-mono text-[10px] text-muted-foreground')">
      {{ props.big ? track.title.slice(0, 1) : String(index + 1).padStart(2, '0') }}
    </div>
    <span v-if="props.big" class="absolute bottom-2 left-2 font-mono text-[10px] tracking-widest text-muted-foreground">SELF-STUDY RADIO</span>
  </div>
</template>
