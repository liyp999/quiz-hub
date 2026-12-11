/**
 * 口令强度策略。
 *
 * 依据：
 * - GB/T 22239-2019《信息安全技术 网络安全等级保护基本要求》身份鉴别条款：
 *   口令长度不少于 8 位，由数字、字母、特殊字符组成，并具备一定复杂度。
 * - GB/T 39786-2021《信息安全技术 信息系统密码应用基本要求》：
 *   口令应有复杂度与长度约束，禁止使用弱口令。
 *
 * 本站取值（比最低要求略严，便于通过测评）：
 * - 长度 8–32 位
 * - 大写字母 / 小写字母 / 数字 / 特殊符号 四类中至少包含三类
 * - 不得包含手机号（完整号码或后 8 位）
 * - 不得为常见弱口令，不得为连续或重复序列
 *
 * 注意：后端 server/security.py 的 validate_password 是本文件的等价实现，
 * 规则改动时两边必须同步，前端只负责提示，后端才是真正的闸门。
 */

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 32;
export const REQUIRED_CLASSES = 3;

const SPECIAL = /[^A-Za-z0-9]/;

/** 常见弱口令（小写比较）。只放最常被撞库命中的一小撮，避免把文件撑大。 */
const WEAK_PASSWORDS = new Set([
  '12345678', '123456789', '1234567890', '11111111', '00000000', '88888888',
  'password', 'password1', 'password123', 'passw0rd', 'p@ssw0rd', 'qwertyui',
  'qwerty123', 'abc12345', 'abcd1234', 'a1234567', '1qaz2wsx', '1q2w3e4r',
  'iloveyou', 'woaini1314', '5201314520', 'asdfghjk', 'zxcvbnm1', 'admin123',
  'admin888', 'root1234', 'test1234', 'letmein1', 'welcome1', 'monkey123',
  'quizhub1', 'quizhub123', 'yezixi123', 'yezixi2024', 'yezixi2025', 'yezixi2026',
]);

/** 键盘行与数字、字母序列，用于识别 abcd1234 / qwerty 这类"看着复杂其实很弱"的口令。 */
const SEQUENCES = [
  'abcdefghijklmnopqrstuvwxyz',
  '0123456789',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
];

const CLASS_LABELS = {
  lower: '小写字母 a–z',
  upper: '大写字母 A–Z',
  digit: '数字 0–9',
  special: '特殊符号 !@#$%…',
} as const;

export type CharClass = keyof typeof CLASS_LABELS;

export interface PasswordCheck {
  /** 是否通过全部硬性规则 */
  ok: boolean;
  /** 0–4，0 表示空，用于强度条 */
  score: number;
  /** 强度文案 */
  level: 'empty' | 'weak' | 'fair' | 'strong' | 'excellent';
  /** 命中的字符类别 */
  classes: CharClass[];
  /** 各条规则的通过情况，供清单 UI 使用 */
  rules: {
    length: boolean;
    classes: boolean;
    noPhone: boolean;
    notWeak: boolean;
  };
  /** 不通过时给出的第一条具体原因 */
  message: string;
}

export function classLabel(key: CharClass): string {
  return CLASS_LABELS[key];
}

export function detectClasses(password: string): CharClass[] {
  const found: CharClass[] = [];
  if (/[a-z]/.test(password)) found.push('lower');
  if (/[A-Z]/.test(password)) found.push('upper');
  if (/[0-9]/.test(password)) found.push('digit');
  if (SPECIAL.test(password)) found.push('special');
  return found;
}

/**
 * 最长连续序列片段长度（升序或降序，出现在任一键盘行/字母表/数字表里）。
 * 单独一个 4 位连续片段不足以判死刑（abcdEFG1! 其实是好密码），
 * 只有序列占了密码的一半以上才认为"有规律"。
 */
function maxSequentialRun(password: string): number {
  const lower = password.toLowerCase();
  let best = 0;
  for (let i = 0; i < lower.length; i += 1) {
    for (let j = i + best + 1; j <= lower.length; j += 1) {
      const chunk = lower.slice(i, j);
      const reversed = [...chunk].reverse().join('');
      if (SEQUENCES.some((seq) => seq.includes(chunk) || seq.includes(reversed))) {
        best = j - i;
      } else {
        break;
      }
    }
  }
  return best;
}

function looksSequential(password: string): boolean {
  const run = maxSequentialRun(password);
  return run >= 4 && run * 2 >= password.length;
}

/** 同一字符重复 4 次以上，或 2–4 位的短模式重复 3 次以上（abcabcabc） */
function hasRepeatedPattern(password: string): boolean {
  if (/(.)\1{3,}/.test(password)) return true;
  return /^(.{1,4})\1{2,}$/.test(password);
}

export function containsPhone(password: string, phone?: string): boolean {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 8) return false;
  if (password.includes(digits)) return true;
  const tail = digits.slice(-8);
  return password.includes(tail);
}

function looksWeak(password: string): boolean {
  const lower = password.toLowerCase();
  if (WEAK_PASSWORDS.has(lower)) return true;
  if (looksSequential(password)) return true;
  if (hasRepeatedPattern(password)) return true;
  return false;
}

/**
 * 校验口令。phone 参与校验（不允许把手机号写进密码）。
 * 返回的 message 直接可以展示给用户。
 */
export function checkPassword(password: string, phone?: string): PasswordCheck {
  const classes = detectClasses(password);
  const rules = {
    length: password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX,
    classes: classes.length >= REQUIRED_CLASSES,
    noPhone: !containsPhone(password, phone),
    notWeak: password.length > 0 && !looksWeak(password),
  };

  let message = '';
  if (!password) {
    message = '请设置密码';
  } else if (password.length < PASSWORD_MIN) {
    message = `密码至少 ${PASSWORD_MIN} 位`;
  } else if (password.length > PASSWORD_MAX) {
    message = `密码最多 ${PASSWORD_MAX} 位`;
  } else if (!rules.noPhone) {
    message = '密码不能包含账号里的连续数字';
  } else if (!rules.notWeak) {
    message = '这个密码太常见或太有规律，换一个';
  } else if (!rules.classes) {
    message = '大写字母、小写字母、数字、特殊符号，至少包含三类';
  }

  const ok = rules.length && rules.classes && rules.noPhone && rules.notWeak;

  let score = 0;
  if (password) {
    score = 1;
    if (rules.length) score += 1;
    if (classes.length >= 3) score += 1;
    if (classes.length === 4 && password.length >= 12) score += 1;
    if (!rules.notWeak || !rules.noPhone) score = Math.min(score, 1);
  }
  score = Math.max(0, Math.min(4, score));

  const level: PasswordCheck['level'] = !password
    ? 'empty'
    : score <= 1
      ? 'weak'
      : score === 2
        ? 'fair'
        : score === 3
          ? 'strong'
          : 'excellent';

  return { ok, score, level, classes, rules, message };
}

export const LEVEL_TEXT: Record<PasswordCheck['level'], string> = {
  empty: '',
  weak: '太弱',
  fair: '一般',
  strong: '够强',
  excellent: '很强',
};
