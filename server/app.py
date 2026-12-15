"""quiz-hub Python 后端（FastAPI）。

启动：
    server/.venv/Scripts/python.exe -m uvicorn server.app:app --port 27342 --reload

接口前缀统一为 /api。鉴权走 Bearer Token（会话存在 SQLite）。
"""

from __future__ import annotations

import json
import os
import threading
import time
import urllib.parse
from typing import Optional

try:
    from typing import Annotated
except ImportError:  # Python 3.8：Annotated 在 typing_extensions 里
    from typing_extensions import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel, Field

try:
    from . import captcha as captcha_mod
    from . import content as content_mod
    from . import guji
    from . import limits
    from . import oauth as oauth_mod
    from .admin import router as admin_router
    from .db import get_db, write_db, init_db, start_backup_scheduler
    from .deps import current_user as _current_user
    from .deps import is_super_admin
    from .security import (
        hash_password,
        verify_password,
        validate_password,
        new_token,
        new_id,
    )
except ImportError:  # 允许在 server/ 目录内直接运行
    import captcha as captcha_mod
    import content as content_mod
    import guji
    import limits
    import oauth as oauth_mod
    from admin import router as admin_router
    from db import get_db, write_db, init_db, start_backup_scheduler
    from deps import current_user as _current_user
    from deps import is_super_admin
    from security import (
        hash_password,
        verify_password,
        validate_password,
        new_token,
        new_id,
    )

app = FastAPI(title="quiz-hub API", version="1.0.0")

# 生产部署设置 QUIZHUB_ENV=production：演示接口不注册、CORS 可收紧。
DEV_MODE = os.environ.get("QUIZHUB_ENV", "dev").lower() != "production"

# 本地开发时前端走 27341，后端 27342，需要放开 CORS；生产同源部署时可收紧。
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

SESSION_TTL = 8 * 60 * 60 * 1000

# 弱口令账号（pwd_weak=1）只放行这几个「自救」接口，其余 /api/* 一律 403。
# 注意：这里必须白名单而非黑名单，新增接口默认就被保护，不会漏。
_WEAK_PWD_ALLOWLIST = frozenset({
    "/api/auth/verify-password",
    "/api/auth/finish-login",
    "/api/auth/third-party",
    "/api/auth/register",
    "/api/auth/change-password",
    "/api/auth/logout",
    "/api/auth/me",
    "/api/captcha",
    "/api/health",
    "/api/music/tracks",
    "/api/custom-questions",
})


@app.middleware("http")
async def block_weak_password(request: Request, call_next):
    """拦截弱口令账号：登录可以，但改密之前什么都做不了。

    只在前端限制等于没限制，所以在服务端用中间件兜住所有 /api 接口。
    """
    path = request.url.path
    if not path.startswith("/api/") or path in _WEAK_PWD_ALLOWLIST:
        return await call_next(request)
    auth = request.headers.get("authorization") or ""
    if not auth.startswith("Bearer "):
        return await call_next(request)
    token = auth[7:].strip()
    try:
        with get_db() as conn:
            row = conn.execute(
                "SELECT u.pwd_weak FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
                (token,),
            ).fetchone()
    except Exception:
        row = None
    if row and row["pwd_weak"]:
        return JSONResponse(
            status_code=403,
            content={
                "detail": "密码强度不达标，请先修改密码",
                "code": "password_change_required",
            },
            # 这个响应在 CORS 中间件外层生成，手动补头，否则前端读不到 detail
            headers={"Access-Control-Allow-Origin": "*"},
        )
    return await call_next(request)


@app.on_event("startup")
def on_startup() -> None:
    init_db()
    start_backup_scheduler()
    # 内置曲目首次迁移入库（幂等），管理员后续增改存数据库
    try:
        content_mod.migrate_builtin_tracks()
    except Exception:
        pass
    # 古籍书源：过期就在后台补一次书目，不阻塞首屏
    guji.start_auto_sync()


# ───────────────────────────── 通用响应 ─────────────────────────────

class OkResp(BaseModel):
    ok: bool
    message: str


class UserOut(BaseModel):
    id: str
    provider: str
    phone: str
    nickname: str
    createdAt: int
    # 必须下发，否则前端拿不到超管身份，/admin 会对超管也返回 404
    role: str = "user"
    # 口令强度不达标：前端据此强制跳改密页
    passwordWeak: bool = False


class AuthResp(BaseModel):
    ok: bool
    message: str
    user: Optional[UserOut] = None
    token: Optional[str] = None
    expiresAt: Optional[int] = None
    # 顶层冗余一份，前端登录流程不用翻 user 就能判断
    passwordWeak: bool = False


def _user_out(row) -> dict:
    keys = row.keys()
    return {
        "id": row["id"],
        "provider": row["provider"],
        "phone": row["phone"],
        "nickname": row["nickname"],
        "createdAt": row["created_at"],
        "role": (row["role"] if "role" in keys else "user") or "user",
        "passwordWeak": bool(row["pwd_weak"]) if "pwd_weak" in keys else False,
    }


CurrentUser = Depends(_current_user)


# ───────────────────────────── 认证 ─────────────────────────────

class RegisterIn(BaseModel):
    phone: str
    nickname: str = ""
    password: str


class PasswordIn(BaseModel):
    phone: str
    password: str


class ThirdPartyIn(BaseModel):
    provider: str


class FinishLoginIn(BaseModel):
    userId: str
    captchaId: str
    code: str


class ChangePasswordIn(BaseModel):
    phone: str
    oldPassword: str
    newPassword: str
    captchaId: str
    code: str


