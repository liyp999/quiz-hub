<script setup lang="ts">
import { useToastStore } from '@/stores/toast';
const toast = useToastStore();
</script>

<template>
  <div class="pointer-events-none fixed bottom-6 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
    <div
      v-for="t in toast.items"
      :key="t.id"
      class="pointer-events-auto rounded-md border border-card-border bg-card px-3.5 py-2 text-[12px] shadow-lg"
      :class="t.kind === 'error' ? 'text-destructive border-destructive-border' : t.kind === 'success' ? 'text-success' : 'text-foreground'"
    >
      <div class="font-medium">{{ t.message }}</div>
      <div v-if="t.description" class="mt-0.5 text-[11px] text-muted-foreground">{{ t.description }}</div>
    </div>
  </div>
</template>
