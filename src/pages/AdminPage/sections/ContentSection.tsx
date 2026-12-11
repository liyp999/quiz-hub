import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Eye, EyeOff, Lock, Pin, Search, Trash2, Unlock } from 'lucide-react';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminUi } from '@/lib/admin-ui';
import {
  bulkDeletePosts,
  deleteReply,
  listPosts,
  listReplies,
  postAction,
  type AdminPostRow,
} from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

export default function ContentSection() {
  const { run, notify } = useAdminUi();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminPostRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [replies, setReplies] = useState<any[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<AdminPostRow | null>(null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listPosts({ q, filter, page });
      setRows(data.posts ?? []);
      setTotal(data.total ?? 0);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [q, filter, page, notify]);

  useEffect(() => {
    const timer = window.setTimeout(load, q ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, q]);

  const act = async (row: AdminPostRow, action: string) => {
    const result = await run(() => postAction(row.id, action));
    if (result?.ok) {
      notify(result.message || '已更新');
      load();
    } else if (result && !result.ok) {
      notify(result.message, 'error');
    }
  };

  const toggleReplies = async (row: AdminPostRow) => {
    if (expanded === row.id) {
      setExpanded(null);
      return;
    }
    setExpanded(row.id);
    setReplies([]);
    const data = await run(() => listReplies(row.id));
    if (data) setReplies(data.replies ?? []);
  };

  const removeReply = async (id: string) => {
    const result = await run(() => deleteReply(id));
    if (result?.ok) {
      notify('回复已删除');
      setReplies((prev) => prev.filter((item) => item.id !== id));
      load();
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pageCount = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h1 className="font-serif text-lg">内容</h1>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            共 {total} 条帖子 · 已选 {selected.size}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-8 w-48 pl-8 text-[12px]"
              placeholder="标题 / 正文 / 作者"
              value={q}
              onChange={(event) => {
                setPage(1);
                setQ(event.target.value);
              }}
            />
          </div>
          <select
            className="h-8 rounded-md border border-border bg-background px-2 text-[12px]"
            value={filter}
            onChange={(event) => {
              setPage(1);
              setFilter(event.target.value);
            }}
          >
            <option value="all">全部</option>
            <option value="hidden">已隐藏</option>
            <option value="pinned">已置顶</option>
          </select>
          {selected.size > 0 ? (
            <Button
              size="sm"
              variant="destructive"
              className="h-8 text-[11px]"
              onClick={() => setConfirmBulk(true)}
            >
              批量删除 {selected.size}
            </Button>
          ) : null}
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">载入中…</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">没有匹配的帖子。</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-card-border">
          {rows.map((row) => (
            <div key={row.id} className="border-b border-border/60 last:border-b-0">
              <div className="flex items-start gap-2 px-3 py-2.5">
                <input
                  type="checkbox"
                  className="mt-1 size-3.5 accent-primary"
                  checked={selected.has(row.id)}
                  onChange={() => toggleSelect(row.id)}
                  aria-label="选择帖子"
                />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleReplies(row)}
                    className="flex w-full items-start gap-1.5 text-left"
                  >
                    <ChevronDown
                      className={`mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform ${
                        expanded === row.id ? 'rotate-180' : ''
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className={`truncate text-[13px] ${row.hidden ? 'text-muted-foreground line-through' : ''}`}>
                          {row.title}
                        </span>
                        {row.pinned ? (
                          <span className="rounded-sm bg-accent/20 px-1 text-[10px] text-accent">置顶</span>
                        ) : null}
                        {row.locked ? (
                          <span className="rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">已锁定</span>
                        ) : null}
                        {row.reportCount > 0 ? (
                          <span className="rounded-sm bg-destructive/15 px-1 text-[10px] text-destructive">
                            被举报 {row.reportCount}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {row.author} · {formatTime(row.at)} · {row.replyCount} 回复 · {row.likes} 赞
                      </span>
                    </span>
                  </button>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconBtn
                    title={row.hidden ? '取消隐藏' : '隐藏'}
                    onClick={() => act(row, row.hidden ? 'show' : 'hide')}
                  >
                    {row.hidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                  </IconBtn>
                  <IconBtn title={row.pinned ? '取消置顶' : '置顶'} onClick={() => act(row, row.pinned ? 'unpin' : 'pin')}>
                    <Pin className={`size-3.5 ${row.pinned ? 'text-accent' : ''}`} />
                  </IconBtn>
                  <IconBtn title={row.locked ? '解除锁定' : '锁定评论'} onClick={() => act(row, row.locked ? 'unlock' : 'lock')}>
                    {row.locked ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}
                  </IconBtn>
                  <IconBtn title="删除" onClick={() => setConfirmDelete(row)}>
                    <Trash2 className="size-3.5 text-destructive" />
                  </IconBtn>
                </div>
              </div>

              {expanded === row.id ? (
                <div className="border-t border-border/60 bg-muted/40 px-3 py-2.5">
                  <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-muted-foreground">{row.body}</p>
                  <div className="mt-2.5 space-y-1">
                    {replies.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">还没有回复。</p>
                    ) : (
                      replies.map((reply) => (
                        <div
                          key={reply.id}
                          className="flex items-start justify-between gap-2 rounded-md bg-background/60 px-2 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="text-[11px] text-muted-foreground">
                              {reply.author} · {formatTime(reply.at).slice(5)}
                            </span>
                            <p className="text-[12px] leading-relaxed">{reply.body}</p>
                          </div>
                          <IconBtn title="删除这条回复" onClick={() => removeReply(reply.id)}>
                            <Trash2 className="size-3 text-destructive" />
                          </IconBtn>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          第 {page} / {pageCount} 页
        </span>
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            上一页
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            disabled={page >= pageCount}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        title="删除这条帖子？"
        description={confirmDelete ? `「${confirmDelete.title}」及其全部回复、提醒都会被删除，不可恢复。` : ''}
        confirmText="删除"
        danger
        busy={busy}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          setBusy(true);
          await act(confirmDelete, 'delete');
          setBusy(false);
          setConfirmDelete(null);
        }}
      />

      <ConfirmDialog
        open={confirmBulk}
        title={`批量删除 ${selected.size} 条帖子？`}
        description="连同它们的回复与提醒一起删除，不可恢复。"
        confirmText="全部删除"
        danger
        busy={busy}
        onCancel={() => setConfirmBulk(false)}
        onConfirm={async () => {
          setBusy(true);
          const ids = Array.from(selected);
          const result = await run(() => bulkDeletePosts(ids));
          setBusy(false);
          setConfirmBulk(false);
          setSelected(new Set());
          if (result?.ok) {
            notify(result.message);
            load();
          }
        }}
      />
    </div>
  );
}

function IconBtn({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
    >
      {children}
    </button>
  );
}
