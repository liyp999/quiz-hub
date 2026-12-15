<script setup lang="ts">
import { cn } from '@/lib/utils';
const props = defineProps<{ part?: 'root' | 'header' | 'title' | 'description' | 'content' | 'footer'; class?: string }>();
const classes: Record<string, string> = {
  root: 'rounded-xl border bg-card border-card-border text-card-foreground shadow-sm',
  header: 'flex flex-col space-y-1.5 p-6',
  title: 'text-2xl font-semibold leading-none tracking-tight',
  description: 'text-sm text-muted-foreground',
  content: 'p-6 pt-0',
  footer: 'flex items-center p-6 pt-0',
};
</script>

<template>
  <div :class="cn(classes[part || 'root'], props.class)"><slot /></div>
</template>
