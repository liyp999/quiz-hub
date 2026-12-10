import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth-context';

export default function RegisterPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    const result = await auth.register(phone, nickname, password);
    if (result.ok) {
      navigate('/', { replace: true });
      return;
    }
    setError(result.message);
  };

  return (
    <AuthShell
      kicker="SIGN UP"
      title={
        <>
          占一张<span className="marker">自习桌</span>
        </>
      }
      subtitle="注册只要手机号和密码，昵称可以不填——留空就按手机尾号起一个。注册完直接进入，不再需要验证器。"
      footer={
        <p>
          已经有账号了？
          <Link to="/login" className="text-foreground underline underline-offset-4">
            去登录
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="register-phone" className="text-xs text-muted-foreground">
            手机号
          </Label>
          <Input
            id="register-phone"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="11 位手机号"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-nickname" className="text-xs text-muted-foreground">
            昵称（可选）
          </Label>
          <Input
            id="register-nickname"
            placeholder="比如：夜读 9527"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-password" className="text-xs text-muted-foreground">
            密码
          </Label>
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            placeholder="至少 6 位"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-confirm" className="text-xs text-muted-foreground">
            确认密码
          </Label>
          <Input
            id="register-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="再输一遍"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        <Button type="submit" className="w-full">
          注册并进入
        </Button>
      </form>
    </AuthShell>
  );
}
