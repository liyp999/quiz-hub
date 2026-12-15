<script setup lang="ts">
import { cn } from '@/lib/utils';
const props = defineProps<{ type?: string; class?: string; modelValue?: string | number }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; input: [e: Event] }>();
const cls = cn(
  'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
  'enabled:hover:border-ring focus-visible:border-ring focus-visible:ring-ring/20 focus-visible:ring-[3px]',
  props.class,
);
function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value);
  emit('input', e);
}
</script>

<template>
  <input
    :type="type || 'text'"
    :value="modelValue"
    :class="cls"
    v-bind="$attrs"
    @input="onInput"
  />
</template>
