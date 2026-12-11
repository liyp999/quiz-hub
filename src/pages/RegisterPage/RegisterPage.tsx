import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '@/components/auth/AuthShell';
import PasswordStrength from '@/components/auth/PasswordStrength';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth-context';
import { PASSWORD_MAX, PASSWORD_MIN, checkPassword } from '@/lib/password-policy';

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
    const strength = checkPassword(password, phone);
    if (!strength.ok) {
      setError(strength.message);
      return;
    }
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
      subtitle="账号可用 11 位手机号，或字母开头的用户名（3-32 位），加密码即可注册。昵称可不填——留空就按账号尾号起一个。密码按国家标准设置复杂度，规则随输入实时打勾。"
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
            账号
          </Label>
          <Input
            id="register-phone"
            autoComplete="username"
            placeholder="手机号或用户名（字母开头）"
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
            placeholder={`${PASSWORD_MIN}–${PASSWORD_MAX} 位，含字母、数字或符号`}
            maxLength={PASSWORD_MAX}
            aria-describedby="register-password-rules"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordStrength
            id="register-password-rules"
            password={password}
            phone={phone}
            className="pt-1.5"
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
            maxLength={PASSWORD_MAX}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
          {confirm && confirm !== password ? (
            <p className="text-[11px] text-destructive">两次输入的密码不一致</p>
          ) : null}
        </div>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        <Button type="submit" className="w-full">
          注册并进入
        </Button>
      </form>
    </AuthShell>
  );
}
