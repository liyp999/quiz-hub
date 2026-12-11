import { useCallback, useEffect, useState } from 'react';
import { ArchiveX, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAdminUi } from '@/lib/admin-ui';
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

export default function QuestionsSection() {
  const { run, notify } = useAdminUi();
  const [status, setStatus] = useState('pending');
  const [flags, setFlags] = useState<AdminFlag[]>([]);
  const [overrides, setOverrides] = useState<AdminOverride[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listFlags(status);
      setFlags(data.flags ?? []);
      setOverrides(data.overrides ?? []);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [status, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (row: AdminFlag, action: 'resolved' | 'rejected') => {
    const result = await run(() => resolveFlag(row.id, action));
    if (result?.ok) {
      notify('已标记');
      load();
    }
  };

  const hideQuestion = async (row: AdminFlag) => {
    const result = await run(() =>
      upsertOverride({ questionId: row.question_id, action: 'hide', note: row.note || '管理员下架' }),
    );
    if (result?.ok) {
      notify('已下架该题，学生不会再抽到');
      load();
    }
  };

  const restore = async (row: AdminOverride) => {
    const result = await run(() => deleteOverride(row.question_id));
    if (result?.ok) {
      notify('已恢复原题');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-lg">题目</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          题库是构建期生成的静态文件，运行时不能直接改。这里做两件事：标记反馈、用覆盖表下架或修正某道题。
        </p>
      </div>

      <div className="flex gap-1">
        {[
          { key: 'pending', label: '待处理' },
          { key: 'resolved', label: '已解决' },
          { key: 'rejected', label: '已驳回' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatus(tab.key)}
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

      {loading && flags.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">载入中…</p>
      ) : flags.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {status === 'pending' ? '没有待处理的题目反馈。' : '这里是空的。'}
        </p>
      ) : (
        <div className="space-y-2">
          {flags.map((row) => (
            <div key={row.id} className="rounded-lg border border-card-border px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span className="font-mono text-[11px] text-foreground">{row.question_id}</span>
                <span className="rounded-sm bg-muted px-1 text-[10px]">{KIND_LABEL[row.kind] ?? row.kind}</span>
                <span>{row.reporter_name || '用户'}</span>
                <span>{formatTime(row.at)}</span>
              </div>
              {row.note ? <p className="mt-1.5 text-[12px] leading-relaxed">{row.note}</p> : null}
              {status === 'pending' ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => resolve(row, 'resolved')}>
                    标记已解决
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => resolve(row, 'rejected')}>
                    驳回
                  </Button>
                  <Button size="sm" variant="destructive" className="h-7 text-[11px]" onClick={() => hideQuestion(row)}>
                    <ArchiveX className="mr-1 size-3" />
                    下架该题
                  </Button>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-muted-foreground">{row.status === 'resolved' ? '已解决' : '已驳回'}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <section>
        <h2 className="text-[13px] font-medium">已下架 / 已覆盖的题目（{overrides.length}）</h2>
        {overrides.length === 0 ? (
          <p className="mt-1.5 text-[12px] text-muted-foreground">目前没有覆盖规则，全部按题库原文出题。</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {overrides.map((row) => (
              <div
                key={row.question_id}
                className="flex flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-2 text-[11px]"
              >
                <span className="font-mono text-foreground">{row.question_id}</span>
                <span className={row.action === 'hide' ? 'text-destructive' : 'text-warning'}>
                  {row.action === 'hide' ? '已下架' : '已覆盖'}
                </span>
                <span className="text-muted-foreground">{row.note}</span>
                <span className="text-muted-foreground/70">{formatTime(row.at)}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto h-6 px-1.5 text-[11px]"
                  onClick={() => restore(row)}
                >
                  <RotateCcw className="mr-1 size-3" />
                  恢复原题
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
