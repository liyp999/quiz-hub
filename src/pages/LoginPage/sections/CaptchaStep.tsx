import { useState } from 'react';
import { Button } from '@/components/ui/button';
import CaptchaField from '@/components/auth/CaptchaField';
import { useAuth } from '@/lib/auth-context';
import type { IUser } from '@/lib/auth';

export default function CaptchaStep({ user, onDone }: { user: IUser; onDone: () => void }) {
  const auth = useAuth();
  const [ticket, setTicket] = useState({ code: '', id: '' });
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const result = await auth.finishLogin(user.id, ticket.id, ticket.code);
    if (result.ok) {
      onDone();
      return;
    }
    setError(result.message);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-md border border-border bg-secondary px-4 py-3">
        <p className="text-sm text-foreground">账号密码已通过</p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          最后一步是看图：把右侧那张图里的 4 个字符输进去。图 90 秒一换，过期自动刷新，机器读不出这串字符。
        </p>
      </div>

      <CaptchaField inputId="login-captcha" onChange={setTicket} />

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <Button type="submit" className="w-full" disabled={ticket.code.length < 4}>
        进入自习室
      </Button>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        验证码由服务端出图并校验，明文不下发到浏览器。
      </p>
    </form>
  );
}
