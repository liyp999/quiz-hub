<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { Search } from 'lucide-vue-next';
import Input from '@/components/ui/Input.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import { listAudit, type AdminAuditRow } from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

const ACTION_LABEL: Record<string, string> = {
  'user.view': '查看用户',
  'user.disabled': '停用账号',
  'user.active': '恢复账号',
  'user.logout': '强制下线',
  'user.reset_password': '重置密码',
  'user.rename': '改昵称',
  'user.set_role': '改角色',
  'user.delete': '注销账号',
  'post.delete': '删除帖子',
  'post.hide': '隐藏帖子',
  'post.show': '取消隐藏',
  'post.pin': '置顶',
  'post.unpin': '取消置顶',
  'post.lock': '锁定评论',
  'post.unlock': '解除锁定',
  'post.bulk_delete': '批量删除',
  'reply.delete': '删除回复',
  'report.delete': '举报-删内容',
  'report.ban': '举报-封禁',
  'report.reject': '举报-驳回',
  'announcement.create': '发公告',
  'announcement.update': '改公告',
  'announcement.delete': '删公告',
  'question.hide': '下架题目',
  'question.fix': '修正题目',
  'question.restore': '恢复题目',
  'flag.resolved': '题目标已解决',
  'flag.rejected': '题目标驳回',
  'backup.create': '立即备份',
  'backup.download': '下载备份',
  'backup.restore': '恢复备份',
  'limit.clear': '解除限流',
};

const ui = useAdminUiStore();
const action = ref('');
const page = ref(1);
const rows = ref<AdminAuditRow[]>([]);
const total = ref(0);
const loading = ref(true);
const openDetail = ref<string | null>(null);

async function load() {
  loading.value = true;
  try {
    const data = await listAudit({ action: action.value, page: page.value });
    rows.value = data.logs ?? [];
    total.value = data.total ?? 0;
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}

let debounceTimer = 0;
watch([action, page], () => {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(load, action.value ? 300 : 0);
});
onMounted(() => load());
onUnmounted(() => window.clearTimeout(debounceTimer));

const pageCount = () => Math.max(1, Math.ceil(total.value / 40));
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <div>
        <h1 class="font-serif text-lg">审计日志</h1>
        <p class="mt-0.5 text-[11px] text-muted-foreground">共 {{ total }} 条操作记录。</p>
      </div>
      <div class="relative ml-auto">
        <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input class="h-8 w-44 pl-8 text-[12px]" placeholder="动作，如 user.delete" v-model="action"
          @update:model-value="page = 1" />
      </div>
    </div>

    <p v-if="loading && rows.length === 0" class="text-[13px] text-muted-foreground">载入中…</p>
    <p v-else-if="rows.length === 0" class="text-[13px] text-muted-foreground">没有记录。</p>
    <div v-else class="overflow-hidden rounded-lg border border-card-border">
      <div v-for="row in rows" :key="row.id" class="border-b border-border/60 last:border-b-0">
        <button type="button" @click="openDetail = openDetail === row.id ? null : row.id"
          class="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left text-[11px] transition-colors hover:bg-muted/40">
          <span class="font-mono text-muted-foreground tabular-nums">{{ formatTime(row.at) }}</span>
          <span class="text-foreground">{{ row.admin_name || row.admin_id }}</span>
          <span class="rounded-sm bg-muted px-1.5 py-0.5">{{ ACTION_LABEL[row.action] ?? row.action }}</span>
          <span class="truncate font-mono text-[10px] text-muted-foreground">{{ row.target_type }}:{{ row.target_id }}</span>
          <span class="ml-auto font-mono text-[10px] text-muted-foreground/70">{{ row.ip }}</span>
        </button>
        <div v-if="openDetail === row.id" class="border-t border-border/60 bg-muted/40 px-3 py-2 text-[11px]">
          <p class="text-muted-foreground">动作 <span class="font-mono text-foreground">{{ row.action }}</span></p>
          <p class="mt-1 whitespace-pre-wrap break-all text-muted-foreground">
            详情 <span class="font-mono text-foreground">{{ row.detail || '{}' }}</span>
          </p>
          <p class="mt-1 break-all text-muted-foreground/70">UA {{ row.user_agent }}</p>
        </div>
      </div>
    </div>

    <div class="flex items-center justify-between text-[11px] text-muted-foreground">
      <span>第 {{ page }} / {{ pageCount() }} 页</span>
      <div class="flex gap-1.5">
        <button type="button" class="h-7 rounded-md border border-border px-3 text-[11px] transition-colors hover:bg-muted/40 disabled:opacity-50"
          :disabled="page <= 1" @click="page = page - 1">上一页</button>
        <button type="button" class="h-7 rounded-md border border-border px-3 text-[11px] transition-colors hover:bg-muted/40 disabled:opacity-50"
          :disabled="page >= pageCount()" @click="page = page + 1">下一页</button>
      </div>
    </div>
  </div>
</template>
