<script setup lang="ts">
import { ref, watch } from 'vue';
import Button from '@/components/ui/Button.vue';
import { apiPost } from '@/lib/api';
const props = defineProps<{ open: boolean; targetType: 'post' | 'reply'; targetId: string }>();
const emit = defineEmits<{ close: []; result: [message: string, ok: boolean] }>();
const REASONS = ['广告或引流', '人身攻击', '涉黄涉政', '与本区无关', '其他'];
const reason = ref(REASONS[0]);
const note = ref('');
const busy = ref(false);
watch(() => props.open, (v) => { if (v) { reason.value = REASONS[0]; note.value = ''; busy.value = false; } });
async function submit() {
  busy.value = true;
  try {
    const data = await apiPost<{ ok: boolean; message: string }>('/reports', {
      targetType: props.targetType, targetId: props.targetId,
      reason: note.value.trim() ? `${reason.value}：${note.value.trim()}` : reason.value,
    });
    emit('result', data.message, data.ok);
    if (data.ok) emit('close');
  } catch (e) { emit('result', e instanceof Error ? e.message : '提交失败', false); }
  finally { busy.value = false; }
}
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
    <div class="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
      <h2 class="font-serif text-base">举报这条{{ targetType === 'post' ? '帖子' : '回复' }}</h2>
      <p class="mt-1 text-[12px] text-muted-foreground">管理员会看到你的理由，但不会告诉对方是谁举报的。</p>
      <div class="mt-3 flex flex-wrap gap-1.5">
        <button v-for="item in REASONS" :key="item" type="button" @click="reason = item"
          :class="`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${reason === item ? 'border-primary-border bg-primary/12 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`">{{ item }}</button>
      </div>
      <textarea v-model="note" class="mt-2.5 min-h-16 w-full rounded-md border border-border bg-background px-2.5 py-2 text-[12px] outline-none focus-visible:border-primary-border"
        placeholder="补充说明（可选）" maxlength="120" />
      <div class="mt-3 flex gap-2">
        <Button type="button" variant="outline" class="flex-1" @click="emit('close')" :disabled="busy">取消</Button>
        <Button type="button" class="flex-1" @click="submit" :disabled="busy">{{ busy ? '提交中…' : '提交举报' }}</Button>
      </div>
    </div>
  </div>
</template>