def _valid_account(phone: str) -> bool:
    """账号校验：手机号，或 3-32 位字母开头、仅含字母/数字/下划线的用户名。

    字段名沿用 phone 以兼容既有数据与密码哈希，不再局限于手机号。
    """
    import re
    value = phone.strip()
    if re.fullmatch(r"1[3-9]\d{9}", value):
        return True
    return bool(re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{2,31}", value))


def _account_blocked(row) -> Optional[str]:
    """账号状态检查：返回拦截文案，正常返回 None。登录各步都要过一遍。"""
    keys = row.keys() if hasattr(row, "keys") else []
    status = (row["status"] if "status" in keys else "active") or "active"
    if status == "deleted":
        return "账号已注销"
    if status == "disabled":
        return "账号已被停用，请联系管理员"
    banned_until = int(row["banned_until"] or 0) if "banned_until" in keys else 0
    if banned_until > int(time.time() * 1000):
        stamp = time.strftime("%Y-%m-%d %H:%M", time.localtime(banned_until / 1000))
        return f"账号被封禁至 {stamp}"
    return None


def _create_session(conn, user_id: str, now: int) -> tuple[str, int]:
    token = new_token()
    expires_at = now + SESSION_TTL
    conn.execute(
        "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
        (token, user_id, expires_at, now),
    )
    conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
    return token, expires_at


def _limit_block(conn, key: str) -> Optional[str]:
    """仍处锁定期返回提示文案，否则 None。"""
    left = limits.locked_ms(conn, key)
    return limits.lock_message(left) if left > 0 else None


def _limit_fail(conn, key: str) -> Optional[str]:
    """记一次失败；刚好触发锁定时返回提示文案，否则 None。"""
    _, left = limits.record_failure(conn, key)
    return limits.lock_message(left) if left > 0 else None


@app.post("/api/auth/register", response_model=AuthResp)
def register(body: RegisterIn):
    phone = body.phone.strip()
    if not _valid_account(phone):
        return {"ok": False, "message": "账号需为 11 位手机号，或 3-32 位字母开头的用户名"}
    pwd_ok, pwd_msg = validate_password(body.password, phone)
    if not pwd_ok:
        return {"ok": False, "message": pwd_msg}
    now = int(time.time() * 1000)
    with write_db() as conn:
        if conn.execute("SELECT 1 FROM users WHERE phone = ?", (phone,)).fetchone():
            return {"ok": False, "message": "这个手机号已经注册过，直接登录吧"}
        uid = new_id("phone")
        nickname = body.nickname.strip() or f"夜读{phone[-4:]}"
        conn.execute(
            "INSERT INTO users (id, provider, phone, nickname, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (uid, "phone", phone, nickname, hash_password(phone, body.password), now),
        )
        token, expires_at = _create_session(conn, uid, now)
    return {
        "ok": True,
        "message": "账号已创建，直接进来",
        "user": {"id": uid, "provider": "phone", "phone": phone, "nickname": nickname, "createdAt": now},
        "token": token,
        "expiresAt": expires_at,
    }


@app.post("/api/auth/verify-password", response_model=AuthResp)
def verify_pwd(body: PasswordIn):
    phone = body.phone.strip()
    if not _valid_account(phone):
        return {"ok": False, "message": "账号需为 11 位手机号，或 3-32 位字母开头的用户名"}
    key = f"phone:{phone}"
    with write_db() as conn:
        blocked = _limit_block(conn, key)
        if blocked:
            return {"ok": False, "message": blocked}
        row = conn.execute("SELECT * FROM users WHERE phone = ?", (phone,)).fetchone()
        if not row:
            # 未注册的手机号同样计数，避免被拿来枚举账号
            return {"ok": False, "message": _limit_fail(conn, key) or "这个手机号还没注册"}
        if not verify_password(phone, body.password, row["password_hash"]):
            return {"ok": False, "message": _limit_fail(conn, key) or "密码不对，检查一下"}
        # 密码正确后才提示账号状态，避免成为账号枚举的旁路
        blocked_reason = _account_blocked(row)
        if blocked_reason:
            return {"ok": False, "message": blocked_reason}
        # 存量账号可能是口令策略上线前用弱口令注册的（例如 123456）。
        # 这里拿到明文，正好按当前规则复核一次：不达标就打标记，
        # 之后除「改密」外的接口全部拒绝，把弱口令账号逼去改密。
        pwd_ok, _ = validate_password(body.password, phone)
        weak = 0 if pwd_ok else 1
        if weak != (row["pwd_weak"] or 0):
            conn.execute("UPDATE users SET pwd_weak = ? WHERE id = ?", (weak, row["id"]))
        limits.clear_failures(conn, key)
    out = _user_out(row)
    out["passwordWeak"] = bool(weak)
    return {
        "ok": True,
        "message": "密码正确，请输入图片验证码",
        "user": out,
        "passwordWeak": bool(weak),
    }


@app.post("/api/auth/third-party", response_model=AuthResp)
def third_party(body: ThirdPartyIn):
    if body.provider not in ("wechat", "qq"):
        return {"ok": False, "message": "不支持的登录方式"}
    now = int(time.time() * 1000)
    # phone 列有 UNIQUE 约束：demo 账号必须用各自唯一的值。
    # 用带冒号的内部格式，既不与其他账号冲突，也不会被当成可用登录账号。
    demo_phone = f"demo:{body.provider}"
    with write_db() as conn:
        uid = f"{body.provider}-demo"
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not row:
            nickname = "微信用户" if body.provider == "wechat" else "QQ 用户"
            conn.execute(
                "INSERT INTO users (id, provider, phone, nickname, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (uid, body.provider, demo_phone, nickname, "", now),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        elif not row["phone"]:
            # 兼容旧数据：早期 demo 账号用空串当 phone，补成唯一值
            conn.execute("UPDATE users SET phone = ? WHERE id = ?", (demo_phone, uid))
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    return {"ok": True, "message": "授权成功，请输入图片验证码", "user": _user_out(row)}


# ───────────────────────────── 第三方 OAuth 登录 ─────────────────────────────

@app.get("/api/auth/oauth/status")
def oauth_status():
    """告诉前端第三方登录是否开放，以及每种形态是否可用。"""
    return {"ok": True, "enabled": oauth_mod.is_open(), "modes": oauth_mod.status()}


@app.get("/api/auth/oauth/authorize")
def oauth_authorize(mode: str, request: Request):
    """生成授权跳转地址，同时落一条 state 防 CSRF。未配置凭证时 configured=False。"""
    if mode not in oauth_mod.MODES:
        return JSONResponse(status_code=400, content={"ok": False, "message": "不支持的登录方式"})
    if not oauth_mod.is_open():
        return {"ok": False, "enabled": False, "message": "该登录方式暂未开放"}
    if not oauth_mod.is_configured(mode):
        return {"ok": False, "configured": False, "message": "该登录方式尚未配置"}
    state = new_token()
    now = int(time.time() * 1000)
    with write_db() as conn:
        conn.execute(
            "INSERT INTO oauth_states (token, kind, provider, user_id, expires_at) VALUES (?, 'state', ?, '', ?)",
            (state, mode, now + oauth_mod.STATE_TTL_MS),
        )
    url = oauth_mod.authorize_url(mode, state, request)
    if not url:
        return JSONResponse(status_code=500, content={"ok": False, "message": "授权地址生成失败"})
    return {"ok": True, "configured": True, "url": url, "state": state}


def _frontend_base(request: Request) -> str:
    """回调后要把票据带回前端登录页。本地 dev：后端 27342 → 前端 27341；生产同源。"""
    configured = oauth_mod._env("OAUTH_FRONTEND_BASE").rstrip("/")
    if configured:
        return configured
    proto = request.headers.get("x-forwarded-proto", request.url.scheme or "http")
    host = request.headers.get("host", "127.0.0.1:27342")
    if host.startswith("127.0.0.1:27342") or host.startswith("localhost:27342"):
        host = host.replace("27342", "27341")
    return f"{proto}://{host}"


def _bind_oauth_identity(conn, mode: str, ident: dict, now: int) -> Optional[str]:
    """把第三方身份映射到本地 user_id；找不到或状态异常返回 None。"""
    provider = "wechat" if mode.startswith("wechat") else "qq"
    openid = ident["openid"]
    unionid = ident.get("unionid", "")

    # 已绑定过：直接复用（同时用 unionid 归并同平台不同应用）
    row = conn.execute(
        "SELECT user_id FROM oauth_identities WHERE provider = ? AND openid = ?",
        (mode, openid),
    ).fetchone()
    if not row and unionid:
        row = conn.execute(
            "SELECT user_id FROM oauth_identities WHERE unionid = ? AND unionid != '' LIMIT 1",
            (unionid,),
        ).fetchone()
    if row:
        uid = row["user_id"]
        user = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if user and _account_blocked(user) is None:
            return uid
        return None

    # 首次登录：建本地用户。phone 用带 provider 前缀的唯一占位串，不与真实账号冲突。
    uid = new_id(provider)
    placeholder = f"oauth:{mode}:{openid}"
    nickname = (ident.get("nickname") or ("微信用户" if provider == "wechat" else "QQ 用户")).strip()
    conn.execute(
        "INSERT INTO users (id, provider, phone, nickname, password_hash, created_at) VALUES (?, ?, ?, ?, '', ?)",
        (uid, provider, placeholder, nickname, now),
    )
    conn.execute(
        "INSERT INTO oauth_identities (provider, openid, unionid, user_id, nickname, avatar, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (mode, openid, unionid, uid, nickname, ident.get("avatar", ""), now),
    )
    return uid


@app.get("/api/auth/oauth/callback/{mode}")
def oauth_callback(mode: str, request: Request, code: str = "", state: str = "", errcode: str = ""):
    """第三方回调：校验 state → code 换身份 → 绑定账号 → 生成 ticket → 跳回前端验证码关卡。"""
    front = _frontend_base(request)

    def redirect_with(kind: str, message: str = ""):
        sep = "&" if "?" in front else "?"
        tail = f"{sep}oauth={kind}"
        if message:
            tail += f"&oauthMsg={urllib.parse.quote(message)}"
        return RedirectResponse(url=f"{front}/login{tail}", status_code=302)

    if mode not in oauth_mod.MODES:
        return redirect_with("error", "不支持的登录方式")
    if not oauth_mod.is_open():
        return redirect_with("error", "该登录方式暂未开放")
    if errcode or not code:
        return redirect_with("error", "用户取消授权或授权失败")
    now = int(time.time() * 1000)
    # state 一次性校验
    with write_db() as conn:
        srow = conn.execute(
            "SELECT token FROM oauth_states WHERE token = ? AND kind = 'state' AND provider = ? AND expires_at > ?",
            (state, mode, now),
        ).fetchone()
        if not srow:
            return redirect_with("error", "授权已过期，请重试")
        conn.execute("DELETE FROM oauth_states WHERE token = ?", (state,))

    try:
        ident = oauth_mod.exchange_code(mode, code, request)
    except Exception as exc:  # 网络/第三方返回异常
        return redirect_with("error", str(exc)[:80])

    with write_db() as conn:
        uid = _bind_oauth_identity(conn, mode, ident, now)
        if not uid:
            return redirect_with("error", "该账号已被停用或注销")
        ticket = new_token()
        conn.execute(
            "INSERT INTO oauth_states (token, kind, provider, user_id, expires_at) VALUES (?, 'ticket', ?, ?, ?)",
            (ticket, mode, uid, now + oauth_mod.TICKET_TTL_MS),
        )
    sep = "&" if "?" in front else "?"
    return RedirectResponse(url=f"{front}/login{sep}oauth=ticket&ticket={ticket}", status_code=302)


class OAuthExchangeIn(BaseModel):
    ticket: str


@app.post("/api/auth/oauth/exchange", response_model=AuthResp)
def oauth_exchange(body: OAuthExchangeIn):
    """前端用回调票据换 userId，随后进入原有图片验证码关卡（finish-login）。"""
    now = int(time.time() * 1000)
    with write_db() as conn:
        row = conn.execute(
            "SELECT user_id, provider FROM oauth_states WHERE token = ? AND kind = 'ticket' AND expires_at > ?",
            (body.ticket, now),
        ).fetchone()
        if not row:
            return {"ok": False, "message": "授权票据无效或已过期，请重新授权"}
        conn.execute("DELETE FROM oauth_states WHERE token = ?", (body.ticket,))
        user = conn.execute("SELECT * FROM users WHERE id = ?", (row["user_id"],)).fetchone()
        if not user:
            return {"ok": False, "message": "账号不存在"}
        blocked = _account_blocked(user)
        if blocked:
            return {"ok": False, "message": blocked}
    provider_label = "微信" if row["provider"].startswith("wechat") else "QQ"
    return {
        "ok": True,
        "message": f"{provider_label}授权成功，请输入图片验证码",
        "user": _user_out(user),
    }


@app.post("/api/auth/finish-login", response_model=AuthResp)
def finish_login(body: FinishLoginIn):
    key = f"login:{body.userId}"
    with get_db() as conn:
        blocked = _limit_block(conn, key)
    if blocked:
        return {"ok": False, "message": blocked}
    # captcha.verify 内部会自己拿写锁，这里不能嵌套 write_db
    ok, message = captcha_mod.verify(body.captchaId, body.code)
    if not ok:
        with write_db() as conn:
            blocked = _limit_fail(conn, key)
        return {"ok": False, "message": blocked or message}
    now = int(time.time() * 1000)
    with write_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (body.userId,)).fetchone()
        if not row:
            return {"ok": False, "message": "账号不存在，重新登录"}
        blocked_reason = _account_blocked(row)
        if blocked_reason:
            return {"ok": False, "message": blocked_reason}
        token, expires_at = _create_session(conn, row["id"], now)
        conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now, row["id"]))
        limits.clear_failures(conn, key)
    return {
        "ok": True,
        "message": "登录成功",
        "user": _user_out(row),
        "token": token,
        "expiresAt": expires_at,
        "passwordWeak": bool(row["pwd_weak"]),
    }


