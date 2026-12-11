import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiPost } from '@/lib/api';

interface Props {
  open: boolean;
  targetType: 'post' | 'reply';
  targetId: string;
  onClose: () => void;
  onResult: (message: string, ok: boolean) => void;
}

const REASONS = ['广告或引流', '人身攻击', '涉黄涉政', '与本区无关', '其他'];

/**
 * 举报弹窗：选个理由就能提交，不给用户填长文本的负担。
 * 后端对同一目标会去重，重复提交会返回提示。
 */
export default function ReportDialog({ open, targetType, targetId, onClose, onResult }: Props) {
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason(REASONS[0]);
      setNote('');
      setBusy(false);
    }
  }, [open]);

  if (!open) return null;

  const submit = async () => {
    setBusy(true);
    try {
      const data = await apiPost<{ ok: boolean; message: string }>('/reports', {
        targetType,
        targetId,
        reason: note.trim() ? `${reason}：${note.trim()}` : reason,
      });
      onResult(data.message, data.ok);
      if (data.ok) onClose();
    } catch (error) {
      onResult(error instanceof Error ? error.message : '提交失败', false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
        <h2 className="font-serif text-base">举报这条{targetType === 'post' ? '帖子' : '回复'}</h2>
        <p className="mt-1 text-[12px] text-muted-foreground">管理员会看到你的理由，但不会告诉对方是谁举报的。</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {REASONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setReason(item)}
              className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                reason === item
                  ? 'border-primary-border bg-primary/12 text-foreground'
                  : 'border-border text-muted-foreground hover:text-foreground'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <textarea
          className="mt-2.5 min-h-16 w-full rounded-md border border-border bg-background px-2.5 py-2 text-[12px] outline-none focus-visible:border-primary-border"
          placeholder="补充说明（可选）"
          maxLength={120}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />

        <div className="mt-3 flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
            取消
          </Button>
          <Button type="button" className="flex-1" onClick={submit} disabled={busy}>
            {busy ? '提交中…' : '提交举报'}
          </Button>
        </div>
      </div>
    </div>
  );
}
