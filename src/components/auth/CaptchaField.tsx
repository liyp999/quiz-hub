import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CAPTCHA_TTL, issueCaptcha, type ICaptcha } from '@/lib/captcha';

interface ICaptchaFieldProps {
  onChange: (ticket: { code: string; id: string }) => void;
  inputId?: string;
}

export default function CaptchaField({ onChange, inputId = 'captcha-input' }: ICaptchaFieldProps) {
  const [captcha, setCaptcha] = useState<ICaptcha | null>(null);
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(Math.ceil(CAPTCHA_TTL / 1000));

  const refresh = useCallback(async () => {
    const next = await issueCaptcha();
    setCaptcha(next);
    setCode('');
    setLeft(Math.ceil((next.expiresAt - Date.now()) / 1000));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!captcha) return;
    const timer = window.setInterval(() => {
      const rest = Math.ceil((captcha.expiresAt - Date.now()) / 1000);
      if (rest <= 0) {
        void refresh();
        return;
      }
      setLeft(rest);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [captcha, refresh]);

  useEffect(() => {
    if (captcha) onChange({ code, id: captcha.id });
  }, [code, captcha, onChange]);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <Input
          id={inputId}
          autoComplete="off"
          maxLength={4}
          placeholder="请输入图片验证码"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
          className="font-mono tracking-[0.22em] placeholder:font-sans placeholder:tracking-normal placeholder:text-[13px]"
        />
        <button
          type="button"
          onClick={() => void refresh()}
          title="换一张"
          aria-label="换一张验证码"
          className="group relative shrink-0 overflow-hidden rounded-md border border-border bg-secondary"
        >
          {captcha ? (
            <img src={captcha.dataUrl} alt="图片验证码" className="block h-10 w-[132px]" />
          ) : (
            <span className="block h-10 w-[132px] animate-pulse" />
          )}
          <span className="absolute inset-0 grid place-items-center bg-card/80 text-foreground opacity-0 transition-opacity group-hover:opacity-100">
            <RefreshCw className="size-4" />
          </span>
        </button>
      </div>
      <p className="font-mono text-[11px] text-muted-foreground">
        {left}s 内有效 · 点图片换一张 · 不区分大小写
      </p>
    </div>
  );
}
