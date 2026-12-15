<script setup lang="ts">
import type { StageId } from '@/data/catalog';
import { STAGES, stageTotal } from '@/data/catalog';
import { cn } from '@/lib/utils';
const props = defineProps<{ active: StageId }>();
const emit = defineEmits<{ change: [stage: StageId] }>();
</script>

<template>
  <div class="no-scrollbar -mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
    <div class="flex min-w-max items-stretch gap-1.5 md:grid md:min-w-0 md:grid-cols-6">
      <button v-for="stage in STAGES" :key="stage.id" type="button" @click="emit('change', stage.id)"
        :class="cn('flex flex-col items-start gap-1 rounded-lg border px-3.5 py-2.5 text-left transition-colors',
          stage.id === props.active ? 'border-primary/70 bg-primary/12 shadow-[0_0_28px_-14px_var(--primary)]' : 'border-border/70 hover:border-primary/40 hover:bg-primary/5')">
        <span :class="cn('whitespace-nowrap text-[13.5px] leading-none', stage.id === props.active ? 'text-foreground' : 'text-muted-foreground')">{{ stage.name }}</span>
        <span :class="cn('font-mono text-[10px] tracking-[0.08em]', stage.id === props.active ? 'text-primary' : 'text-muted-foreground/80')">{{ stageTotal(stage.id) }} 题</span>
      </button>
    </div>
  </div>
</template>
