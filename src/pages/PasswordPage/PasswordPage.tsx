import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import AuthShell from '@/components/auth/AuthShell';
import CaptchaField from '@/components/auth/CaptchaField';
import PasswordStrength from '@/components/auth/PasswordStrength';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth-context';
import { PASSWORD_MAX, PASSWORD_MIN, checkPassword } from '@/lib/password-policy';

export default function PasswordPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // 弱口令账号被强制带到本页：改完之前进不了任何业务页面
  const forced = params.get('force') === '1' || Boolean(auth.user?.passwordWeak);
  const [phone, setPhone] = useState(auth.user?.phone ?? '');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ticket, setTicket] = useState({ code: '', id: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setDone('');
    const strength = checkPassword(newPassword, phone);
    if (!strength.ok) {
      setError(strength.message);
      return;
    }
    if (newPassword !== confirm) {
      setError('两次输入的新密码不一致');
      return;
    }
    const result = await auth.updatePassword(phone, oldPassword, newPassword, ticket.id, ticket.code);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setOldPassword('');
    setNewPassword('');
    setConfirm('');
    setDone('密码已更新，下次用新密码登录');
    // 服务端已清掉 pwd_weak，刷新用户信息解除拦截，否则跳回首页又会被弹回本页
    await auth.refreshUser();
    window.setTimeout(() => {
      navigate(auth.user ? '/' : '/login', { replace: true });
    }, 900);
  };

  return (
    <AuthShell
      kicker="PASSWORD"
      title={
        <>
          换一把<span className="marker">新钥匙</span>
        </>
      }
      subtitle={
        forced
          ? '你的密码是早期规则下设置的，强度不达标。为保护账号，改密之前网站其它功能暂时不可用。'
          : '改密码要过三道：账号、原密码，再加一张图片验证码。不用再开验证器 App。'
      }
      footer={
        <p>
          想起来了？
          <Link to="/login" className="text-foreground underline underline-offset-4">
            回登录页
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {forced ? (
          <div className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-[11px] leading-relaxed text-destructive">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
            <p>
              检测到弱口令，必须修改后才能继续使用。新密码要求 {PASSWORD_MIN}–{PASSWORD_MAX} 位，
              且包含大写、小写、数字、符号中的至少三类。
            </p>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="password-phone" className="text-xs text-muted-foreground">
            账号
          </Label>
          <Input
            id="password-phone"
            autoComplete="username"
            placeholder="手机号或用户名"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password-old" className="text-xs text-muted-foreground">
            原密码
          </Label>
          <Input
            id="password-old"
            type="password"
            autoComplete="current-password"
            placeholder="现在在用的密码"
            value={oldPassword}
            onChange={(event) => setOldPassword(event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password-new" className="text-xs text-muted-foreground">
            新密码
          </Label>
          <Input
            id="password-new"
            type="password"
            autoComplete="new-password"
            placeholder={`${PASSWORD_MIN}–${PASSWORD_MAX} 位，含字母、数字或符号`}
            maxLength={PASSWORD_MAX}
            aria-describedby="password-new-rules"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <PasswordStrength
            id="password-new-rules"
            password={newPassword}
            phone={phone}
            className="pt-1.5"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password-confirm" className="text-xs text-muted-foreground">
            确认新密码
          </Label>
          <Input
            id="password-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="再输一遍"
            maxLength={PASSWORD_MAX}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
          {confirm && confirm !== newPassword ? (
            <p className="text-[11px] text-destructive">两次输入的新密码不一致</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password-captcha" className="text-xs text-muted-foreground">
            图片验证码
          </Label>
          <CaptchaField inputId="password-captcha" onChange={setTicket} />
        </div>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        {done ? <p className="text-xs text-primary">{done}</p> : null}

        <Button type="submit" className="w-full" disabled={ticket.code.length < 4}>
          保存新密码
        </Button>
      </form>
    </AuthShell>
  );
}
