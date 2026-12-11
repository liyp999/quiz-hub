import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Music2, Trash2, Upload } from 'lucide-react';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminUi } from '@/lib/admin-ui';
import {
  adminDeleteTrack,
  adminListTracks,
  adminReorderTracks,
  adminSaveTrack,
  adminUploadAudio,
  type ITrackRow,
} from '@/lib/content';

const TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5'];

export default function MusicSection() {
  const { run, notify } = useAdminUi();
  const [rows, setRows] = useState<ITrackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<ITrackRow | null>(null);

  // 新增/编辑表单
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [note, setNote] = useState('');
  const [tone, setTone] = useState(TONES[0]);
  const [src, setSrc] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminListTracks();
      setRows(data.tracks ?? []);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const resetForm = () => {
    setEditing(null);
    setTitle(''); setArtist(''); setNote(''); setTone(TONES[0]); setSrc(''); setAudioFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const edit = (row: ITrackRow) => {
    setEditing(row.id);
    setTitle(row.title); setArtist(row.artist); setNote(row.note);
    setTone(TONES.includes(row.tone) ? row.tone : TONES[0]);
    setSrc(row.src); setAudioFile(null);
  };

  const pickFile = async () => {
    if (!audioFile) return;
    setUploading(true);
    try {
      const res = await run(() => adminUploadAudio(audioFile));
      if (res?.ok && res.src) {
        setSrc(res.src);
        notify('音频已上传，记得点保存');
      }
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!title.trim()) { notify('曲名不能为空', 'error'); return; }
    if (!editing && !src) { notify('请先上传音频', 'error'); return; }
    const result = await run(() => adminSaveTrack({
      id: editing || undefined,
      title: title.trim(), artist: artist.trim(), note: note.trim(),
      tone, src: editing ? (src || undefined) : src,
    }));
    if (result?.ok) {
      notify(editing ? '已更新曲目' : '已新增曲目');
      resetForm();
      load();
    } else if (result) {
      notify(result.message, 'error');
    }
  };

  const toggleEnabled = async (row: ITrackRow) => {
    const result = await run(() => adminSaveTrack({
      id: row.id, title: row.title, artist: row.artist, note: row.note,
      tone: row.tone, enabled: !row.enabled,
    }));
    if (result?.ok) load();
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    setRows(next);
    const result = await run(() => adminReorderTracks(next.map((r) => r.id)));
    if (!result?.ok) load();
  };

  const remove = async () => {
    if (!pendingDelete) return;
    const result = await run(() => adminDeleteTrack(pendingDelete.id));
    if (result?.ok) { notify('已删除'); load(); }
    setPendingDelete(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-lg">音乐</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          站内曲目由这里统一维护：上传音频、增删曲目、改名排序。保存后用户端刷新即可听到，用户无需自行导入。
        </p>
      </div>

      {/* 表单 */}
      <section className="rounded-xl border border-card-border bg-card p-4">
        <div className="flex items-center gap-2">
          <Music2 className="size-4 text-muted-foreground" />
          <h2 className="text-[13px] font-medium">{editing ? '编辑曲目' : '新增曲目'}</h2>
          {editing ? (
            <button type="button" onClick={resetForm} className="ml-auto text-[11px] text-muted-foreground hover:text-foreground">
              取消编辑
            </button>
          ) : null}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] text-muted-foreground">曲名</span>
            <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="如：晨光" />
          </label>
          <label className="block">
            <span className="text-[11px] text-muted-foreground">分组 / 作者</span>
            <Input className="mt-1" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="如：晨光钢琴" />
          </label>
        </div>
        <label className="mt-3 block">
          <span className="text-[11px] text-muted-foreground">简介</span>
          <Input className="mt-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="一句适合什么场景听的说明" />
        </label>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-[11px] text-muted-foreground">封面色</span>
            <div className="mt-1 flex gap-1">
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`size-6 rounded-md border ${t} ${tone === t ? 'ring-2 ring-primary' : 'border-border'}`}
                  aria-label={`选择${t}`}
                />
              ))}
            </div>
          </label>
          <div className="flex-1">
            <span className="text-[11px] text-muted-foreground">音频</span>
            <div className="mt-1 flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
              />
              <Button type="button" size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => fileRef.current?.click()}>
                <Upload className="mr-1 size-3" />选择文件
              </Button>
              {audioFile ? (
                <Button type="button" size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => void pickFile()} disabled={uploading}>
                  {uploading ? '上传中…' : '上传'}
                </Button>
              ) : null}
              {src ? <span className="truncate font-mono text-[10px] text-muted-foreground">{src}</span> : null}
            </div>
          </div>
          <Button size="sm" className="h-8 text-[11px]" onClick={() => void save()} disabled={uploading}>保存</Button>
        </div>
      </section>

      {/* 列表 */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium">曲目列表（{rows.length}）</h2>
        </div>
        {loading ? (
          <p className="mt-3 text-[12px] text-muted-foreground">载入中…</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 text-[12px] text-muted-foreground">还没有曲目，先在上方上传音频并新增一首。</p>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-xl border border-card-border">
            {rows.map((row, i) => (
              <li key={row.id} className="flex items-center gap-2 px-3 py-2">
                <span className={`size-7 shrink-0 rounded-md border border-border ${row.tone}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[12px]">{row.title}</span>
                    {row.origin === 'custom' ? (
                      <span className="rounded-sm bg-primary/15 px-1 font-mono text-[9px] text-primary">新增</span>
                    ) : null}
                    {!row.enabled ? (
                      <span className="rounded-sm bg-muted px-1 font-mono text-[9px] text-muted-foreground">停用</span>
                    ) : null}
                  </div>
                  <p className="truncate text-[10px] text-muted-foreground">{row.artist} · {row.src}</p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" onClick={() => void move(i, -1)} className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-secondary" aria-label="上移"><ArrowUp className="size-3" /></button>
                  <button type="button" onClick={() => void move(i, 1)} className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-secondary" aria-label="下移"><ArrowDown className="size-3" /></button>
                  <button type="button" onClick={() => void toggleEnabled(row)} className="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground">
                    {row.enabled ? '停用' : '启用'}
                  </button>
                  <button type="button" onClick={() => edit(row)} className="rounded px-1.5 py-1 text-[10px] text-muted-foreground hover:text-foreground">编辑</button>
                  <button type="button" onClick={() => setPendingDelete(row)} className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/15 hover:text-destructive" aria-label="删除"><Trash2 className="size-3" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pendingDelete ? (
        <ConfirmDialog
          open
          title="删除曲目"
          description={`确认删除《${pendingDelete.title}》？此操作不可撤销。`}
          confirmText="删除"
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void remove()}
        />
      ) : null}
    </div>
  );
}