@app.post("/api/auth/change-password", response_model=AuthResp)
def change_password(body: ChangePasswordIn):
    phone = body.phone.strip()
    if not _valid_account(phone):
        return {"ok": False, "message": "账号需为 11 位手机号，或 3-32 位字母开头的用户名"}
    pwd_ok, pwd_msg = validate_password(body.newPassword, phone)
    if not pwd_ok:
        return {"ok": False, "message": pwd_msg}
    key = f"phone:{phone}"
    with write_db() as conn:
        blocked = _limit_block(conn, key)
        if blocked:
            return {"ok": False, "message": blocked}
        row = conn.execute("SELECT * FROM users WHERE phone = ?", (phone,)).fetchone()
        if not row:
            return {"ok": False, "message": _limit_fail(conn, key) or "这个手机号还没注册"}
        if not row["password_hash"]:
            return {"ok": False, "message": "这个账号没有密码，无法修改"}
        if not verify_password(phone, body.oldPassword, row["password_hash"]):
            return {"ok": False, "message": _limit_fail(conn, key) or "原密码不对"}
    ok, message = captcha_mod.verify(body.captchaId, body.code)
    if not ok:
        with write_db() as conn:
            blocked = _limit_fail(conn, key)
        return {"ok": False, "message": blocked or message}
    with write_db() as conn:
        conn.execute(
            "UPDATE users SET password_hash = ?, pwd_weak = 0 WHERE id = ?",
            (hash_password(phone, body.newPassword), row["id"]),
        )
        limits.clear_failures(conn, key)
    return {"ok": True, "message": "密码已更新", "user": _user_out(row)}


