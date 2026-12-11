import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminUi } from '@/lib/admin-ui';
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

export default function AnnouncementsSection() {
  const { run, notify } = useAdminUi();
  const [rows, setRows] = useState<AdminAnnouncement[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [level, setLevel] = useState('info');
  const [pinned, setPinned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<AdminAnnouncement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listAnnouncements();
      setRows(data.announcements ?? []);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const publish = async () => {
    const result = await run(() => createAnnouncement({ title, body, level, pinned }));
    if (result?.ok) {
      notify('已发布，首页立刻可见');
      setTitle('');
      setBody('');
      setPinned(false);
      setLevel('info');
      load();
    } else if (result && !result.ok) {
      notify(result.message, 'error');
    }
  };

  const toggle = async (row: AdminAnnouncement, field: 'active' | 'pinned') => {
    const next = field === 'active' ? !row.active : !row.pinned;
    const result = await run(() => updateAnnouncement(row.id, { [field]: next }));
    if (result?.ok) load();
  };

  const remove = async (row: AdminAnnouncement) => {
    const result = await run(() => deleteAnnouncement(row.id));
    if (result?.ok) {
      notify('已删除');
      setPendingDelete(null);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-lg">公告</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          生效中的公告会显示在首页顶部，用户可关闭单条，最多展示 5 条。
        </p>
      </div>

      <section className="rounded-lg border border-card-border p-3.5">
        <h2 className="text-[13px] font-medium">发一条新公告</h2>
        <div className="mt-2.5 space-y-2">
          <Input
            className="h-8 text-[12px]"
            placeholder="标题"
            value={title}
            maxLength={60}
            onChange={(event) => setTitle(event.target.value)}
          />
          <textarea
            className="min-h-20 w-full rounded-md border border-border bg-background px-2.5 py-2 text-[12px] outline-none focus-visible:border-primary-border"
            placeholder="正文，支持换行"
            value={body}
            maxLength={500}
            onChange={(event) => setBody(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-8 rounded-md border border-border bg-background px-2 text-[12px]"
              value={level}
              onChange={(event) => setLevel(event.target.value)}
            >
              {LEVELS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <input
                type="checkbox"
                className="size-3.5 accent-primary"
                checked={pinned}
                onChange={(event) => setPinned(event.target.checked)}
              />
              置顶
            </label>
            <Button
              size="sm"
              className="ml-auto h-8 text-[12px]"
              disabled={!title.trim() || !body.trim()}
              onClick={publish}
            >
              发布
            </Button>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-[13px] font-medium">全部公告</h2>
        {loading && rows.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted-foreground">载入中…</p>
        ) : rows.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted-foreground">还没有发过公告。</p>
        ) : (
          <div className="mt-2 space-y-2">
            {rows.map((row) => (
              <div key={row.id} className="rounded-lg border border-card-border px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px]">{row.title}</span>
                  {row.pinned ? (
                    <span className="rounded-sm bg-accent/20 px-1 text-[10px] text-accent">置顶</span>
                  ) : null}
                  <span
                    className={`rounded-sm px-1 text-[10px] ${
                      row.level === 'urgent'
                        ? 'bg-destructive/15 text-destructive'
                        : row.level === 'important'
                          ? 'bg-warning/15 text-warning'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {LEVELS.find((item) => item.key === row.level)?.label ?? row.level}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{formatTime(row.at)}</span>
                  <span className="ml-auto flex items-center gap-1">
                    <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => toggle(row, 'pinned')}>
                      {row.pinned ? '取消置顶' : '置顶'}
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => toggle(row, 'active')}>
                      {row.active ? '下线' : '上线'}
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setPendingDelete(row)}>
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-muted-foreground">
                  {row.body}
                </p>
                {!row.active ? <p className="mt-1 text-[10px] text-muted-foreground">已下线，用户看不到</p> : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!pendingDelete}
        title="删除这条公告？"
        description={pendingDelete ? `「${pendingDelete.title}」将被永久删除。只想暂时隐藏的话用「下线」。` : ''}
        confirmText="删除"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && remove(pendingDelete)}
      />
    </div>
  );
}
