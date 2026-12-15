<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { FileUp, ImagePlus, Plus, Trash2, UploadCloud, X } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import ConfirmDialog from '@/components/admin/ConfirmDialog.vue';
import { useAdminUiStore } from '@/stores/adminUi';
import {
  adminDeleteQuestion, adminImportQuestions, adminListQuestions, adminSaveQuestion,
  adminToggleQuestion, adminUploadQuestionAsset, questionAssetUrl, type ICustomQuestion,
} from '@/lib/content';

const STAGES = [
  { id: 'preschool', name: '学前' }, { id: 'primary', name: '小学' },
  { id: 'junior', name: '初中' }, { id: 'senior', name: '高中' },
  { id: 'college', name: '大学' }, { id: 'career', name: '职业' },
];
const LEVELS = ['基础', '进阶', '挑战'] as const;
const ACCEPT_FILES = '.csv,.tsv,.txt,.json';

const EMPTY: ICustomQuestion = {
  stage: 'primary', subject: '', grade: '', topic: '', stem: '',
  options: ['', '', '', ''], answer: 0, explanation: '', image: '', level: '基础',
};

const TEMPLATE = [
  'stage,subject,grade,topic,level,stem,options,answer,explanation,image',
  '小学,数学,g1,加法,基础,1+1等于几？,1|2|3,2,答案是 2,',
  '高中,语文,,,进阶,下列哪句是诗？,白日依山尽|床前明月光,1,,',
].join('\n');

const ui = useAdminUiStore();
const rows = ref<ICustomQuestion[]>([]);
const loading = ref(true);
const form = ref<ICustomQuestion>({ ...EMPTY, options: [...EMPTY.options] });
const editing = ref<string | null>(null);
const pendingDelete = ref<ICustomQuestion | null>(null);
const importStage = ref('primary');
const importSubject = ref('');
const importing = ref(false);
const importResult = ref<{ message: string; created: number; errors: string[] } | null>(null);
const dragOver = ref(false);
const assetUploading = ref(false);

async function load() {
  loading.value = true;
  try {
    const data = await adminListQuestions();
    rows.value = data.questions ?? [];
  } catch (e) {
    ui.notify(e instanceof Error ? e.message : '加载失败', 'error');
  } finally {
    loading.value = false;
  }
}
onMounted(() => load());

