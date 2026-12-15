<script setup lang="ts">
import { computed } from 'vue';
import { Check, Circle } from 'lucide-vue-next';
import { LEVEL_TEXT, PASSWORD_MAX, PASSWORD_MIN, checkPassword } from '@/lib/password-policy';
const props = defineProps<{ password: string; phone?: string; class?: string; id?: string }>();
const BAR_COLOR: Record<string, string> = { weak: 'bg-destructive', fair: 'bg-warning', strong: 'bg-success', excellent: 'bg-success' };
const TEXT_COLOR: Record<string, string> = { weak: 'text-destructive', fair: 'text-warning', strong: 'text-success', excellent: 'text-success' };
const result = computed(() => checkPassword(props.password, props.phone));
const items = computed(() => [
  { key: 'length', ok: result.value.rules.length, label: `${PASSWORD_MIN}–${PASSWORD_MAX} 位字符` },
  { key: 'classes', ok: result.value.rules.classes, label: `大写、小写、数字、符号至少三类（已选 ${result.value.classes.length}/4）` },
  { key: 'noPhone', ok: result.value.rules.noPhone, label: '不含账号里的数字' },
  { key: 'notWeak', ok: result.value.rules.notWeak, label: '不是常见弱口令、连续或重复序列' },
]);
</script>

<template>
  <div :class="props.class" :id="id">
    <div class="flex items-center gap-2">
      <div class="flex flex-1 gap-1" aria-hidden>
        <span v-for="i in 4" :key="i" class="h-1 flex-1 rounded-full transition-colors"
          :class="(i - 1) < result.score && result.score > 0 ? BAR_COLOR[result.level] : 'bg-muted-border/60'" />
      </div>
      <span class="w-10 shrink-0 text-right text-[11px] tabular-nums"
        :class="result.level === 'empty' ? 'text-muted-foreground' : TEXT_COLOR[result.level]">{{ LEVEL_TEXT[result.level] || '' }}</span>
    </div>
    <ul class="mt-2 grid gap-1 text-[11px] leading-4">
      <li v-for="item in items" :key="item.key" class="flex items-start gap-1.5">
        <Check v-if="item.ok" class="mt-px size-3 shrink-0 text-success" :stroke-width="2.5" />
        <Circle v-else class="mt-px size-3 shrink-0 text-muted-foreground/50" :stroke-width="2" />
        <span :class="item.ok ? 'text-muted-foreground' : 'text-muted-foreground/80'">{{ item.label }}</span>
      </li>
    </ul>
    <p class="mt-1.5 text-[10px] leading-4 text-muted-foreground/60">密码越难猜，账号越安全——上面几条都要满足。</p>
  </div>
</template>
