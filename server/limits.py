"""登录/验证码失败限流。

按 key（如 phone:13800000000 / login:<userId>）记录连续失败次数，
超过阈值临时锁定。计数存 SQLite，服务重启不丢失。
"""

from __future__ import annotations

import time

MAX_FAILURES = 5            # 连续失败 5 次后锁定
LOCK_MS = 5 * 60 * 1000     # 锁定 5 分钟
WINDOW_MS = 15 * 60 * 1000  # 计数窗口：间隔超过 15 分钟重新计数


def _now() -> int:
    return int(time.time() * 1000)


def locked_ms(conn, key: str) -> int:
    """仍处锁定期返回剩余毫秒数，否则返回 0。"""
    row = conn.execute(
        "SELECT locked_until FROM login_attempts WHERE key = ?", (key,)
    ).fetchone()
    if not row:
        return 0
    return max(0, row["locked_until"] - _now())


def record_failure(conn, key: str) -> tuple[int, int]:
    """记一次失败，返回 (当前连续失败数, 本次触发的锁定剩余毫秒数)。

    触发锁定时把计数清零，解锁后重新开始计数，避免永久锁死。
    """
    now = _now()
    row = conn.execute(
        "SELECT failures, updated_at FROM login_attempts WHERE key = ?", (key,)
    ).fetchone()
    failures = 1
    if row and now - row["updated_at"] <= WINDOW_MS:
        failures = row["failures"] + 1

    locked_until = 0
    if failures >= MAX_FAILURES:
        locked_until = now + LOCK_MS
        failures = 0

    conn.execute(
        """INSERT INTO login_attempts (key, failures, locked_until, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET
             failures=excluded.failures,
             locked_until=excluded.locked_until,
             updated_at=excluded.updated_at""",
        (key, failures, locked_until, now),
    )
    return failures, LOCK_MS if locked_until else 0


def clear_failures(conn, key: str) -> None:
    """成功后清空计数。"""
    conn.execute("DELETE FROM login_attempts WHERE key = ?", (key,))


def lock_message(left_ms: int) -> str:
    minutes = max(1, (left_ms + 59_999) // 60_000)
    return f"尝试次数过多，请 {minutes} 分钟后再试"
