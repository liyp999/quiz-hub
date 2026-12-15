<script setup lang="ts">
import { BookOpenCheck } from 'lucide-vue-next';
import NightSky from '@/components/NightSky.vue';
defineProps<{ kicker: string; subtitle: string }>();
</script>

<template>
  <div class="paper-grid relative flex min-h-dvh flex-col text-foreground">
    <NightSky />
    <div class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
      <div class="flex items-center gap-3">
        <div class="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
          <BookOpenCheck class="size-5" />
        </div>
        <span class="ml-auto font-mono text-[10px] tracking-[0.18em] text-muted-foreground">EST. 22:00</span>
      </div>
      <div class="glass mt-7 rounded-2xl p-6 md:p-8">
        <p class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">{{ kicker }}</p>
        <h1 class="mt-2 text-[1.65rem] leading-[1.2] text-foreground"><slot name="title" /></h1>
        <p class="mt-2 text-sm leading-relaxed text-muted-foreground">{{ subtitle }}</p>
        <div class="mt-6"><slot /></div>
        <div v-if="$slots.footer" class="mt-6 border-t border-border pt-4 text-sm text-muted-foreground"><slot name="footer" /></div>
      </div>
      <p class="mt-5 text-center font-mono text-[10px] leading-relaxed tracking-wider text-muted-foreground">夜自习 · 把每道错题弄懂</p>
    </div>
  </div>
</template>