@app.get("/api/auth/me", response_model=AuthResp)
def me(user: dict = CurrentUser):
    return {"ok": True, "message": "已登录", "user": _user_out(user)}


@app.post("/api/auth/logout", response_model=OkResp)
def logout(authorization: Annotated[Optional[str], Header()] = None):
    if authorization and authorization.startswith("Bearer "):
        with write_db() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (authorization[7:].strip(),))
    return {"ok": True, "message": "已退出"}


# ───────────────────────────── 验证码 ─────────────────────────────

@app.get("/api/captcha")
def get_captcha():
    return captcha_mod.issue()


# ───────────────────────────── 答题进度 ─────────────────────────────

class AttemptIn(BaseModel):
    questionId: str
    selected: int
    correct: bool


class SettingsIn(BaseModel):
    volume: Optional[float] = None
    repeat: Optional[bool] = None


def _day_key(ms: int) -> str:
    return time.strftime("%Y-%m-%d", time.localtime(ms / 1000))


@app.get("/api/progress")
def get_progress(user: dict = CurrentUser):
    """一次拉回该用户的答题/错题/每日统计/设置，前端登录后可整体刷新。"""
    uid = user["id"]
    with get_db() as conn:
        attempts = {
            r["question_id"]: {"selected": r["selected"], "at": r["at"], "correct": bool(r["correct"])}
            for r in conn.execute("SELECT * FROM attempts WHERE user_id = ?", (uid,))
        }
        wrong = {
            r["question_id"]: {"selected": r["selected"], "at": r["at"]}
            for r in conn.execute("SELECT * FROM wrong WHERE user_id = ?", (uid,))
        }
        daily = {
            r["day"]: {"answered": r["answered"], "correct": r["correct"]}
            for r in conn.execute("SELECT * FROM daily WHERE user_id = ?", (uid,))
        }
        s = conn.execute("SELECT * FROM settings WHERE user_id = ?", (uid,)).fetchone()
        settings = {"volume": s["volume"], "repeat": bool(s["repeat"])} if s else {"volume": 0.8, "repeat": True}
    return {"attempts": attempts, "wrong": wrong, "daily": daily, "settings": settings}


