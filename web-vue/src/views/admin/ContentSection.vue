<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { ChevronDown, Eye, EyeOff, Lock, Pin, Search, Trash2, Unlock } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import ConfirmDialog from '@/components/admin/ConfirmDialog.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import { bulkDeletePosts, deleteReply, listPosts, listReplies, postAction, type AdminPostRow } from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

const ui = useAdminUiStore();
const q = ref('');
const filter = ref('all');
const page = ref(1);
const rows = ref<AdminPostRow[]>([]);
const total = ref(0);
const loading = ref(true);
const expanded = ref<string | null>(null);
const replies = ref<any[]>([]);
const selected = ref<Set<string>>(new Set());
const confirmDelete = ref<AdminPostRow | null>(null);
const confirmBulk = ref(false);
const busy = ref(false);

async function load() {
  loading.value = true;
  try {
    const data = await listPosts({ q: q.value, filter: filter.value, page: page.value });
    rows.value = data.posts ?? [];
    total.value = data.total ?? 0;
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}

let debounceTimer = 0;
watch([q, filter, page], () => {
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(load, q.value ? 300 : 0);
});
onMounted(() => load());
onUnmounted(() => window.clearTimeout(debounceTimer));

async function act(row: AdminPostRow, action: string) {
  const result = await ui.run(() => postAction(row.id, action));
  if (result?.ok) {
    ui.notify(result.message || '已更新');
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function toggleReplies(row: AdminPostRow) {
  if (expanded.value === row.id) {
    expanded.value = null;
    return;
  }
  expanded.value = row.id;
  replies.value = [];
  const data = await ui.run(() => listReplies(row.id));
  if (data) replies.value = data.replies ?? [];
}

async function removeReply(id: string) {
  const result = await ui.run(() => deleteReply(id));
  if (result?.ok) {
    ui.notify('回复已删除');
    replies.value = replies.value.filter((item) => item.id !== id);
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

function toggleSelect(id: string) {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}

const pageCount = () => Math.max(1, Math.ceil(total.value / 20));

async function confirmDeletePost() {
  const row = confirmDelete.value;
  if (!row) return;
  busy.value = true;
  await act(row, 'delete');
  busy.value = false;
  confirmDelete.value = null;
}

async function bulkRemove() {
  busy.value = true;
  const ids = Array.from(selected.value);
  const result = await ui.run(() => bulkDeletePosts(ids));
  busy.value = false;
  confirmBulk.value = false;
  selected.value = new Set();
  if (result?.ok) {
    ui.notify(result.message);
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-2">
      <div>
        <h1 class="font-serif text-lg">内容</h1>
        <p class="mt-0.5 text-[11px] text-muted-foreground">共 {{ total }} 条帖子 · 已选 {{ selected.size }}</p>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input v-model="q" placeholder="标题 / 正文 / 作者"
            class="h-8 w-48 rounded-md border border-border bg-background pl-8 pr-2.5 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @update:model-value="page = 1" />
        </div>
        <select v-model="filter" class="h-8 rounded-md border border-border bg-background px-2 text-[12px]" @change="page = 1">
          <option value="all">全部</option>
          <option value="hidden">已隐藏</option>
          <option value="pinned">已置顶</option>
        </select>
        <Button v-if="selected.size > 0" size="sm" variant="destructive" class="h-8 text-[11px]" @click="confirmBulk = true">
          批量删除 {{ selected.size }}
        </Button>
      </div>
    </div>

    <p v-if="loading && rows.length === 0" class="text-[13px] text-muted-foreground">载入中…</p>
    <p v-else-if="rows.length === 0" class="text-[13px] text-muted-foreground">没有匹配的帖子。</p>
    <div v-else class="overflow-hidden rounded-lg border border-card-border">
      <div v-for="row in rows" :key="row.id" class="border-b border-border/60 last:border-b-0">
        <div class="flex items-start gap-2 px-3 py-2.5">
          <input type="checkbox" class="mt-1 size-3.5 accent-primary" :checked="selected.has(row.id)"
            aria-label="选择帖子" @change="toggleSelect(row.id)" />
          <div class="min-w-0 flex-1">
            <button type="button" class="flex w-full items-start gap-1.5 text-left" @click="toggleReplies(row)">
              <ChevronDown class="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform"
                :class="expanded === row.id ? 'rotate-180' : ''" />
              <span class="min-w-0">
                <span class="flex flex-wrap items-center gap-1.5">
                  <span class="truncate text-[13px]" :class="row.hidden ? 'text-muted-foreground line-through' : ''">{{ row.title }}</span>
                  <span v-if="row.pinned" class="rounded-sm bg-accent/20 px-1 text-[10px] text-accent">置顶</span>
                  <span v-if="row.locked" class="rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">已锁定</span>
                  <span v-if="row.reportCount > 0" class="rounded-sm bg-destructive/15 px-1 text-[10px] text-destructive">
                    被举报 {{ row.reportCount }}
                  </span>
                </span>
                <span class="mt-0.5 block text-[11px] text-muted-foreground">
                  {{ row.author }} · {{ formatTime(row.at) }} · {{ row.replyCount }} 回复 · {{ row.likes }} 赞
                </span>
              </span>
            </button>
          </div>
          <div class="flex shrink-0 items-center gap-0.5">
            <button type="button" :title="row.hidden ? '取消隐藏' : '隐藏'"
              class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              @click="act(row, row.hidden ? 'show' : 'hide')">
              <Eye v-if="row.hidden" class="size-3.5" /><EyeOff v-else class="size-3.5" />
            </button>
            <button type="button" :title="row.pinned ? '取消置顶' : '置顶'"
              class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              @click="act(row, row.pinned ? 'unpin' : 'pin')">
              <Pin class="size-3.5" :class="row.pinned ? 'text-accent' : ''" />
            </button>
            <button type="button" :title="row.locked ? '解除锁定' : '锁定评论'"
              class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              @click="act(row, row.locked ? 'unlock' : 'lock')">
              <Unlock v-if="row.locked" class="size-3.5" /><Lock v-else class="size-3.5" />
            </button>
            <button type="button" title="删除"
              class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              @click="confirmDelete = row">
              <Trash2 class="size-3.5 text-destructive" />
            </button>
          </div>
        </div>

        <div v-if="expanded === row.id" class="border-t border-border/60 bg-muted/40 px-3 py-2.5">
          <p class="whitespace-pre-wrap text-[12px] leading-relaxed text-muted-foreground">{{ row.body }}</p>
          <div class="mt-2.5 space-y-1">
            <p v-if="replies.length === 0" class="text-[11px] text-muted-foreground">还没有回复。</p>
            <div v-for="reply in replies" :key="reply.id"
              class="flex items-start justify-between gap-2 rounded-md bg-background/60 px-2 py-1.5">
              <div class="min-w-0">
                <span class="text-[11px] text-muted-foreground">{{ reply.author }} · {{ formatTime(reply.at).slice(5) }}</span>
                <p class="text-[12px] leading-relaxed">{{ reply.body }}</p>
              </div>
              <button type="button" title="删除这条回复"
                class="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                @click="removeReply(reply.id)">
                <Trash2 class="size-3 text-destructive" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="flex items-center justify-between text-[11px] text-muted-foreground">
      <span>第 {{ page }} / {{ pageCount() }} 页</span>
      <div class="flex gap-1.5">
        <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="page <= 1" @click="page = page - 1">上一页</Button>
        <Button size="sm" variant="outline" class="h-7 text-[11px]" :disabled="page >= pageCount()" @click="page = page + 1">下一页</Button>
      </div>
    </div>

    <ConfirmDialog :open="!!confirmDelete" title="删除这条帖子？"
      :description="confirmDelete ? `「${confirmDelete.title}」及其全部回复、提醒都会被删除，不可恢复。` : ''"
      confirm-text="删除" danger :busy="busy" @cancel="confirmDelete = null" @confirm="confirmDeletePost" />

    <ConfirmDialog :open="confirmBulk" :title="`批量删除 ${selected.size} 条帖子？`"
      description="连同它们的回复与提醒一起删除，不可恢复。" confirm-text="全部删除" danger :busy="busy"
      @cancel="confirmBulk = false" @confirm="bulkRemove" />
  </div>
</template>