function setField(key: keyof ICustomQuestion, value: unknown) {
  (form.value as any)[key] = value;
}
function setOption(i: number, value: string) {
  form.value.options = form.value.options.map((o, idx) => (idx === i ? value : o));
}
function edit(row: ICustomQuestion) {
  editing.value = row.id ?? null;
  form.value = { ...row, options: [...row.options] };
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function reset() {
  editing.value = null;
  form.value = { ...EMPTY, options: [...EMPTY.options] };
}

async function save() {
  const options = form.value.options.map((o) => o.trim()).filter(Boolean);
  if (!form.value.subject.trim()) { ui.notify('科目不能为空', 'error'); return; }
  if (!form.value.stem.trim()) { ui.notify('题干不能为空', 'error'); return; }
  if (options.length < 2) { ui.notify('至少填写两个选项', 'error'); return; }
  if (form.value.answer < 0 || form.value.answer >= options.length) { ui.notify('答案序号超出选项范围', 'error'); return; }
  const result = await ui.run(() => adminSaveQuestion({
    ...form.value,
    id: editing.value || undefined,
    options,
    subject: form.value.subject.trim(),
    stem: form.value.stem.trim(),
  }));
  if (result?.ok) {
    ui.notify(editing.value ? '题目已更新，学生刷新后生效' : '题目已新增，学生刷新后生效');
    reset();
    load();
  } else if (result) ui.notify(result.message, 'error');
}

async function toggle(row: ICustomQuestion) {
  if (!row.id) return;
  const result = await ui.run(() => adminToggleQuestion(row.id!, !row.enabled));
  if (result?.ok) load();
}

async function remove() {
  if (!pendingDelete.value?.id) return;
  const result = await ui.run(() => adminDeleteQuestion(pendingDelete.value!.id!));
  if (result?.ok) { ui.notify('已删除'); load(); }
  pendingDelete.value = null;
}

async function doImport(file: File) {
  importResult.value = null;
  importing.value = true;
  const result = await ui.run(() => adminImportQuestions(file, { stage: importStage.value, subject: importSubject.value }));
  importing.value = false;
  if (!result) return;
  importResult.value = { message: result.message, created: result.created, errors: result.errors ?? [] };
  ui.notify(result.message, result.created > 0 ? 'ok' : 'error');
  if (result.created > 0) load();
}
function onPickFile(files: FileList | null) {
  const file = files?.[0];
  if (file) void doImport(file);
}
function downloadTemplate() {
  const blob = new Blob(['\ufeff' + TEMPLATE], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '题库导入模板.csv';
  a.click();
  URL.revokeObjectURL(url);
}
function onAssetPick(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) void uploadAsset(file);
  input.value = '';
}
async function uploadAsset(file: File) {
  assetUploading.value = true;
  const result = await ui.run(() => adminUploadQuestionAsset(file));
  assetUploading.value = false;
  if (result?.ok && result.src) {
    setField('image', result.src);
    ui.notify('配图已上传');
  } else if (result) ui.notify(result.message ?? '配图上传失败', 'error');
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="font-serif text-lg">题库补充</h1>
      <p class="mt-0.5 text-[11px] text-muted-foreground">可单题填写，也可上传文件批量导入。</p>
    </div>

    <!-- 上传文件批量导入 -->
    <section class="rounded-xl border border-card-border bg-card p-4">
      <div class="flex items-center gap-2">
        <FileUp class="size-4 text-muted-foreground" />
        <h2 class="text-[13px] font-medium">上传文件批量补充</h2>
        <button type="button" class="ml-auto text-[11px] text-muted-foreground underline underline-offset-4 hover:text-foreground" @click="downloadTemplate">
          下载 CSV 模板
        </button>
      </div>
      <p class="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        支持 CSV / TSV / TXT / JSON，单次最多 500 道、2MB。选项用 <code class="rounded bg-secondary px-1">|</code> 分隔，答案填选项序号（从 1 开始）。
        文件里没写学段/科目时，用下面的默认值补齐；图片先用「题干配图」上传，再把返回的 <code class="rounded bg-secondary px-1">question-assets/xxx</code> 填进 image 列。
      </p>

      <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <label class="block">
          <span class="text-[11px] text-muted-foreground">默认学段（文件未指定时）</span>
          <select v-model="importStage" class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]">
            <option v-for="s in STAGES" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">默认科目（文件未指定时）</span>
          <input v-model="importSubject" placeholder="如：数学"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border" />
        </label>
      </div>

      <label
        class="mt-3 flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors"
        :class="dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/60 hover:bg-secondary/50'"
        @dragover.prevent="dragOver = true" @dragleave.prevent="dragOver = false"
        @drop.prevent="dragOver = false; onPickFile(($event as DragEvent).dataTransfer?.files ?? null)">
        <UploadCloud class="size-5 text-muted-foreground" />
        <span class="text-[12px] text-foreground">{{ importing ? '正在导入…' : '点击选择文件，或把文件拖到这里' }}</span>
        <span class="text-[11px] text-muted-foreground">.csv / .tsv / .txt / .json</span>
        <input type="file" :accept="ACCEPT_FILES" class="sr-only" :disabled="importing"
          @change="onPickFile(($event.target as HTMLInputElement).files); ($event.target as HTMLInputElement).value = ''" />
      </label>

      <div v-if="importResult" class="mt-3 rounded-md border border-border bg-secondary/50 px-3 py-2">
        <p class="text-[11px] text-foreground">{{ importResult.message }}</p>
        <ul v-if="importResult.errors.length" class="mt-1.5 space-y-0.5">
          <li v-for="(err, i) in importResult.errors.slice(0, 10)" :key="i" class="text-[11px] text-destructive">{{ err }}</li>
          <li v-if="importResult.errors.length > 10" class="text-[11px] text-muted-foreground">
            还有 {{ importResult.errors.length - 10 }} 条未显示…
          </li>
        </ul>
      </div>
    </section>

    <!-- 单题表单 -->
    <section class="rounded-xl border border-card-border bg-card p-4">
      <div class="flex items-center gap-2">
        <Plus class="size-4 text-muted-foreground" />
        <h2 class="text-[13px] font-medium">{{ editing ? '编辑题目' : '新增题目' }}</h2>
        <button v-if="editing" type="button" class="ml-auto text-[11px] text-muted-foreground hover:text-foreground" @click="reset">取消编辑</button>
      </div>

      <div class="mt-3 grid gap-3 sm:grid-cols-3">
        <label class="block">
          <span class="text-[11px] text-muted-foreground">学段</span>
          <select :value="form.stage" class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
            @change="setField('stage', ($event.target as HTMLSelectElement).value)">
            <option v-for="s in STAGES" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">科目</span>
          <input :value="form.subject" placeholder="如：数学"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @input="setField('subject', ($event.target as HTMLInputElement).value)" />
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">年级（可选）</span>
          <input :value="form.grade" placeholder="如：g1"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @input="setField('grade', ($event.target as HTMLInputElement).value)" />
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">知识点（可选）</span>
          <input :value="form.topic" placeholder="知识点标识"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @input="setField('topic', ($event.target as HTMLInputElement).value)" />
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">难度</span>
          <select :value="form.level" class="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
            @change="setField('level', ($event.target as HTMLSelectElement).value)">
            <option v-for="l in LEVELS" :key="l" :value="l">{{ l }}</option>
          </select>
        </label>
        <label class="block">
          <span class="text-[11px] text-muted-foreground">正确答案（选项序号，从1开始）</span>
          <input type="number" min="1" :max="form.options.length" :value="form.answer + 1"
            class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @input="setField('answer', Math.max(0, Number(($event.target as HTMLInputElement).value) - 1))" />
        </label>
      </div>

      <label class="mt-3 block">
        <span class="text-[11px] text-muted-foreground">题干</span>
        <textarea :value="form.stem" placeholder="输入题干"
          class="mt-1 min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-[12px] outline-none focus-visible:border-primary-border"
          @input="setField('stem', ($event.target as HTMLTextAreaElement).value)" />
      </label>

      <!-- 题干配图 -->
      <div class="mt-3">
        <span class="text-[11px] text-muted-foreground">题干配图（可选，png/jpg/webp/gif/bmp，≤8MB）</span>
        <div class="mt-1 flex items-center gap-2">
          <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
            :class="assetUploading ? 'pointer-events-none opacity-60' : ''">
            <ImagePlus class="size-3" />
            {{ assetUploading ? '上传中…' : '上传图片' }}
            <input type="file" accept="image/*" class="sr-only" :disabled="assetUploading"
              @change="onAssetPick" />
          </label>
          <div v-if="form.image" class="flex items-center gap-2">
            <img :src="questionAssetUrl(form.image)" alt="题干配图预览" class="h-10 max-w-[120px] rounded border border-border object-contain" />
            <button type="button" aria-label="移除配图" class="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive" @click="setField('image', '')">
              <X class="size-3" />
            </button>
          </div>
        </div>
      </div>

      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <label v-for="(opt, i) in form.options" :key="i" class="flex items-center gap-2">
          <span class="grid size-6 shrink-0 place-items-center rounded-full border text-[11px]"
            :class="form.answer === i ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground'">{{ i + 1 }}</span>
          <input :value="opt" :placeholder="`选项 ${i + 1}`"
            class="h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border"
            @input="setOption(i, ($event.target as HTMLInputElement).value)" />
        </label>
      </div>
      <div class="mt-2 flex gap-2">
        <Button type="button" size="sm" variant="outline" class="h-7 text-[11px]" @click="setField('options', [...form.options, ''])">+ 选项</Button>
        <Button v-if="form.options.length > 2" type="button" size="sm" variant="outline" class="h-7 text-[11px]" @click="setField('options', form.options.slice(0, -1))">- 选项</Button>
      </div>

      <label class="mt-3 block">
        <span class="text-[11px] text-muted-foreground">解析（可选）</span>
        <input :value="form.explanation" placeholder="答案解析"
          class="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[12px] outline-none focus-visible:border-primary-border"
          @input="setField('explanation', ($event.target as HTMLInputElement).value)" />
      </label>

      <div class="mt-3 flex justify-end">
        <Button size="sm" class="h-8 text-[11px]" @click="save">{{ editing ? '保存修改' : '新增题目' }}</Button>
      </div>
    </section>

    <section>
      <h2 class="text-[13px] font-medium">已补充题目（{{ rows.length }}）</h2>
      <p v-if="loading" class="mt-3 text-[12px] text-muted-foreground">载入中…</p>
      <p v-else-if="rows.length === 0" class="mt-3 text-[12px] text-muted-foreground">还没有补充题目。</p>
      <ul v-else class="mt-2 divide-y divide-border rounded-xl border border-card-border">
        <li v-for="row in rows" :key="row.id" class="px-3 py-2.5">
          <div class="flex items-start gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                <span class="rounded-sm bg-secondary px-1">{{ STAGES.find((s) => s.id === row.stage)?.name ?? row.stage }}</span>
                <span>{{ row.subject }}</span><span>{{ row.level }}</span>
                <span v-if="row.image" class="rounded-sm bg-secondary px-1">配图</span>
                <span v-if="!row.enabled" class="rounded-sm bg-muted px-1">停用</span>
              </div>
              <p class="mt-1 truncate text-[12px]">{{ row.stem }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <button type="button" class="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground" @click="toggle(row)">
                {{ row.enabled ? '停用' : '启用' }}
              </button>
              <button type="button" class="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground" @click="edit(row)">编辑</button>
              <button type="button" aria-label="删除" class="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive" @click="pendingDelete = row">
                <Trash2 class="size-3" />
              </button>
            </div>
          </div>
        </li>
      </ul>
    </section>

    <ConfirmDialog :open="!!pendingDelete" title="删除题目" description="确认删除这道题？此操作不可撤销。"
      confirm-text="删除" @cancel="pendingDelete = null" @confirm="remove" />
  </div>
</template>
