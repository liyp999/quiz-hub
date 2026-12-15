<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import Button from '@/components/ui/Button.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import { handleReport, listReports, type AdminReportRow } from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';
const TABS = [{ key: 'pending', label: '待处理' }, { key: 'resolved', label: '已处理' }, { key: 'rejected', label: '已驳回' }];
const TYPE_LABEL: Record<string, string> = { post: '帖子', reply: '回复', user: '用户' };
const ui = useAdminUiStore();
const status = ref('pending');
const page = ref(1);
const rows = ref<AdminReportRow[]>([]);
const total = ref(0);
const loading = ref(true);

async function load() {
  loading.value = true;
  try { const data = await listReports(status.value, page.value); rows.value = data.reports ?? []; total.value = data.total ?? 0; }
  catch (e) { ui.notify(e instanceof Error ? e.message : '加载失败', 'error'); }
  finally { loading.value = false; }
}
watch([status, page], () => load());
onMounted(() => load());

async function act(row: AdminReportRow, action: string) {
  const result = await ui.run(() => handleReport(row.id, action));
  if (result?.ok) { ui.notify(result.message || '已处理'); load(); }
  else if (result && !result.ok) ui.notify(result.message, 'error');
}
const pageCount = () => Math.max(1, Math.ceil(total.value / 20));
</script>

<template>
  <div class="space-y-4">
    <div><h1 class="font-serif text-lg">举报</h1><p class="mt-0.5 text-[11px] text-muted-foreground">处理结果会给举报人发一条中性回执，不暴露操作人。</p></div>
    <div class="flex gap-1">
      <button v-for="tab in TABS" :key="tab.key" type="button" @click="status = tab.key; page = 1"
        :class="`rounded-full border px-3 py-1.5 text-[12px] transition-colors ${status === tab.key ? 'border-primary-border bg-primary/12 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`">{{ tab.label }}</button>
    </div>
    <p v-if="loading && !rows.length" class="text-[13px] text-muted-foreground">载入中…</p>
    <p v-else-if="!rows.length" class="text-[13px] text-muted-foreground">{{ status === 'pending' ? '没有待处理的举报，很清静。' : '这里是空的。' }}</p>
    <div v-else class="space-y-2">
      <div v-for="row in rows" :key="row.id" class="rounded-lg border border-card-border px-3.5 py-3">
        <div class="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span class="rounded-sm bg-muted px-1.5 py-0.5 text-foreground">{{ TYPE_LABEL[row.target_type] ?? row.target_type }}</span>
          <span>{{ row.reporter_name || row.reporter_id }}</span><span>{{ formatTime(row.at) }}</span>
          <span class="ml-auto font-mono text-[10px] opacity-60">{{ row.target_id }}</span>
        </div>
        <p class="mt-2 text-[13px] leading-relaxed">{{ row.target_name || '（内容已不存在）' }}</p>
        <p v-if="row.reason" class="mt-1 text-[11px] text-muted-foreground">理由：{{ row.reason }}</p>
        <div v-if="status === 'pending'" class="mt-2.5 flex flex-wrap gap-1.5">
          <Button size="sm" variant="destructive" class="h-7 text-[11px]" @click="act(row, 'delete')">删除内容</Button>
          <Button v-if="row.target_type === 'user'" size="sm" variant="outline" class="h-7 text-[11px]" @click="act(row, 'ban')">停用该用户</Button>
          <Button size="sm" variant="outline" class="h-7 text-[11px]" @click="act(row, 'reject')">驳回</Button>
        </div>
        <p v-else class="mt-2 text-[11px] text-muted-foreground">{{ row.status === 'resolved' ? '已处理' : '已驳回' }} · {{ formatTime(row.handled_at || 0) }}</p>
      </div>
    </div>
    <div class="flex items-center justify-between text-[11px] text-muted-foreground">
      <span>第 {{ page }} / {{ pageCount() }} 页</span>
      <div class="flex gap-1.5">
        <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="page <= 1" @click="page = page - 1">上一页</Button>
        <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="page >= pageCount()" @click="page = page + 1">下一页</Button>
      </div>
    </div>
  </div>
</template>
