import { useEffect, useState } from 'react';
import { CloudOff, LoaderCircle } from 'lucide-react';
import { onQueueChange, pendingCount, flushQueue } from '@/lib/sync-queue';
import { cn } from '@/lib/utils';

/** 离线写待同步提示：有排队操作时显示，点击立即重试。 */
export default function SyncStatus() {
  const [count, setCount] = useState(pendingCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => onQueueChange(() => setCount(pendingCount())), []);

  if (count === 0) return null;

  const retry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await flushQueue();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void retry()}
      className={cn(
        'fixed bottom-[92px] right-4 z-40 flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1.5 text-[11px] text-muted-foreground shadow-lg backdrop-blur transition-colors hover:border-primary hover:text-foreground md:bottom-6 md:right-6',
      )}
      title="有操作还没保存成功，点击立即重试"
    >
      {busy ? (
        <LoaderCircle className="size-3.5 animate-spin" />
      ) : (
        <CloudOff className="size-3.5 text-amber-500" />
      )}
      {busy ? '同步中' : `${count} 条待同步`}
    </button>
  );
}