@app.post("/api/progress/attempt", response_model=OkResp)
def record_attempt(body: AttemptIn, user: dict = CurrentUser):
    uid = user["id"]
    at = int(time.time() * 1000)
    day = _day_key(at)
    with write_db() as conn:
        conn.execute(
            """INSERT INTO attempts (user_id, question_id, selected, correct, at) VALUES (?, ?, ?, ?, ?)
               ON CONFLICT(user_id, question_id) DO UPDATE SET selected=excluded.selected, correct=excluded.correct, at=excluded.at""",
            (uid, body.questionId, body.selected, int(body.correct), at),
        )
        conn.execute(
            """INSERT INTO daily (user_id, day, answered, correct) VALUES (?, ?, 1, ?)
               ON CONFLICT(user_id, day) DO UPDATE SET answered=daily.answered+1, correct=daily.correct+excluded.correct""",
            (uid, day, int(body.correct)),
        )
        if body.correct:
            conn.execute("DELETE FROM wrong WHERE user_id = ? AND question_id = ?", (uid, body.questionId))
        else:
            conn.execute(
                """INSERT INTO wrong (user_id, question_id, selected, at) VALUES (?, ?, ?, ?)
                   ON CONFLICT(user_id, question_id) DO UPDATE SET selected=excluded.selected, at=excluded.at""",
                (uid, body.questionId, body.selected, at),
            )
    return {"ok": True, "message": "已记录"}


@app.delete("/api/progress/wrong/{question_id}", response_model=OkResp)
def remove_wrong(question_id: str, user: dict = CurrentUser):
    with write_db() as conn:
        conn.execute("DELETE FROM wrong WHERE user_id = ? AND question_id = ?", (user["id"], question_id))
    return {"ok": True, "message": "已移出错题本"}


@app.delete("/api/progress/wrong", response_model=OkResp)
def clear_wrong(user: dict = CurrentUser):
    with write_db() as conn:
        conn.execute("DELETE FROM wrong WHERE user_id = ?", (user["id"],))
    return {"ok": True, "message": "错题本已清空"}


@app.put("/api/progress/settings", response_model=OkResp)
def save_settings(body: SettingsIn, user: dict = CurrentUser):
    uid = user["id"]
    with write_db() as conn:
        conn.execute(
            """INSERT INTO settings (user_id, volume, repeat) VALUES (?, ?, ?)
               ON CONFLICT(user_id) DO UPDATE SET
                 volume=COALESCE(excluded.volume, settings.volume),
                 repeat=COALESCE(excluded.repeat, settings.repeat)""",
            (
                uid,
                body.volume if body.volume is not None else None,
                int(body.repeat) if body.repeat is not None else None,
            ),
        )
    return {"ok": True, "message": "设置已保存"}


# ───────────────────────────── 交流区 ─────────────────────────────

class PostIn(BaseModel):
    title: str
    body: str
    client_id: Optional[str] = None


class ReplyIn(BaseModel):
    body: str
    client_id: Optional[str] = None


def _create_notification(
    conn,
    recipient_id: str,
    actor_id: str,
    actor_name: str,
    kind: str,
    post_id: str,
    excerpt: str,
) -> None:
    """给帖子作者写一条站内提醒；自己操作自己不提醒。"""
    if not recipient_id or recipient_id == actor_id:
        return
    conn.execute(
        """INSERT INTO notifications
           (id, recipient_id, actor_id, actor_name, type, post_id, excerpt, read, at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)""",
        (
            new_id("n"), recipient_id, actor_id, actor_name,
            kind, post_id, excerpt.strip()[:160], int(time.time() * 1000),
        ),
    )


