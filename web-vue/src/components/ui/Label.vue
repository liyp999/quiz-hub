<script setup lang="ts">
import { cn } from '@/lib/utils';
defineProps<{ class?: string }>();
</script>

<template>
  <label :class="cn('flex items-center gap-2 text-sm leading-none font-normal select-none', $props.class)"><slot /></label>
</template>
