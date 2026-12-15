import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, KeyRound, LogOut, Search, ShieldCheck, UserMinus, UserX } from 'lucide-react';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminUi } from '@/lib/admin-ui';
import {
  deleteUser,
  forceLogout,
  getUser,
  listUsers,
  purgeUser,
  renameUser,
  resetUserPassword,
  setUserRole,
  setUserStatus,
  type AdminUserRow,
} from '@/lib/admin';
import { formatTime, fromNow } from '@/lib/admin-format';

export default function UsersSection() {
  const { run, notify } = useAdminUi();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [tempPassword, setTempPassword] = useState<{ nickname: string; password: string } | null>(null);
  const [pendingReset, setPendingReset] = useState<AdminUserRow | null>(null);
  const [pendingBan, setPendingBan] = useState<AdminUserRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminUserRow | null>(null);
  const [pendingPurge, setPendingPurge] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listUsers({ q, status, page });
      setRows(data.users ?? []);
      setTotal(data.total ?? 0);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [q, status, page, notify]);

  useEffect(() => {
    const timer = window.setTimeout(load, q ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, q]);

  const openDetail = async (row: AdminUserRow) => {
    if (expanded === row.id) {
      setExpanded(null);
      setDetail(null);
      return;
    }
    setExpanded(row.id);
    setDetail(null);
    setRenameValue(row.nickname);
    const data = await run(() => getUser(row.id));
    if (data) setDetail(data);
  };

  const doStatus = async (row: AdminUserRow, next: 'active' | 'disabled') => {
    const result = await run(() => setUserStatus(row.id, next));
    if (result?.ok) {
      notify(result.message || '已更新');
      load();
    } else if (result && !result.ok) {
      notify(result.message || '操作失败', 'error');
    }
  };

  const doReset = async (row: AdminUserRow) => {
    const result = await run(() => resetUserPassword(row.id));
    if (result?.ok) {
      setTempPassword({ nickname: row.nickname, password: result.password });
      load();
    } else if (result && !result.ok) {
      notify(result.message, 'error');
    }
  };

  const doKick = async (row: AdminUserRow) => {
    const result = await run(() => forceLogout(row.id));
    if (result?.ok) notify(result.message);
  };

  const doRename = async (row: AdminUserRow) => {
    const result = await run(() => renameUser(row.id, renameValue));
    if (result?.ok) {
      notify('昵称已更新');
      load();
    } else if (result && !result.ok) {
      notify(result.message, 'error');
    }
  };

  const doRole = async (row: AdminUserRow, role: 'user' | 'super_admin') => {
    const result = await run(() => setUserRole(row.id, role));
    if (result?.ok) {
      notify('角色已更新');
      load();
    } else if (result && !result.ok) {
      notify(result.message, 'error');
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h1 className="font-serif text-lg">用户</h1>
          <p className="mt-0.5 text-[11px] text-muted-foreground">共 {total} 个账号（不含已注销）</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-8 w-52 pl-8 text-[12px]"
              placeholder="账号 / 昵称 / ID"
              value={q}
              onChange={(event) => {
                setPage(1);
                setQ(event.target.value);
              }}
            />
          </div>
          <select
            className="h-8 rounded-md border border-border bg-background px-2 text-[12px] text-foreground"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
          >
            <option value="all">全部状态</option>
            <option value="active">正常</option>
            <option value="disabled">已停用</option>
          </select>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">载入中…</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">没有匹配的账号。</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-card-border">
          {rows.map((row) => (
            <div key={row.id} className="border-b border-border/60 last:border-b-0">
              <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => openDetail(row)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <ChevronDown
                    className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${
                      expanded === row.id ? 'rotate-180' : ''
                    }`}
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-foreground">{row.nickname}</span>
                      {row.role === 'super_admin' ? (
                        <ShieldCheck className="size-3 shrink-0 text-primary" />
                      ) : null}
                      {row.status === 'disabled' ? (
                        <span className="rounded-sm bg-destructive/15 px-1 text-[10px] text-destructive">已停用</span>
                      ) : null}
                      {row.passwordWeak ? (
                        <span
                          className="rounded-sm bg-warning/15 px-1 text-[10px] text-warning"
                          title="口令强度不达标，该用户下次登录会被强制改密"
                        >
                          弱口令
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground tabular-nums">
                      {row.phone} · 答 {row.answers} 题 · 发 {row.posts} 帖
                    </span>
                  </span>
                </button>
                <span className="hidden text-[11px] text-muted-foreground sm:block">
                  注册 {formatTime(row.createdAt).slice(0, 10)}
                </span>
                <span className="hidden w-20 text-right text-[11px] text-muted-foreground md:block">
                  {fromNow(row.lastLoginAt)}
                </span>
                <div className="flex items-center gap-1">
                  {row.status === 'disabled' ? (
                    <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => doStatus(row, 'active')}>
                      恢复
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setPendingBan(row)}
                    >
                      <UserX className="mr-1 size-3" />
                      停用
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    title="注销账号：标记为已注销、账号名释放，内容保留但作者显示「已注销用户」"
                    onClick={() => setPendingDelete(row)}
                  >
                    <UserMinus className="mr-1 size-3" />
                    注销
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    title="重置密码：当前密码立即失效，会生成新的临时密码（需要二次验证）"
                    onClick={() => setPendingReset(row)}
                  >
                    <KeyRound className="mr-1 size-3" />
                    重置密码
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    title="强制下线"
                    onClick={() => doKick(row)}
                  >
                    <LogOut className="size-3" />
                  </Button>
                </div>
              </div>

              {expanded === row.id ? (
                <div className="border-t border-border/60 bg-muted/40 px-3 py-3 text-[12px]">
                  {!detail ? (
                    <p className="text-muted-foreground">载入中…</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <Stat label="答题" value={detail.stats.answers} />
                        <Stat label="正确率" value={`${detail.stats.accuracy}%`} />
                        <Stat label="错题" value={detail.stats.wrong} />
                        <Stat label="回复" value={detail.stats.replies} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          className="h-7 w-40 text-[11px]"
                          value={renameValue}
                          onChange={(event) => setRenameValue(event.target.value)}
                          placeholder="新昵称"
                        />
                        <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => doRename(row)}>
                          改昵称
                        </Button>
                        {row.role === 'super_admin' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => doRole(row, 'user')}
                          >
                            取消超管
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => doRole(row, 'super_admin')}
                          >
                            设为超管
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-7 text-[11px]"
                          onClick={() => setPendingPurge(row)}
                          title="不可逆：连同该用户全部数据和发帖一起删除"
                        >
                          彻底删除
                        </Button>
                      </div>
                      {detail.recentPosts?.length ? (
                        <div>
                          <p className="text-[11px] text-muted-foreground">最近发帖</p>
                          <ul className="mt-1 space-y-0.5">
                            {detail.recentPosts.map((post: any) => (
                              <li key={post.id} className="truncate text-[11px] text-muted-foreground">
                                {formatTime(post.at).slice(5)} · {post.title}
                                {post.hidden ? '（已隐藏）' : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  )}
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
        open={!!pendingReset}
        title="重置这个账号的密码？"
        description={
          pendingReset
            ? `${pendingReset.nickname}（${pendingReset.phone}）当前密码会立即失效，并生成一个新临时密码（只显示这一次）。该账号会被踢下线，请确认后线下告知本人。`
            : ''
        }
        confirmText="确认重置密码"
        danger
        requireText={pendingReset ? pendingReset.nickname : ''}
        busy={busy}
        onCancel={() => setPendingReset(null)}
        onConfirm={async () => {
          if (!pendingReset) return;
          setBusy(true);
          await doReset(pendingReset);
          setBusy(false);
          setPendingReset(null);
        }}
      />

      <ConfirmDialog
        open={!!pendingBan}
        title="停用这个账号？"
        description={
          pendingBan
            ? `${pendingBan.nickname}（${pendingBan.phone}）将立即被踢下线，无法登录。内容保留。注意：没有「定时封禁」入口时这里就是永久停用。`
            : ''
        }
        confirmText="停用"
        danger
        busy={busy}
        onCancel={() => setPendingBan(null)}
        onConfirm={async () => {
          if (!pendingBan) return;
          setBusy(true);
          await doStatus(pendingBan, 'disabled');
          setBusy(false);
          setPendingBan(null);
        }}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        title="注销这个账号？"
        description="账号会被标记为已注销，账号名释放，内容保留但作者显示「已注销用户」。此操作不可撤销。"
        confirmText="注销"
        danger
        requireText={pendingDelete ? pendingDelete.phone.slice(-4) : ''}
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          setBusy(true);
          const result = await run(() => deleteUser(pendingDelete.id));
          setBusy(false);
          if (result?.ok) {
            notify('账号已注销');
            setPendingDelete(null);
            load();
          } else if (result && !result.ok) {
            notify(result.message, 'error');
          }
        }}
      />

      <ConfirmDialog
        open={!!pendingPurge}
        title="彻底删除这个账号？"
        description={
          pendingPurge
            ? `⚠️ 不可逆！${pendingPurge.nickname}（${pendingPurge.phone}）的账号、答题记录、错题、设置、发帖与回复、通知等将全部从数据库永久删除，无法恢复。请原样输入昵称「${pendingPurge.nickname}」确认。`
            : ''
        }
        confirmText="永久删除"
        danger
        requireText={pendingPurge ? pendingPurge.nickname : ''}
        busy={busy}
        onCancel={() => setPendingPurge(null)}
        onConfirm={async () => {
          if (!pendingPurge) return;
          setBusy(true);
          const result = await run(() => purgeUser(pendingPurge.id));
          setBusy(false);
          if (result?.ok) {
            notify('账号及全部数据已彻底删除');
            setPendingPurge(null);
            setExpanded(null);
            setDetail(null);
            load();
          } else if (result && !result.ok) {
            notify(result.message, 'error');
          }
        }}
      />

      {tempPassword ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
            <h2 className="font-serif text-base">临时密码（只显示这一次）</h2>
            <p className="mt-1.5 text-[12px] text-muted-foreground">
              {tempPassword.nickname} 的密码已重置，请线下告知用户，让对方登录后立即修改。
            </p>
            <div className="mt-3 rounded-md bg-muted px-3 py-2.5 font-mono text-sm tracking-wider">
              {tempPassword.password}
            </div>
            <Button className="mt-4 w-full" onClick={() => setTempPassword(null)}>
              我已记下
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md bg-background/60 px-2.5 py-1.5">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="font-mono text-[13px] tabular-nums">{value}</div>
    </div>
  );
}
