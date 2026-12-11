import { useCallback, useEffect, useState } from 'react';
import { Database, Download, RefreshCw, ShieldOff } from 'lucide-react';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { useAdminUi } from '@/lib/admin-ui';
import {
  clearLimit,
  createBackup,
  downloadBackup,
  getSystem,
  listBackups,
  listLimits,
  restoreBackup,
} from '@/lib/admin';
import { formatBytes, formatTime } from '@/lib/admin-format';
import GujiSourceCard from './GujiSourceCard';

export default function OpsSection() {
  const { run, notify } = useAdminUi();
  const [system, setSystem] = useState<any>(null);
  const [backups, setBackups] = useState<{ name: string; size: number; at: number }[]>([]);
  const [limits, setLimits] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [sys, backupData, limitData] = await Promise.all([getSystem(), listBackups(), listLimits()]);
      setSystem(sys.system);
      setBackups(backupData.backups ?? []);
      setLimits(limitData.limits ?? []);
    } catch (error) {
      notify(error instanceof Error ? error.message : '加载失败', 'error');
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const backupNow = async () => {
    setBusy(true);
    const result = await run(() => createBackup());
    setBusy(false);
    if (result?.ok) {
      notify('备份完成');
      load();
    }
  };

  const download = async (name: string) => {
    try {
      await downloadBackup(name);
      notify('已开始下载');
    } catch (error) {
      if (error instanceof Error && error.message === 'sudo_required') {
        notify('下载备份需要二次验证，请先做一次高危操作触发验证', 'error');
      } else {
        notify('下载失败', 'error');
      }
    }
  };

  const restore = async (name: string) => {
    setBusy(true);
    const result = await run(() => restoreBackup(name));
    setBusy(false);
    setPendingRestore(null);
    if (result?.ok) {
      notify(result.message, 'ok');
    }
  };

  const unlock = async (key: string) => {
    const result = await run(() => clearLimit(key));
    if (result?.ok) {
      notify('已解除限制');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-lg">运维</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          备份与恢复都在线完成；恢复只写入新文件，不会覆盖正在使用的数据。
        </p>
      </div>

      {system ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Info label="数据体积" value={formatBytes(system.dbSize)} />
          <Info label="SQLite" value={system.sqlite} />
          <Info label="活跃会话" value={system.sessions} />
          <Info label="备份份数" value={system.backups} />
        </div>
      ) : null}

      <GujiSourceCard />

      <section>
        <div className="flex items-center gap-2">
          <h2 className="text-[13px] font-medium">备份</h2>
          <Button size="sm" variant="outline" className="ml-auto h-7 text-[11px]" disabled={busy} onClick={backupNow}>
            <Database className="mr-1 size-3" />
            立即备份
          </Button>
        </div>
        <div className="mt-2 overflow-hidden rounded-lg border border-card-border">
          {backups.length === 0 ? (
            <p className="px-3 py-3 text-[12px] text-muted-foreground">还没有备份。</p>
          ) : (
            backups.map((item) => (
              <div
                key={item.name}
                className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 text-[11px] last:border-b-0"
              >
                <span className="font-mono text-foreground">{item.name}</span>
                <span className="text-muted-foreground">{formatBytes(item.size)}</span>
                <span className="text-muted-foreground">{formatTime(item.at)}</span>
                <div className="ml-auto flex gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => download(item.name)}>
                    <Download className="mr-1 size-3" />
                    下载
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => setPendingRestore(item.name)}
                  >
                    <RefreshCw className="mr-1 size-3" />
                    恢复
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
        <p className="mt-1.5 text-[10px] text-muted-foreground">
          下载与恢复需要二次验证：先在任意高危操作里验证一次密码，15 分钟内都有效。
        </p>
      </section>

      <section>
        <h2 className="text-[13px] font-medium">登录限流</h2>
        <div className="mt-2 overflow-hidden rounded-lg border border-card-border">
          {limits.length === 0 ? (
            <p className="px-3 py-3 text-[12px] text-muted-foreground">没有被限流的记录。</p>
          ) : (
            limits.map((item) => (
              <div
                key={item.key}
                className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 text-[11px] last:border-b-0"
              >
                <span className="font-mono text-foreground">{item.key}</span>
                <span className="text-muted-foreground">失败 {item.failures} 次</span>
                {item.locked ? (
                  <span className="rounded-sm bg-destructive/15 px-1 text-[10px] text-destructive">
                    锁定至 {formatTime(item.locked_until)}
                  </span>
                ) : (
                  <span className="text-muted-foreground/70">未锁定</span>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto h-7 px-2 text-[11px]"
                  onClick={() => unlock(item.key)}
                >
                  <ShieldOff className="mr-1 size-3" />
                  解除
                </Button>
              </div>
            ))
          )}
        </div>
      </section>

      <ConfirmDialog
        open={!!pendingRestore}
        title="从这份备份恢复？"
        description="会恢复到一个新文件（quizhub-restored-*.db），不会动线上库。确认无误后你需要手动替换并重启服务。"
        confirmText="恢复"
        busy={busy}
        onCancel={() => setPendingRestore(null)}
        onConfirm={() => pendingRestore && restore(pendingRestore)}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-muted px-3.5 py-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-sm tabular-nums">{value}</div>
    </div>
  );
}