def _posts_payload(conn, viewer_id: str) -> list[dict]:
    # 被管理员隐藏的帖子对普通用户不可见；置顶帖排在最前
    posts = conn.execute("SELECT * FROM posts WHERE hidden = 0 ORDER BY pinned DESC, at DESC").fetchall()
    out = []
    for p in posts:
        replies = [
            {"id": r["id"], "author": r["author"], "body": r["body"], "at": r["at"], "ownerId": r["owner_id"]}
            for r in conn.execute("SELECT * FROM replies WHERE post_id = ? ORDER BY at ASC", (p["id"],))
        ]
        liked_by = [x for x in p["liked_by"].split(",") if x]
        out.append({
            "id": p["id"],
            "author": p["author"],
            "title": p["title"],
            "body": p["body"],
            "at": p["at"],
            "likes": p["likes"],
            "liked": viewer_id in liked_by,
            "replies": replies,
            "ownerId": p["owner_id"],
            "pinned": bool(p["pinned"]),
            "locked": bool(p["locked"]),
        })
    return out


@app.get("/api/community/posts")
def list_posts(user: dict = CurrentUser):
    with get_db() as conn:
        return {"posts": _posts_payload(conn, user["id"])}


@app.post("/api/community/posts")
def add_post(body: PostIn, user: dict = CurrentUser):
    with write_db() as conn:
        # client_id 幂等：离线重试重放时若已写入则跳过，避免重复发帖
        if body.client_id:
            dup = conn.execute("SELECT 1 FROM posts WHERE id = ? AND owner_id = ?", (body.client_id, user["id"])).fetchone()
            if dup:
                return {"posts": _posts_payload(conn, user["id"])}
        conn.execute(
            "INSERT INTO posts (id, author, title, body, at, owner_id) VALUES (?, ?, ?, ?, ?, ?)",
            (body.client_id or new_id("p"), user["nickname"], body.title.strip(), body.body.strip(), int(time.time() * 1000), user["id"]),
        )
        return {"posts": _posts_payload(conn, user["id"])}


class LikeIn(BaseModel):
    liked: Optional[bool] = None  # 不传则切换；传入则设为该状态，便于离线重试幂等


@app.post("/api/community/posts/{post_id}/like")
def toggle_like(post_id: str, body: Optional[LikeIn] = None, user: dict = CurrentUser):
    uid = user["id"]
    with write_db() as conn:
        row = conn.execute("SELECT liked_by, likes FROM posts WHERE id = ?", (post_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="帖子不存在")
        liked_by = [x for x in row["liked_by"].split(",") if x]
        was_liked = uid in liked_by
        # 指定状态时已是目标状态就直接返回，重复重放不会翻转
        if body and body.liked is not None and body.liked == was_liked:
            return {"posts": _posts_payload(conn, uid)}
        if was_liked:
            liked_by.remove(uid)
            likes = max(0, row["likes"] - 1)
            newly_liked = False
            # 取消点赞时撤销之前生成的点赞提醒，避免对方收到已失效的通知
            conn.execute(
                "DELETE FROM notifications WHERE post_id = ? AND actor_id = ? AND type = 'like'",
                (post_id, uid),
            )
        else:
            liked_by.append(uid)
            likes = row["likes"] + 1
            newly_liked = True
        conn.execute(
            "UPDATE posts SET liked_by = ?, likes = ? WHERE id = ?",
            (",".join(liked_by), likes, post_id),
        )
        if newly_liked:
            owner = conn.execute(
                "SELECT owner_id, title FROM posts WHERE id = ?", (post_id,)
            ).fetchone()
            if owner:
                _create_notification(
                    conn, owner["owner_id"] or "", uid, user["nickname"],
                    "like", post_id, owner["title"],
                )
        return {"posts": _posts_payload(conn, uid)}


@app.post("/api/community/posts/{post_id}/replies")
def add_reply(post_id: str, body: ReplyIn, user: dict = CurrentUser):
    with write_db() as conn:
        post = conn.execute("SELECT owner_id, locked FROM posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            raise HTTPException(status_code=404, detail="帖子不存在")
        if post["locked"]:
            raise HTTPException(status_code=403, detail="该帖子已被锁定，不能回复")
        if body.client_id:
            dup = conn.execute("SELECT 1 FROM replies WHERE id = ?", (body.client_id,)).fetchone()
            if dup:
                return {"posts": _posts_payload(conn, user["id"])}
        conn.execute(
            "INSERT INTO replies (id, post_id, author, body, at, recipient_id, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                body.client_id or new_id("r"), post_id, user["nickname"], body.body.strip(),
                int(time.time() * 1000), post["owner_id"] or "", user["id"],
            ),
        )
        _create_notification(
            conn, post["owner_id"] or "", user["id"], user["nickname"],
            "reply", post_id, body.body,
        )
        return {"posts": _posts_payload(conn, user["id"])}


@app.delete("/api/community/posts/{post_id}")
def remove_post(post_id: str, user: dict = CurrentUser):
    with write_db() as conn:
        owned = conn.execute(
            "SELECT 1 FROM posts WHERE id = ? AND owner_id = ?", (post_id, user["id"])
        ).fetchone()
        if not owned:
            return {"posts": _posts_payload(conn, user["id"])}
        conn.execute("DELETE FROM replies WHERE post_id = ?", (post_id,))
        # 帖子没了，指向它的提醒也要一起清掉，否则点击会跳到不存在的帖子
        conn.execute("DELETE FROM notifications WHERE post_id = ?", (post_id,))
        conn.execute("DELETE FROM posts WHERE id = ?", (post_id,))
        return {"posts": _posts_payload(conn, user["id"])}


# ───────────────────────────── 站内提醒 ─────────────────────────────

def _notification_out(row) -> dict:
    return {
        "id": row["id"],
        "type": row["type"],
        "actorName": row["actor_name"],
        "postId": row["post_id"],
        "excerpt": row["excerpt"],
        "read": bool(row["read"]),
        "at": row["at"],
    }


def _unread_count(conn, user_id: str) -> int:
    return conn.execute(
        "SELECT COUNT(*) AS n FROM notifications WHERE recipient_id = ? AND read = 0",
        (user_id,),
    ).fetchone()["n"]


@app.get("/api/notifications/unread")
def unread_count(user: dict = CurrentUser):
    with get_db() as conn:
        return {"unread": _unread_count(conn, user["id"])}


@app.get("/api/notifications")
def list_notifications(user: dict = CurrentUser):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM notifications WHERE recipient_id = ? ORDER BY at DESC LIMIT 50",
            (user["id"],),
        ).fetchall()
        return {"notifications": [_notification_out(row) for row in rows]}


