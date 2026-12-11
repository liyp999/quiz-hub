"""密码哈希与会话令牌：全部用 Python 标准库实现。

密码用 pbkdf2_hmac + 每用户随机盐，比前端原来的 FNV 哈希安全得多；
口令校验用 hmac.compare_digest 防时序攻击。

另外提供 validate_password：口令强度策略，与前端的
src/lib/password-policy.ts 是同一套规则（前端负责提示，这里是真正的闸门）。
依据 GB/T 22239-2019 身份鉴别条款与 GB/T 39786-2021 密码应用基本要求。
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets

ITERATIONS = 120_000

PASSWORD_MIN = 8
PASSWORD_MAX = 32
REQUIRED_CLASSES = 3

_SPECIAL = re.compile(r"[^A-Za-z0-9]")

# 常见弱口令，全部小写比较
_WEAK_PASSWORDS = {
    "12345678", "123456789", "1234567890", "11111111", "00000000", "88888888",
    "password", "password1", "password123", "passw0rd", "p@ssw0rd", "qwertyui",
    "qwerty123", "abc12345", "abcd1234", "a1234567", "1qaz2wsx", "1q2w3e4r",
    "iloveyou", "woaini1314", "5201314520", "asdfghjk", "zxcvbnm1", "admin123",
    "admin888", "root1234", "test1234", "letmein1", "welcome1", "monkey123",
    "quizhub1", "quizhub123", "yezixi123", "yezixi2024", "yezixi2025", "yezixi2026",
}

_SEQUENCES = (
    "abcdefghijklmnopqrstuvwxyz",
    "0123456789",
    "qwertyuiop",
    "asdfghjkl",
    "zxcvbnm",
)

_REPEAT_SAME = re.compile(r"(.)\1{3,}")
_REPEAT_BLOCK = re.compile(r"^(.{1,4})\1{2,}$", re.S)


def _class_count(password: str) -> int:
    count = 0
    if re.search(r"[a-z]", password):
        count += 1
    if re.search(r"[A-Z]", password):
        count += 1
    if re.search(r"[0-9]", password):
        count += 1
    if _SPECIAL.search(password):
        count += 1
    return count


def _max_sequential_run(password: str) -> int:
    """最长的连续序列片段（升序或降序）。密码长度上限 32，O(n^2) 足够。"""
    lower = password.lower()
    best = 0
    for i in range(len(lower)):
        for j in range(i + best + 1, len(lower) + 1):
            chunk = lower[i:j]
            reversed_chunk = chunk[::-1]
            if any(chunk in seq or reversed_chunk in seq for seq in _SEQUENCES):
                best = j - i
            else:
                break
    return best


def _looks_sequential(password: str) -> bool:
    """序列占了一半以上才算有规律：abcdEFG1! 通过，abcd1234 / qwerty12 拦截。"""
    run = _max_sequential_run(password)
    return run >= 4 and run * 2 >= len(password)


def _contains_phone(password: str, phone: str | None) -> bool:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) < 8:
        return False
    return digits in password or digits[-8:] in password


def validate_password(password: str, phone: str | None = None) -> tuple[bool, str]:
    """返回 (是否通过, 不通过原因)。原因文案与前端一致，可直接展示。"""
    if not password:
        return False, "请设置密码"
    if len(password) < PASSWORD_MIN:
        return False, f"密码至少 {PASSWORD_MIN} 位"
    if len(password) > PASSWORD_MAX:
        return False, f"密码最多 {PASSWORD_MAX} 位"
    if _contains_phone(password, phone):
        return False, "密码不能包含账号里的连续数字"

    lower = password.lower()
    if (
        lower in _WEAK_PASSWORDS
        or _looks_sequential(password)
        or _REPEAT_SAME.search(password)
        or _REPEAT_BLOCK.match(password)
    ):
        return False, "这个密码太常见或太有规律，换一个"

    if _class_count(password) < REQUIRED_CLASSES:
        return False, "大写字母、小写字母、数字、特殊符号，至少包含三类"

    return True, ""


def hash_password(phone: str, password: str) -> str:
    salt = secrets.token_bytes(16)
    key = hashlib.pbkdf2_hmac(
        "sha256", f"{phone}:{password}".encode("utf-8"), salt, ITERATIONS
    )
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${key.hex()}"


def verify_password(phone: str, password: str, stored: str) -> bool:
    try:
        scheme, iterations, salt_hex, key_hex = stored.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        key = hashlib.pbkdf2_hmac(
            "sha256", f"{phone}:{password}".encode("utf-8"), bytes.fromhex(salt_hex), int(iterations)
        )
        return hmac.compare_digest(key, bytes.fromhex(key_hex))
    except (ValueError, TypeError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def new_id(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(8)}"
