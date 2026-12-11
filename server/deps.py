"""鉴权依赖：登录用户、超级管理员、二次验证（sudo）。

单独成模块，是为了让 app.py 与 admin.py 共用同一套 token 解析逻辑，
同时避免 admin.py 反向 import app 造成循环依赖。

所有对外接口都从这里取当前用户，因此「账号被停用/封禁」的判断只写一处：
已登录的会话在下一次请求时就会被拦下，不需要额外的踢人逻辑。
"""

from __future__ import annotations

import time
from typing import Optional

try:
    from typing import Annotated
except ImportError:  # Python 3.8：Annotated 在 typing_extensions 里
    from typing_extensions import Annotated

from fastapi import Header, HTTPException

try:
    from .db import get_db
except ImportError:  # 允许在 server/ 目录内直接运行
    from db import get_db

# 二次验证有效期：15 分钟。过期后高危操作需要重新输密码。
SUDO_TTL_MS = 15 * 60 * 1000


def _now() -> int:
    return int(time.time() * 1000)


def load_auth(authorization: Optional[str]) -> tuple[dict, str, int]:
    """解析 Bearer Token，返回 (用户行, token, sudo_until)。

    账号状态在这里统一拦截：注销 → 401，停用/封禁 → 403。
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="未登录")
    token = authorization[7:].strip()
    now = _now()
    with get_db() as conn:
        session = conn.execute("SELECT * FROM sessions WHERE token = ?", (token,)).fetchone()
        if not session or session["expires_at"] < now:
            raise HTTPException(status_code=401, detail="登录已过期")
        row = conn.execute("SELECT * FROM users WHERE id = ?", (session["user_id"],)).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="账号不存在")
        user = dict(row)
        sudo_until = int(session["sudo_until"] or 0)

    status = (user.get("status") or "active").lower()
    if status == "deleted":
        raise HTTPException(status_code=401, detail="账号已注销")
    if status == "disabled":
        raise HTTPException(status_code=403, detail="账号已被停用，请联系管理员")
    banned_until = int(user.get("banned_until") or 0)
    if banned_until > now:
        stamp = time.strftime("%Y-%m-%d %H:%M", time.localtime(banned_until / 1000))
        raise HTTPException(status_code=403, detail=f"账号被封禁至 {stamp}")
    return user, token, sudo_until


def current_user(
    authorization: Annotated[Optional[str], Header()] = None,
) -> dict:
    user, _, _ = load_auth(authorization)
    return user


def require_admin(
    authorization: Annotated[Optional[str], Header()] = None,
) -> dict:
    """超管校验。非超管返回 404 而不是 403，不暴露后台存在。"""
    user, _, _ = load_auth(authorization)
    if (user.get("role") or "user") != "super_admin":
        raise HTTPException(status_code=404, detail="Not Found")
    return user


def require_sudo(
    authorization: Annotated[Optional[str], Header()] = None,
) -> dict:
    """高危操作：必须是超管，且 15 分钟内验证过密码。"""
    user, _, sudo_until = load_auth(authorization)
    if (user.get("role") or "user") != "super_admin":
        raise HTTPException(status_code=404, detail="Not Found")
    if sudo_until < _now():
        raise HTTPException(status_code=403, detail="sudo_required")
    return user


def session_token(
    authorization: Annotated[Optional[str], Header()] = None,
) -> str:
    _, token, _ = load_auth(authorization)
    return token


def is_super_admin(user: Optional[dict]) -> bool:
    return bool(user) and (user.get("role") or "user") == "super_admin"
