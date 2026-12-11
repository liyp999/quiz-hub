import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Props {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  danger?: boolean;
  /** 需要用户原样输入这段文字才能确认（高危操作） */
  requireText?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * 后台的高危操作确认框。
 * requireText 用于「删除用户」这类不可逆操作，避免手快连点。
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText = '确认',
  danger = false,
  requireText,
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  if (!open) return null;
  const matched = !requireText || typed.trim() === requireText;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-card-border bg-card p-5 shadow-xl">
        <h2 className={`font-serif text-base ${danger ? 'text-destructive' : ''}`}>{title}</h2>
        {description ? (
          <p className="mt-1.5 text-[12px] leading-5 text-muted-foreground">{description}</p>
        ) : null}
        {requireText ? (
          <div className="mt-3">
            <p className="text-[11px] text-muted-foreground">
              请输入 <span className="font-mono text-foreground">{requireText}</span> 确认：
            </p>
            <Input
              autoFocus
              className="mt-1.5"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={requireText}
            />
          </div>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>
            取消
          </Button>
          <Button
            type="button"
            className="flex-1"
            variant={danger ? 'destructive' : 'default'}
            disabled={busy || !matched}
            onClick={onConfirm}
          >
            {busy ? '处理中…' : confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