@app.post("/api/notifications/read")
def read_all_notifications(user: dict = CurrentUser):
    with write_db() as conn:
        conn.execute(
            "UPDATE notifications SET read = 1 WHERE recipient_id = ? AND read = 0",
            (user["id"],),
        )
        return {"ok": True, "unread": 0}


@app.post("/api/notifications/{notification_id}/read")
def read_one_notification(notification_id: str, user: dict = CurrentUser):
    """单条已读：点开某条提醒时只把它标为已读，其余未读保留。"""
    with write_db() as conn:
        conn.execute(
            "UPDATE notifications SET read = 1 WHERE id = ? AND recipient_id = ?",
            (notification_id, user["id"]),
        )
        return {"ok": True, "unread": _unread_count(conn, user["id"])}


# 演示接口只在开发环境注册；生产设置 QUIZHUB_ENV=production 后该路由不存在。
if DEV_MODE:

    @app.post("/api/notifications/demo")
    def demo_notification(user: dict = CurrentUser):
        """演示用：给自己造一条模拟回复提醒，指向自己最近的一条帖子，方便验证点击定位。"""
        with write_db() as conn:
            own = conn.execute(
                "SELECT id FROM posts WHERE owner_id = ? ORDER BY at DESC LIMIT 1",
                (user["id"],),
            ).fetchone()
            post_id = own["id"] if own else "demo"
            _create_notification(
                conn, user["id"], "demo-user", "夜读 7788", "reply", post_id,
                "（演示）这条模拟回复点击后会定位到你的帖子，并自动展开回复框。",
            )
            return {"ok": True, "unread": _unread_count(conn, user["id"]), "postId": post_id}


# ──────────────── 普通用户侧：公告 / 举报 / 题目纠错 ────────────────

# 后台接口整体挂载；所有路由内部自带 require_admin 依赖。
app.include_router(admin_router)


class ReportIn(BaseModel):
    targetType: str
    targetId: str
    reason: str = ""


@app.get("/api/announcements")
def public_announcements(user: dict = CurrentUser):
    """生效中的公告，最多 5 条，置顶优先。"""
    with get_db() as conn:
        rows = conn.execute(
            "SELECT id, title, body, level, pinned, at FROM announcements"
            " WHERE active = 1 ORDER BY pinned DESC, at DESC LIMIT 5"
        ).fetchall()
    return {"announcements": [dict(r) for r in rows]}


@app.post("/api/reports")
def create_report(body: ReportIn, user: dict = CurrentUser):
    if body.targetType not in ("post", "reply", "user"):
        return {"ok": False, "message": "举报对象不合法"}
    now = int(time.time() * 1000)
    with write_db() as conn:
        dup = conn.execute(
            "SELECT 1 FROM reports WHERE reporter_id = ? AND target_type = ? AND target_id = ? AND status = 'pending'",
            (user["id"], body.targetType, body.targetId),
        ).fetchone()
        if dup:
            return {"ok": False, "message": "你已经举报过这条内容，正在处理中"}
        recent = conn.execute(
            "SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? AND at > ?",
            (user["id"], now - 3600_000),
        ).fetchone()["n"]
        if recent >= 10:
            return {"ok": False, "message": "举报太频繁，休息一下再来"}
        conn.execute(
            "INSERT INTO reports (id, target_type, target_id, reporter_id, reason, status, at)"
            " VALUES (?, ?, ?, ?, ?, 'pending', ?)",
            (new_id("rp"), body.targetType, body.targetId, user["id"], (body.reason or "").strip()[:200], now),
        )
    return {"ok": True, "message": "已提交，管理员会尽快处理"}


class QuestionFlagIn(BaseModel):
    questionId: str
    kind: str = "content"
    note: str = ""


@app.post("/api/question-flags")
def create_question_flag(body: QuestionFlagIn, user: dict = CurrentUser):
    kind = body.kind if body.kind in ("content", "answer", "typo") else "content"
    with write_db() as conn:
        dup = conn.execute(
            "SELECT 1 FROM question_flags WHERE question_id = ? AND reporter_id = ? AND status = 'pending'",
            (body.questionId, user["id"]),
        ).fetchone()
        if dup:
            return {"ok": False, "message": "这题你已经反馈过了"}
        conn.execute(
            "INSERT INTO question_flags (id, question_id, reporter_id, kind, note, status, at)"
            " VALUES (?, ?, ?, ?, ?, 'pending', ?)",
            (new_id("qf"), body.questionId, user["id"], kind, (body.note or "").strip()[:200], int(time.time() * 1000)),
        )
    return {"ok": True, "message": "已收到反馈，谢谢"}


