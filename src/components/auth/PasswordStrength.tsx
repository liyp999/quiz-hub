import { Check, Circle } from 'lucide-react';
import {
  LEVEL_TEXT,
  PASSWORD_MAX,
  PASSWORD_MIN,
  REQUIRED_CLASSES,
  checkPassword,
} from '@/lib/password-policy';

const BAR_COLOR: Record<string, string> = {
  weak: 'bg-destructive',
  fair: 'bg-warning',
  strong: 'bg-success',
  excellent: 'bg-success',
};

const TEXT_COLOR: Record<string, string> = {
  weak: 'text-destructive',
  fair: 'text-warning',
  strong: 'text-success',
  excellent: 'text-success',
};

interface Props {
  password: string;
  /** 传入账号用于"密码不能含账号数字"这一条 */
  phone?: string;
  className?: string;
  id?: string;
}

/**
 * 注册/改密时的口令强度提示：四条规则逐项打勾 + 四段强度条。
 * 规则与后端 server/security.py 保持一致。
 */
export default function PasswordStrength({ password, phone, className, id }: Props) {
  const result = checkPassword(password, phone);
  const shown = result.score;

  const items = [
    {
      key: 'length',
      ok: result.rules.length,
      label: `${PASSWORD_MIN}–${PASSWORD_MAX} 位字符`,
    },
    {
      key: 'classes',
      ok: result.rules.classes,
      label: `大写、小写、数字、符号至少三类（已选 ${result.classes.length}/4）`,
    },
    {
      key: 'noPhone',
      ok: result.rules.noPhone,
      label: '不含账号里的数字',
    },
    {
      key: 'notWeak',
      ok: result.rules.notWeak,
      label: '不是常见弱口令、连续或重复序列',
    },
  ];

  return (
    <div className={className} id={id}>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1" aria-hidden>
          {[0, 1, 2, 3].map((index) => {
            const active = index < shown && shown > 0;
            return (
              <span
                key={index}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  active ? BAR_COLOR[result.level] : 'bg-muted-border/60'
                }`}
              />
            );
          })}
        </div>
        <span
          className={`w-10 shrink-0 text-right text-[11px] tabular-nums ${
            result.level === 'empty' ? 'text-muted-foreground' : TEXT_COLOR[result.level]
          }`}
        >
          {LEVEL_TEXT[result.level] || ''}
        </span>
      </div>

      <ul className="mt-2 grid gap-1 text-[11px] leading-4">
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-1.5">
            {item.ok ? (
              <Check className="mt-px size-3 shrink-0 text-success" strokeWidth={2.5} />
            ) : (
              <Circle className="mt-px size-3 shrink-0 text-muted-foreground/50" strokeWidth={2} />
            )}
            <span className={item.ok ? 'text-muted-foreground' : 'text-muted-foreground/80'}>
              {item.label}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-1.5 text-[10px] leading-4 text-muted-foreground/60">
        密码越难猜，账号越安全——上面几条都要满足。
      </p>
    </div>
  );
}

/** 供表单提交前做一次静默校验，不渲染任何东西。 */
export function passwordReady(password: string, phone?: string) {
  return checkPassword(password, phone).ok;
}

export { REQUIRED_CLASSES };
