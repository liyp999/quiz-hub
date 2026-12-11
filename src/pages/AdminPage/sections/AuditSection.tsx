import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminUi } from '@/lib/admin-ui';
import { listAudit, type AdminAuditRow } from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

const ACTION_LABEL: Record<string, string> = {
  'user.view': '查看用户',
  'user.disabled': '停用账号',
  'user.active': '恢复账号',
  'user.logout': '强制下线',
  'user.reset_password': '重置密码',
  'user.rename': '改昵称',
  'user.set_role': '改角色',
  'user.delete': '注销账号',
  'post.delete': '删除帖子',
  'post.hide': '隐藏帖子',
  'post.show': '取消隐藏',
  'post.pin': '置顶',
  'post.unpin': '取消置顶',
  'post.lock': '锁定评论',
  'post.unlock': '解除锁定',
  'post.bulk_delete': '批量删除',
  'reply.delete': '删除回复',
  'report.delete': '举报-删内容',
  'report.ban': '举报-封禁',
  'report.reject': '举报-驳回',
  'announcement.create': '发公告',
  'announcement.update': '改公告',
  'announcement.delete': '删公告',
  'question.hide': '下架题目',
  'question.fix': '修正题目',
  'question.restore': '恢复题目',
  'flag.resolved': '题目标已解决',
  'flag.rejected': '题目标驳回',
  'backup.create': '立即备份',
  'backup.download': '下载备份',
  'backup.restore': '恢复备份',
  'limit.clear': '解除限流',
};

export default function AuditSection() {
  const { notify } = useAdminUi();
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminAuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [openDetail, setOpenDetail] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listAudit({ action, page });
      setRows(data.logs ?? []);
      setTotal(data.total ?? 0);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [action, page, notify]);

  useEffect(() => {
    const timer = window.setTimeout(load, action ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, action]);

  const pageCount = Math.max(1, Math.ceil(total / 40));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h1 className="font-serif text-lg">审计日志</h1>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            共 {total} 条，只增不删。业务写入与审计在同一事务里，不会出现「改了但没记录」。
          </p>
        </div>
        <div className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-8 w-44 pl-8 text-[12px]"
            placeholder="动作，如 user.delete"
            value={action}
            onChange={(event) => {
              setPage(1);
              setAction(event.target.value);
            }}
          />
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">载入中…</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">没有记录。</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-card-border">
          {rows.map((row) => (
            <div key={row.id} className="border-b border-border/60 last:border-b-0">
              <button
                type="button"
                onClick={() => setOpenDetail(openDetail === row.id ? null : row.id)}
                className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left text-[11px] transition-colors hover:bg-muted/40"
              >
                <span className="font-mono text-muted-foreground tabular-nums">{formatTime(row.at)}</span>
                <span className="text-foreground">{row.admin_name || row.admin_id}</span>
                <span className="rounded-sm bg-muted px-1.5 py-0.5">
                  {ACTION_LABEL[row.action] ?? row.action}
                </span>
                <span className="truncate font-mono text-[10px] text-muted-foreground">
                  {row.target_type}:{row.target_id}
                </span>
                <span className="ml-auto font-mono text-[10px] text-muted-foreground/70">{row.ip}</span>
              </button>
              {openDetail === row.id ? (
                <div className="border-t border-border/60 bg-muted/40 px-3 py-2 text-[11px]">
                  <p className="text-muted-foreground">
                    动作 <span className="font-mono text-foreground">{row.action}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-all text-muted-foreground">
                    详情 <span className="font-mono text-foreground">{row.detail || '{}'}</span>
                  </p>
                  <p className="mt-1 break-all text-muted-foreground/70">UA {row.user_agent}</p>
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
    </div>
  );
}
