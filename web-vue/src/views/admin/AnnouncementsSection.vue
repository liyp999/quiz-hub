<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import ConfirmDialog from '@/components/admin/ConfirmDialog.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  updateAnnouncement,
  type AdminAnnouncement,
} from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

const LEVELS = [
  { key: 'info', label: '普通' },
  { key: 'important', label: '重要' },
  { key: 'urgent', label: '紧急' },
];

const ui = useAdminUiStore();
const rows = ref<AdminAnnouncement[]>([]);
const title = ref('');
const body = ref('');
const level = ref('info');
const pinned = ref(false);
const loading = ref(true);
const pendingDelete = ref<AdminAnnouncement | null>(null);

async function load() {
  loading.value = true;
  try {
    const data = await listAnnouncements();
    rows.value = data.announcements ?? [];
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}
onMounted(() => load());

async function publish() {
  const result = await ui.run(() => createAnnouncement({ title: title.value, body: body.value, level: level.value, pinned: pinned.value }));
  if (result?.ok) {
    ui.notify('已发布，首页立刻可见');
    title.value = '';
    body.value = '';
    pinned.value = false;
    level.value = 'info';
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function toggle(row: AdminAnnouncement, field: 'active' | 'pinned') {
  const next = field === 'active' ? !row.active : !row.pinned;
  const result = await ui.run(() => updateAnnouncement(row.id, { [field]: next }));
  if (result?.ok) load();
  else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function remove() {
  const row = pendingDelete.value;
  if (!row) return;
  const result = await ui.run(() => deleteAnnouncement(row.id));
  if (result?.ok) {
    ui.notify('已删除');
    pendingDelete.value = null;
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

const levelClass = (key: string) => key === 'urgent'
  ? 'bg-destructive/15 text-destructive'
  : key === 'important' ? 'bg-warning/15 text-warning' : 'bg-muted text-muted-foreground';
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="font-serif text-lg">公告</h1>
      <p class="mt-0.5 text-[11px] text-muted-foreground">
        生效中的公告会显示在首页顶部，用户可关闭单条，最多展示 5 条。
      </p>
    </div>

    <section class="rounded-lg border border-card-border p-3.5">
      <h2 class="text-[13px] font-medium">发一条新公告</h2>
      <div class="mt-2.5 space-y-2">
        <input v-model="title" maxlength="60" placeholder="标题"
          class="h-8 w-full rounded-md border border-border bg-background px-2.5 py-1 text-[12px] outline-none focus-visible:border-primary-border" />
        <textarea v-model="body" maxlength="500" placeholder="正文，支持换行"
          class="min-h-20 w-full rounded-md border border-border bg-background px-2.5 py-2 text-[12px] outline-none focus-visible:border-primary-border" />
        <div class="flex flex-wrap items-center gap-2">
          <select v-model="level" class="h-8 rounded-md border border-border bg-background px-2 text-[12px]">
            <option v-for="item in LEVELS" :key="item.key" :value="item.key">{{ item.label }}</option>
          </select>
          <label class="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <input v-model="pinned" type="checkbox" class="size-3.5 accent-primary" />置顶
          </label>
          <Button size="sm" class="ml-auto h-8 text-[12px]" :disabled="!title.trim() || !body.trim()" @click="publish">发布</Button>
        </div>
      </div>
    </section>

    <section>
      <h2 class="text-[13px] font-medium">全部公告</h2>
      <p v-if="loading && rows.length === 0" class="mt-2 text-[12px] text-muted-foreground">载入中…</p>
      <p v-else-if="rows.length === 0" class="mt-2 text-[12px] text-muted-foreground">还没有发过公告。</p>
      <div v-else class="mt-2 space-y-2">
        <div v-for="row in rows" :key="row.id" class="rounded-lg border border-card-border px-3.5 py-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[13px]">{{ row.title }}</span>
            <span v-if="row.pinned" class="rounded-sm bg-accent/20 px-1 text-[10px] text-accent">置顶</span>
            <span class="rounded-sm px-1 text-[10px]" :class="levelClass(row.level)">
              {{ LEVELS.find((item) => item.key === row.level)?.label ?? row.level }}
            </span>
            <span class="text-[10px] text-muted-foreground">{{ formatTime(row.at) }}</span>
            <span class="ml-auto flex items-center gap-1">
              <Button size="sm" variant="outline" class="h-7 text-[11px]" @click="toggle(row, 'pinned')">
                {{ row.pinned ? '取消置顶' : '置顶' }}
              </Button>
              <Button size="sm" variant="outline" class="h-7 text-[11px]" @click="toggle(row, 'active')">
                {{ row.active ? '下线' : '上线' }}
              </Button>
              <Button size="sm" variant="ghost" class="h-7 px-2" @click="pendingDelete = row">
                <Trash2 class="size-3.5 text-destructive" />
              </Button>
            </span>
          </div>
          <p class="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-muted-foreground">{{ row.body }}</p>
          <p v-if="!row.active" class="mt-1 text-[10px] text-muted-foreground">已下线，用户看不到</p>
        </div>
      </div>
    </section>

    <ConfirmDialog :open="!!pendingDelete" title="删除这条公告？"
      :description="pendingDelete ? `「${pendingDelete.title}」将被永久删除。只想暂时隐藏的话用「下线」。` : ''"
      confirm-text="删除" danger @cancel="pendingDelete = null" @confirm="remove" />
  </div>
</template>
