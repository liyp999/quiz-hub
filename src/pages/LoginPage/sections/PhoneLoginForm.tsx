import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth-context';
import type { IUser } from '@/lib/auth';

export default function PhoneLoginForm({ onChallenge }: { onChallenge: (user: IUser) => void }) {
  const auth = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const result = await auth.verifyPassword(phone, password);
    if (result.ok && result.user) {
      onChallenge(result.user);
      return;
    }
    setError(result.message);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="login-phone" className="text-xs text-muted-foreground">
          手机号
        </Label>
        <Input
          id="login-phone"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="11 位手机号"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="login-password" className="text-xs text-muted-foreground">
          密码
        </Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="注册时设置的密码"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}

      <Button type="submit" className="w-full">
        下一步：图片验证码
      </Button>
    </form>
  );
}
