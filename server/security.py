"""密码哈希与会话令牌：全部用 Python 标准库实现。

密码用 pbkdf2_hmac + 每用户随机盐，比前端原来的 FNV 哈希安全得多；
口令校验用 hmac.compare_digest 防时序攻击。
"""

from __future__ import annotations

import hashlib
import hmac
import secrets

ITERATIONS = 120_000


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
