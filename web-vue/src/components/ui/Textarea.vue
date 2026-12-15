<script setup lang="ts">
import { cn } from '@/lib/utils';
const props = defineProps<{ class?: string; modelValue?: string; rows?: number }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const cls = cn(
  'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex min-h-[80px] w-full min-w-0 rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm focus-visible:border-ring focus-visible:ring-ring/20 focus-visible:ring-[3px]',
  props.class,
);
</script>

<template>
  <textarea
    :class="cls"
    :rows="rows"
    :value="modelValue"
    @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
  ><slot /></textarea>
</template>
