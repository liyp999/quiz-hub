<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { ArchiveX, RotateCcw } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import {
  deleteOverride,
  listFlags,
  resolveFlag,
  upsertOverride,
  type AdminFlag,
  type AdminOverride,
} from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

const KIND_LABEL: Record<string, string> = { content: '题干有误', answer: '答案有误', typo: '错别字' };
const TABS = [
  { key: 'pending', label: '待处理' },
  { key: 'resolved', label: '已解决' },
  { key: 'rejected', label: '已驳回' },
];

const ui = useAdminUiStore();
const status = ref('pending');
const flags = ref<AdminFlag[]>([]);
const overrides = ref<AdminOverride[]>([]);
const loading = ref(true);

async function load() {
  loading.value = true;
  try {
    const data = await listFlags(status.value);
    flags.value = data.flags ?? [];
    overrides.value = data.overrides ?? [];
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}
watch(status, () => load());
onMounted(() => load());

async function resolve(row: AdminFlag, action: 'resolved' | 'rejected') {
  const result = await ui.run(() => resolveFlag(row.id, action));
  if (result?.ok) {
    ui.notify('已标记');
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function hideQuestion(row: AdminFlag) {
  const result = await ui.run(() =>
    upsertOverride({ questionId: row.question_id, action: 'hide', note: row.note || '管理员下架' }),
  );
  if (result?.ok) {
    ui.notify('已下架该题，学生不会再抽到');
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}

async function restore(row: AdminOverride) {
  const result = await ui.run(() => deleteOverride(row.question_id));
  if (result?.ok) {
    ui.notify('已恢复原题');
    load();
  } else if (result && !result.ok) ui.notify(result.message, 'error');
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="font-serif text-lg">题目</h1>
      <p class="mt-0.5 text-[11px] text-muted-foreground">处理题目反馈，可下架或修正某道题。</p>
    </div>

    <div class="flex gap-1">
      <button v-for="tab in TABS" :key="tab.key" type="button" @click="status = tab.key"
        :class="`rounded-full border px-3 py-1.5 text-[12px] transition-colors ${status === tab.key ? 'border-primary-border bg-primary/12 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`">
        {{ tab.label }}
      </button>
    </div>

    <p v-if="loading && flags.length === 0" class="text-[13px] text-muted-foreground">载入中…</p>
    <p v-else-if="flags.length === 0" class="text-[13px] text-muted-foreground">
      {{ status === 'pending' ? '没有待处理的题目反馈。' : '这里是空的。' }}
    </p>
    <div v-else class="space-y-2">
      <div v-for="row in flags" :key="row.id" class="rounded-lg border border-card-border px-3.5 py-2.5">
        <div class="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <span class="font-mono text-[11px] text-foreground">{{ row.question_id }}</span>
          <span class="rounded-sm bg-muted px-1 text-[10px]">{{ KIND_LABEL[row.kind] ?? row.kind }}</span>
          <span>{{ row.reporter_name || '用户' }}</span>
          <span>{{ formatTime(row.at) }}</span>
        </div>
        <p v-if="row.note" class="mt-1.5 text-[12px] leading-relaxed">{{ row.note }}</p>
        <div v-if="status === 'pending'" class="mt-2 flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" class="h-7 text-[11px]" @click="resolve(row, 'resolved')">标记已解决</Button>
          <Button size="sm" variant="outline" class="h-7 text-[11px]" @click="resolve(row, 'rejected')">驳回</Button>
          <Button size="sm" variant="destructive" class="h-7 text-[11px]" @click="hideQuestion(row)">
            <ArchiveX class="mr-1 size-3" />下架该题
          </Button>
        </div>
        <p v-else class="mt-1.5 text-[11px] text-muted-foreground">{{ row.status === 'resolved' ? '已解决' : '已驳回' }}</p>
      </div>
    </div>

    <section>
      <h2 class="text-[13px] font-medium">已下架 / 已覆盖的题目（{{ overrides.length }}）</h2>
      <p v-if="overrides.length === 0" class="mt-1.5 text-[12px] text-muted-foreground">暂无下架或修改的题目。</p>
      <div v-else class="mt-2 space-y-1.5">
        <div v-for="row in overrides" :key="row.question_id"
          class="flex flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-2 text-[11px]">
          <span class="font-mono text-foreground">{{ row.question_id }}</span>
          <span :class="row.action === 'hide' ? 'text-destructive' : 'text-warning'">
            {{ row.action === 'hide' ? '已下架' : '已覆盖' }}
          </span>
          <span class="text-muted-foreground">{{ row.note }}</span>
          <span class="text-muted-foreground/70">{{ formatTime(row.at) }}</span>
          <Button size="sm" variant="ghost" class="ml-auto h-6 px-1.5 text-[11px]" @click="restore(row)">
            <RotateCcw class="mr-1 size-3" />恢复原题
          </Button>
        </div>
      </div>
    </section>
  </div>
</template>
