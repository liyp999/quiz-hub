<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ArrowDown, ArrowUp, Music2, Trash2, Upload } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import ConfirmDialog from '@/components/admin/ConfirmDialog.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import { adminDeleteTrack, adminListTracks, adminReorderTracks, adminSaveTrack, adminUploadAudio, type ITrackRow } from '@/lib/content';

const TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'];

const ui = useAdminUiStore();
const rows = ref<ITrackRow[]>([]);
const loading = ref(true);
const pendingDelete = ref<ITrackRow | null>(null);
const editing = ref<string | null>(null);
const title = ref('');
const artist = ref('');
const note = ref('');
const tone = ref(TONES[0]);
const src = ref('');
const audioFile = ref<File | null>(null);
const uploading = ref(false);
const fileRef = ref<HTMLInputElement | null>(null);

async function load() {
  loading.value = true;
  try {
    const data = await adminListTracks();
    rows.value = data.tracks ?? [];
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}
onMounted(() => load());

function resetForm() {
  editing.value = null;
  title.value = ''; artist.value = ''; note.value = ''; tone.value = TONES[0]; src.value = ''; audioFile.value = null;
  if (fileRef.value) fileRef.value.value = '';
}
function edit(row: ITrackRow) {
  editing.value = row.id;
  title.value = row.title; artist.value = row.artist; note.value = row.note;
  tone.value = TONES.includes(row.tone) ? row.tone : TONES[0];
  src.value = row.src; audioFile.value = null;
}
async function pickFile() {
  if (!audioFile.value) return;
  uploading.value = true;
  try {
    const res = await ui.run(() => adminUploadAudio(audioFile.value!));
    if (res?.ok && res.src) {
      src.value = res.src;
      ui.notify('音频已上传，记得点保存');
    }
  } finally {
    uploading.value = false;
  }
}
async function save() {
  if (!title.value.trim()) { ui.notify('曲名不能为空', 'error'); return; }
  if (!editing.value && !src.value) { ui.notify('请先上传音频', 'error'); return; }
  const result = await ui.run(() => adminSaveTrack({
    id: editing.value || undefined,
    title: title.value.trim(), artist: artist.value.trim(), note: note.value.trim(),
    tone: tone.value, src: editing.value ? (src.value || undefined) : src.value,
  }));
  if (result?.ok) {
    ui.notify(editing.value ? '已更新曲目' : '已新增曲目');
    resetForm();
    load();
  } else if (result) ui.notify(result.message, 'error');
}
async function toggleEnabled(row: ITrackRow) {
  const result = await ui.run(() => adminSaveTrack({
    id: row.id, title: row.title, artist: row.artist, note: row.note,
    tone: row.tone, enabled: !row.enabled,
  }));
  if (result?.ok) load();
}
async function move(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= rows.value.length) return;
  const next = [...rows.value];
  [next[index], next[target]] = [next[target], next[index]];
  rows.value = next;
  const result = await ui.run(() => adminReorderTracks(next.map((r) => r.id)));
  if (!result?.ok) load();
}
async function remove() {
  if (!pendingDelete.value) return;
  const result = await ui.run(() => adminDeleteTrack(pendingDelete.value!.id));
  if (result?.ok) { ui.notify('已删除'); load(); }
  pendingDelete.value = null;
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="font-serif text-lg">音乐</h1>
      <p class="mt-0.5 text-[11px] text-muted-foreground">
        站内曲目由这里统一维护：上传音频、增删曲目、改名排序。保存后用户端刷新即可听到，用户无需自行导入。
      </p>
    </div>

    <!-- 表单 -->
    <section class="rounded-xl border border-card-border bg-card p-4">
      <div class="flex items-center gap-2">
        <Music2 class="size-4 text-muted-foreground" />
        <h2 class="text-[13px] font-medium">{{ editing ? '编辑曲目' : '新增曲目' }}</h2>
        <button v-if="editing" type="button" class="ml-auto text-[11px] text-muted-foreground hover:text-foreground" @click="resetForm">取消编辑</button>
      </div>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <label class="block">
          <span class="text-[11px] text-muted-foreground">曲名</span>
          <input v-model="title" placeholder="如：晨光"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border" />
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">分组 / 作者</span>
          <input v-model="artist" placeholder="如：晨光钢琴"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border" />
        </label>
      </div>
      <label class="mt-3 block">
        <span class="text-[11px] text-muted-foreground">简介</span>
        <input v-model="note" placeholder="一句适合什么场景听的说明"
          class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border" />
      </label>
      <div class="mt-3 flex flex-wrap items-end gap-3">
        <label class="block">
          <span class="text-[11px] text-muted-foreground">封面色</span>
          <div class="mt-1 flex gap-1">
            <button v-for="t in TONES" :key="t" type="button" :aria-label="`选择${t}`"
              class="size-6 rounded-md border" :class="[t, tone === t ? 'ring-2 ring-primary' : 'border-border']" @click="tone = t" />
          </div>
        </label>
        <div class="flex-1">
          <span class="text-[11px] text-muted-foreground">音频</span>
          <div class="mt-1 flex items-center gap-2">
            <input ref="fileRef" type="file" accept="audio/*" class="hidden"
              @change="audioFile = ($event.target as HTMLInputElement).files?.[0] ?? null" />
            <Button type="button" size="sm" variant="outline" class="h-8 text-[11px]" @click="fileRef?.click()">
              <Upload class="mr-1 size-3" />选择文件
            </Button>
            <Button v-if="audioFile" type="button" size="sm" variant="outline" class="h-8 text-[11px]" :disabled="uploading" @click="pickFile">
              {{ uploading ? '上传中…' : '上传' }}
            </Button>
            <span v-if="src" class="truncate font-mono text-[10px] text-muted-foreground">{{ src }}</span>
          </div>
        </div>
        <Button size="sm" class="h-8 text-[11px]" :disabled="uploading" @click="save">保存</Button>
      </div>
    </section>

    <!-- 列表 -->
    <section>
      <h2 class="text-[13px] font-medium">曲目列表（{{ rows.length }}）</h2>
      <p v-if="loading" class="mt-3 text-[12px] text-muted-foreground">载入中…</p>
      <p v-else-if="rows.length === 0" class="mt-3 text-[12px] text-muted-foreground">还没有曲目，先在上方上传音频并新增一首。</p>
      <ul v-else class="mt-2 divide-y divide-border rounded-xl border border-card-border">
        <li v-for="(row, i) in rows" :key="row.id" class="flex items-center gap-2 px-3 py-2">
          <span class="size-7 shrink-0 rounded-md border border-border" :class="row.tone" aria-hidden />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <span class="truncate text-[12px]">{{ row.title }}</span>
              <span v-if="row.origin === 'custom'" class="rounded-sm bg-primary/15 px-1 font-mono text-[9px] text-primary">新增</span>
              <span v-if="!row.enabled" class="rounded-sm bg-muted px-1 font-mono text-[9px] text-muted-foreground">停用</span>
            </div>
            <p class="truncate text-[10px] text-muted-foreground">{{ row.artist }} · {{ row.src }}</p>
          </div>
          <div class="flex shrink-0 items-center gap-0.5">
            <button type="button" aria-label="上移" class="grid size-6 place-items-center rounded text-muted-foreground hover:bg-secondary" @click="move(i, -1)"><ArrowUp class="size-3" /></button>
            <button type="button" aria-label="下移" class="grid size-6 place-items-center rounded text-muted-foreground hover:bg-secondary" @click="move(i, 1)"><ArrowDown class="size-3" /></button>
            <button type="button" class="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground" @click="toggleEnabled(row)">{{ row.enabled ? '停用' : '启用' }}</button>
            <button type="button" class="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground" @click="edit(row)">编辑</button>
            <button type="button" aria-label="删除" class="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive" @click="pendingDelete = row"><Trash2 class="size-3" /></button>
          </div>
        </li>
      </ul>
    </section>

    <ConfirmDialog :open="!!pendingDelete" title="删除曲目"
      :description="pendingDelete ? `确认删除《${pendingDelete.title}》？此操作不可撤销。` : ''"
      confirm-text="删除" @cancel="pendingDelete = null" @confirm="remove" />
  </div>
</template>
