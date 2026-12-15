<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost';
    size?: 'default' | 'sm' | 'lg' | 'icon';
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    class?: string;
  }>(),
  { variant: 'default', size: 'default', type: 'button' },
);

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover-elevate active-elevate-2';
const variants: Record<string, string> = {
  default: 'bg-primary text-primary-foreground border border-primary-border',
  destructive: 'bg-destructive text-destructive-foreground border border-destructive-border',
  outline: 'border [border-color:var(--button-outline)] shadow-xs active:shadow-none',
  secondary: 'bg-secondary text-secondary-foreground border border-secondary-border',
  ghost: 'border border-transparent',
};
const sizes: Record<string, string> = {
  default: 'min-h-9 px-4 py-2',
  sm: 'min-h-8 rounded-md px-3 text-xs',
  lg: 'min-h-10 rounded-md px-8',
  icon: 'h-9 w-9',
};
const cls = computed(() => cn(base, variants[props.variant], sizes[props.size], props.class));
</script>

<template>
  <button :type="type" :disabled="disabled" :class="cls"><slot /></button>
</template>
