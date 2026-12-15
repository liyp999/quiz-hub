<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
const props = withDefaults(
  defineProps<{ modelValue?: number; min?: number; max?: number; step?: number; class?: string; ariaLabel?: string }>(),
  { min: 0, max: 100, step: 1 },
);
const emit = defineEmits<{ 'update:modelValue': [value: number] }>();
const val = computed(() => props.modelValue ?? props.min);
const pct = computed(() => ((val.value - props.min) / (props.max - props.min || 1)) * 100);
</script>

<template>
  <input
    type="range"
    :min="min"
    :max="max"
    :step="step"
    :value="val"
    :aria-label="ariaLabel"
    :class="cn('relative h-2 w-full cursor-pointer appearance-none rounded-full bg-secondary accent-primary', props.class)"
    :style="{ background: `linear-gradient(to right, var(--primary) ${pct}%, var(--secondary) ${pct}%)` }"
    @input="emit('update:modelValue', Number(($event.target as HTMLInputElement).value))"
  />
</template>
