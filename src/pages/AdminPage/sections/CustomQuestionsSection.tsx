import { useCallback, useEffect, useState } from 'react';
import { FileUp, ImagePlus, Plus, Trash2, UploadCloud, X } from 'lucide-react';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminUi } from '@/lib/admin-ui';
import {
  adminDeleteQuestion,
  adminImportQuestions,
  adminListQuestions,
  adminSaveQuestion,
  adminToggleQuestion,
  adminUploadQuestionAsset,
  questionAssetUrl,
  type ICustomQuestion,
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

export default function CustomQuestionsSection() {
  const { run, notify } = useAdminUi();
  const [rows, setRows] = useState<ICustomQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<ICustomQuestion>({ ...EMPTY, options: [...EMPTY.options] });
  const [editing, setEditing] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ICustomQuestion | null>(null);
  // 批量导入
  const [importStage, setImportStage] = useState('primary');
  const [importSubject, setImportSubject] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ message: string; created: number; errors: string[] } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [assetUploading, setAssetUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminListQuestions();
      setRows(data.questions ?? []);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const setField = (key: keyof ICustomQuestion, value: unknown) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setOption = (i: number, value: string) =>
    setForm((prev) => ({ ...prev, options: prev.options.map((o, idx) => idx === i ? value : o) }));

  const edit = (row: ICustomQuestion) => {
    setEditing(row.id ?? null);
    setForm({ ...row, options: [...row.options] });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => { setEditing(null); setForm({ ...EMPTY, options: [...EMPTY.options] }); };

  const save = async () => {
    const options = form.options.map((o) => o.trim()).filter(Boolean);
    if (!form.subject.trim()) { notify('科目不能为空', 'error'); return; }
    if (!form.stem.trim()) { notify('题干不能为空', 'error'); return; }
    if (options.length < 2) { notify('至少填写两个选项', 'error'); return; }
    if (form.answer < 0 || form.answer >= options.length) { notify('答案序号超出选项范围', 'error'); return; }
    const result = await run(() => adminSaveQuestion({
      ...form,
      id: editing || undefined,
      options,
      subject: form.subject.trim(),
      stem: form.stem.trim(),
    }));
    if (result?.ok) {
      notify(editing ? '题目已更新，学生刷新后生效' : '题目已新增，学生刷新后生效');
      reset();
      load();
    } else if (result) {
      notify(result.message, 'error');
    }
  };

  const toggle = async (row: ICustomQuestion) => {
    if (!row.id) return;
    const result = await run(() => adminToggleQuestion(row.id!, !row.enabled));
    if (result?.ok) load();
  };

  const remove = async () => {
    if (!pendingDelete?.id) return;
    const result = await run(() => adminDeleteQuestion(pendingDelete.id!));
    if (result?.ok) { notify('已删除'); load(); }
    setPendingDelete(null);
  };

  const doImport = async (file: File) => {
    setImportResult(null);
    setImporting(true);
    const result = await run(() => adminImportQuestions(file, { stage: importStage, subject: importSubject }));
    setImporting(false);
    if (!result) return;
    setImportResult({ message: result.message, created: result.created, errors: result.errors ?? [] });
    notify(result.message, result.created > 0 ? 'ok' : 'error');
    if (result.created > 0) load();
  };

  const onPickFile = (files: FileList | null) => {
    const file = files?.[0];
    if (file) void doImport(file);
  };

  const downloadTemplate = () => {
    const blob = new Blob(['\ufeff' + TEMPLATE], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '题库导入模板.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadAsset = async (file: File) => {
    setAssetUploading(true);
    const result = await run(() => adminUploadQuestionAsset(file));
    setAssetUploading(false);
    if (result?.ok && result.src) {
      setField('image', result.src);
      notify('配图已上传');
    } else if (result) {
      notify(result.message ?? '配图上传失败', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-lg">题库补充</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          可单题填写，也可上传文件批量导入；叠加到内置题库之上，学生刷新页面即可抽到。内置题库保持不动。
        </p>
      </div>

      {/* ── 上传文件批量导入 ── */}
      <section className="rounded-xl border border-card-border bg-card p-4">
        <div className="flex items-center gap-2">
          <FileUp className="size-4 text-muted-foreground" />
          <h2 className="text-[13px] font-medium">上传文件批量补充</h2>
          <button
            type="button"
            onClick={downloadTemplate}
            className="ml-auto text-[11px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            下载 CSV 模板
          </button>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          支持 CSV / TSV / TXT / JSON，单次最多 500 道、2MB。选项用 <code className="rounded bg-secondary px-1">|</code> 分隔，答案填选项序号（从 1 开始）。
          文件里没写学段/科目时，用下面的默认值补齐；图片先用「题干配图」上传，再把返回的 <code className="rounded bg-secondary px-1">question-assets/xxx</code> 填进 image 列。
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] text-muted-foreground">默认学段（文件未指定时）</span>
            <select
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
              value={importStage}
              onChange={(e) => setImportStage(e.target.value)}
            >
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">默认科目（文件未指定时）</span>
            <Input className="mt-1" value={importSubject} onChange={(e) => setImportSubject(e.target.value)} placeholder="如：数学" />
          </label>
        </div>

        <label
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); onPickFile(e.dataTransfer.files); }}
          className={`mt-3 flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/60 hover:bg-secondary/50'}`}
        >
          <UploadCloud className="size-5 text-muted-foreground" />
          <span className="text-[12px] text-foreground">{importing ? '正在导入…' : '点击选择文件，或把文件拖到这里'}</span>
          <span className="text-[11px] text-muted-foreground">.csv / .tsv / .txt / .json</span>
          <input
            type="file"
            accept={ACCEPT_FILES}
            className="sr-only"
            disabled={importing}
            onChange={(e) => { onPickFile(e.target.files); e.target.value = ''; }}
          />
        </label>

        {importResult ? (
          <div className="mt-3 rounded-md border border-border bg-secondary/50 px-3 py-2">
            <p className="text-[11px] text-foreground">{importResult.message}</p>
            {importResult.errors.length ? (
              <ul className="mt-1.5 space-y-0.5">
                {importResult.errors.slice(0, 10).map((err, i) => (
                  <li key={i} className="text-[11px] text-destructive">{err}</li>
                ))}
                {importResult.errors.length > 10 ? (
                  <li className="text-[11px] text-muted-foreground">还有 {importResult.errors.length - 10} 条未显示…</li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* ── 单题表单 ── */}
      <section className="rounded-xl border border-card-border bg-card p-4">
        <div className="flex items-center gap-2">
          <Plus className="size-4 text-muted-foreground" />
          <h2 className="text-[13px] font-medium">{editing ? '编辑题目' : '新增题目'}</h2>
          {editing ? (
            <button type="button" onClick={reset} className="ml-auto text-[11px] text-muted-foreground hover:text-foreground">取消编辑</button>
          ) : null}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] text-muted-foreground">学段</span>
            <select
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
              value={form.stage}
              onChange={(e) => setField('stage', e.target.value)}
            >
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">科目</span>
            <Input className="mt-1" value={form.subject} onChange={(e) => setField('subject', e.target.value)} placeholder="如：数学" />
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">年级（可选）</span>
            <Input className="mt-1" value={form.grade} onChange={(e) => setField('grade', e.target.value)} placeholder="如：g1" />
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">知识点（可选）</span>
            <Input className="mt-1" value={form.topic} onChange={(e) => setField('topic', e.target.value)} placeholder="知识点标识" />
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">难度</span>
            <select
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-[12px]"
              value={form.level}
              onChange={(e) => setField('level', e.target.value)}
            >
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">正确答案（选项序号，从1开始）</span>
            <Input
              className="mt-1"
              type="number"
              min={1}
              max={form.options.length}
              value={form.answer + 1}
              onChange={(e) => setField('answer', Math.max(0, Number(e.target.value) - 1))}
            />
          </label>
        </div>

        <label className="mt-3 block">
          <span className="text-[11px] text-muted-foreground">题干</span>
          <textarea
            className="mt-1 min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-[12px]"
            value={form.stem}
            onChange={(e) => setField('stem', e.target.value)}
            placeholder="输入题干"
          />
        </label>

        {/* 题干配图 */}
        <div className="mt-3">
          <span className="text-[11px] text-muted-foreground">题干配图（可选，png/jpg/webp/gif/bmp，≤8MB）</span>
          <div className="mt-1 flex items-center gap-2">
            <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground ${assetUploading ? 'pointer-events-none opacity-60' : ''}`}>
              <ImagePlus className="size-3" />
              {assetUploading ? '上传中…' : '上传图片'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={assetUploading}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadAsset(f); e.target.value = ''; }}
              />
            </label>
            {form.image ? (
              <div className="flex items-center gap-2">
                <img src={questionAssetUrl(form.image)} alt="题干配图预览" className="h-10 max-w-[120px] rounded border border-border object-contain" />
                <button type="button" onClick={() => setField('image', '')} className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive" aria-label="移除配图">
                  <X className="size-3" />
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {form.options.map((opt, i) => (
            <label key={i} className="flex items-center gap-2">
              <span className={`grid size-6 shrink-0 place-items-center rounded-full border text-[11px] ${form.answer === i ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground'}`}>
                {i + 1}
              </span>
              <Input
                className="h-8 text-[12px]"
                value={opt}
                onChange={(e) => setOption(i, e.target.value)}
                placeholder={`选项 ${i + 1}`}
              />
            </label>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => setField('options', [...form.options, ''])}>+ 选项</Button>
          {form.options.length > 2 ? (
            <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => setField('options', form.options.slice(0, -1))}>- 选项</Button>
          ) : null}
        </div>

        <label className="mt-3 block">
          <span className="text-[11px] text-muted-foreground">解析（可选）</span>
          <Input className="mt-1" value={form.explanation} onChange={(e) => setField('explanation', e.target.value)} placeholder="答案解析" />
        </label>

        <div className="mt-3 flex justify-end">
          <Button size="sm" className="h-8 text-[11px]" onClick={() => void save()}>{editing ? '保存修改' : '新增题目'}</Button>
        </div>
      </section>

      <section>
        <h2 className="text-[13px] font-medium">已补充题目（{rows.length}）</h2>
        {loading ? (
          <p className="mt-3 text-[12px] text-muted-foreground">载入中…</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 text-[12px] text-muted-foreground">还没有补充题目。</p>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-xl border border-card-border">
            {rows.map((row) => (
              <li key={row.id} className="px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                      <span className="rounded-sm bg-secondary px-1">{STAGES.find((s) => s.id === row.stage)?.name ?? row.stage}</span>
                      <span>{row.subject}</span>
                      <span>{row.level}</span>
                      {row.image ? <span className="rounded-sm bg-secondary px-1">配图</span> : null}
                      {!row.enabled ? <span className="rounded-sm bg-muted px-1">停用</span> : null}
                    </div>
                    <p className="mt-1 truncate text-[12px]">{row.stem}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => toggle(row)} className="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground">
                      {row.enabled ? '停用' : '启用'}
                    </button>
                    <button type="button" onClick={() => edit(row)} className="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground">编辑</button>
                    <button type="button" onClick={() => setPendingDelete(row)} className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive" aria-label="删除"><Trash2 className="size-3" /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pendingDelete ? (
        <ConfirmDialog
          open
          title="删除题目"
          description={`确认删除这道题？此操作不可撤销。`}
          confirmText="删除"
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void remove()}
        />
      ) : null}
    </div>
  );
}
