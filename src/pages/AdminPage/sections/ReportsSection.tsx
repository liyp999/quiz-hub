import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAdminUi } from '@/lib/admin-ui';
import { handleReport, listReports, type AdminReportRow } from '@/lib/admin';
import { formatTime } from '@/lib/admin-format';

const TABS = [
  { key: 'pending', label: '待处理' },
  { key: 'resolved', label: '已处理' },
  { key: 'rejected', label: '已驳回' },
];

const TYPE_LABEL: Record<string, string> = { post: '帖子', reply: '回复', user: '用户' };

export default function ReportsSection() {
  const { run, notify } = useAdminUi();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminReportRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listReports(status, page);
      setRows(data.reports ?? []);
      setTotal(data.total ?? 0);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [status, page, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (row: AdminReportRow, action: string) => {
    const result = await run(() => handleReport(row.id, action));
    if (result?.ok) {
      notify(result.message || '已处理');
      load();
    } else if (result && !result.ok) {
      notify(result.message, 'error');
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-lg">举报</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          处理结果会给举报人发一条中性回执，不暴露操作人。
        </p>
      </div>

      <div className="flex gap-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setStatus(tab.key);
              setPage(1);
            }}
            className={`rounded-full border px-3 py-1.5 text-[12px] transition-colors ${
              status === tab.key
                ? 'border-primary-border bg-primary/12 text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">载入中…</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {status === 'pending' ? '没有待处理的举报，很清静。' : '这里是空的。'}
        </p>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row.id} className="rounded-lg border border-card-border px-3.5 py-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span className="rounded-sm bg-muted px-1.5 py-0.5 text-foreground">
                  {TYPE_LABEL[row.target_type] ?? row.target_type}
                </span>
                <span>{row.reporter_name || row.reporter_id}</span>
                <span>{formatTime(row.at)}</span>
                <span className="ml-auto font-mono text-[10px] opacity-60">{row.target_id}</span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed">
                {row.target_name || <span className="text-muted-foreground">（内容已不存在）</span>}
              </p>
              {row.reason ? (
                <p className="mt-1 text-[11px] text-muted-foreground">理由：{row.reason}</p>
              ) : null}
              {status === 'pending' ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="destructive" className="h-7 text-[11px]" onClick={() => act(row, 'delete')}>
                    删除内容
                  </Button>
                  {row.target_type === 'user' ? (
                    <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => act(row, 'ban')}>
                      停用该用户
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => act(row, 'reject')}>
                    驳回
                  </Button>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {row.status === 'resolved' ? '已处理' : '已驳回'} · {formatTime(row.handled_at || 0)}
                </p>
              )}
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