@app.get("/api/question-overrides")
def public_overrides():
    """题目覆盖表：前端取题后应用（hide 跳过、fix 覆盖字段）。不下发内部备注。"""
    with get_db() as conn:
        rows = conn.execute("SELECT question_id, action, patch FROM question_overrides").fetchall()
    return {
        "overrides": {
            r["question_id"]: {"action": r["action"], "patch": json.loads(r["patch"] or "{}")}
            for r in rows
        }
    }


# ───────────────────────────── 可持续内容：音乐 / 自定义题目 ─────────────────────────────

@app.get("/api/music/tracks")
def public_music_tracks():
    """音乐曲目列表（管理员可持续增改）。音频地址走 /api/audio/。"""
    return {"tracks": content_mod.list_tracks(include_disabled=False)}


@app.get("/api/audio/{name}")
def public_audio(name: str):
    """站内音频流，支持 Range 由 FileResponse 处理。仅允许 data/audio 下的文件。"""
    path = content_mod.audio_path("audio/" + name)
    if not path or not os.path.exists(path):
        raise HTTPException(status_code=404, detail="音频不存在")
    ext = os.path.splitext(name)[1].lower()
    return FileResponse(path, media_type=content_mod.AUDIO_MIME.get(ext, "audio/mpeg"))


@app.get("/api/question-assets/{name}")
def public_question_asset(name: str):
    """题目配图：只允许 data/question-assets 下的已上传文件。"""
    path = content_mod.question_asset_path("question-assets/" + name)
    if not path or not os.path.exists(path):
        raise HTTPException(status_code=404, detail="图片不存在")
    ext = os.path.splitext(name)[1].lower()
    return FileResponse(path, media_type=content_mod.IMAGE_MIME.get(ext, "application/octet-stream"))


@app.get("/api/custom-questions")
def public_custom_questions(stage: Optional[str] = None):
    """管理员自定义题目，前端叠加到静态题库；弱口令账号也可读取。"""
    if stage and stage not in content_mod.VALID_STAGES:
        return {"questions": []}
    return {"questions": content_mod.list_custom_questions(stage=stage, include_disabled=False)}


# ───────────────────────────── 古籍书架 ─────────────────────────────
# 书目与正文来自公开的公版古籍书源，抓到的内容落库缓存，接口只做读取。
# 同步是运维动作：定时在后台补书目，管理员也可以手动触发一次。

@app.get("/api/guji/stats")
def guji_stats(user: dict = CurrentUser):
    return guji.stats()


@app.get("/api/guji/books")
def guji_books(
    user: dict = CurrentUser,
    q: str = Query("", max_length=40),
    section: str = Query("", max_length=8),
    category: str = Query("", max_length=16),
    source: str = Query("", max_length=20),
    offset: int = Query(0, ge=0, le=100000),
    limit: int = Query(30, ge=1, le=60),
):
    if section and section not in guji.SECTION_ORDER:
        raise HTTPException(status_code=400, detail="部类不存在")
    if source and source not in (guji.SOURCE_NAME,) + guji.ALT_SOURCES:
        raise HTTPException(status_code=400, detail="书源不存在")
    return guji.list_books(
        q=q.strip(), section=section, category=category, source=source,
        offset=offset, limit=limit,
    )


@app.get("/api/guji/books/{book_id}")
def guji_book(book_id: str, user: dict = CurrentUser):
    try:
        return guji.book_detail(book_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="这本书不在古籍库里")
    except Exception:
        raise HTTPException(status_code=502, detail="书源暂时连不上，稍后再试")


@app.get("/api/guji/books/{book_id}/chapters/{idx}")
def guji_chapter(book_id: str, idx: int, user: dict = CurrentUser):
    if idx < 0 or idx > 2000:
        raise HTTPException(status_code=400, detail="章节序号超出范围")
    try:
        return guji.get_chapter(book_id, idx)
    except KeyError:
        raise HTTPException(status_code=404, detail="这一章不存在")
    except Exception:
        raise HTTPException(status_code=502, detail="这一章没取到正文，稍后再试")


@app.post("/api/admin/guji/sync")
def guji_sync(user: dict = CurrentUser):
    """手动触发一次书目同步（后台跑，前端轮询 /api/guji/stats 看进度）。"""
    if user.get("role") != "super_admin":
        raise HTTPException(status_code=403, detail="只有管理员可以同步书源")
    if guji.SYNC_STATE.get("running"):
        return {"ok": False, "message": "已经在同步了", "sync": dict(guji.SYNC_STATE)}

    def run() -> None:
        try:
            guji.sync_catalog()
        except Exception:
            pass

    threading.Thread(target=run, name="guji-manual-sync", daemon=True).start()
    return {"ok": True, "message": "已开始同步，稍后自动完成", "sync": dict(guji.SYNC_STATE)}


@app.post("/api/admin/guji/prewarm")
def guji_prewarm(user: dict = CurrentUser):
    """手动预热热门书：后台补目录与首篇正文，前端轮询 stats.prewarm 看进度。"""
    if user.get("role") != "super_admin":
        raise HTTPException(status_code=403, detail="只有管理员可以预热书库")
    return guji.start_prewarm()


# ───────────────────────────── 健康检查 ─────────────────────────────

@app.get("/api/health")
def health():
    return {"ok": True, "service": "quiz-hub-api", "time": int(time.time() * 1000)}


@app.get("/")
def root():
    """后端根路径：返回服务信息，避免直接访问时出现 Not Found。"""
    return {
        "service": "quiz-hub Python API",
        "version": "1.0.0",
        "docs": "/docs",
        "frontend": "http://localhost:27341",
        "note": "这是后端 API 服务，请在 /docs 查看接口文档，或访问前端地址使用应用。",
    }
