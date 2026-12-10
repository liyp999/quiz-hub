"""quiz-hub Python 后端（FastAPI）。

启动：
    server/.venv/Scripts/python.exe -m uvicorn server.app:app --port 27342 --reload

接口前缀统一为 /api。鉴权走 Bearer Token（会话存在 SQLite）。
"""

from __future__ import annotations

import time
from typing import Annotated, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    from . import captcha as captcha_mod
    from .db import get_db, write_db, init_db
    from .security import hash_password, verify_password, new_token, new_id
except ImportError:  # 允许在 server/ 目录内直接运行
    import captcha as captcha_mod
    from db import get_db, write_db, init_db
    from security import hash_password, verify_password, new_token, new_id

app = FastAPI(title="quiz-hub API", version="1.0.0")

# 本地开发时前端走 27341，后端 27342，需要放开 CORS；生产同源部署时可收紧。
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

SESSION_TTL = 8 * 60 * 60 * 1000


@app.on_event("startup")
def on_startup() -> None:
    init_db()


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


class AuthResp(BaseModel):
    ok: bool
    message: str
    user: Optional[UserOut] = None
    token: Optional[str] = None
    expiresAt: Optional[int] = None


def _user_out(row) -> dict:
    return {
        "id": row["id"],
        "provider": row["provider"],
        "phone": row["phone"],
        "nickname": row["nickname"],
        "createdAt": row["created_at"],
    }


def _current_user(
    authorization: Annotated[Optional[str], Header()] = None,
) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="未登录")
    token = authorization[7:].strip()
    now = int(time.time() * 1000)
    with get_db() as conn:
        session = conn.execute(
            "SELECT user_id, expires_at FROM sessions WHERE token = ?", (token,)
        ).fetchone()
        if not session or session["expires_at"] < now:
            raise HTTPException(status_code=401, detail="登录已过期")
        user = conn.execute("SELECT * FROM users WHERE id = ?", (session["user_id"],)).fetchone()
        if not user:
            raise HTTPException(status_code=401, detail="账号不存在")
        return dict(user)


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


def _valid_phone(phone: str) -> bool:
    import re
    return bool(re.fullmatch(r"1[3-9]\d{9}", phone.strip()))


def _create_session(conn, user_id: str, now: int) -> tuple[str, int]:
    token = new_token()
    expires_at = now + SESSION_TTL
    conn.execute(
        "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
        (token, user_id, expires_at, now),
    )
    conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
    return token, expires_at


@app.post("/api/auth/register", response_model=AuthResp)
def register(body: RegisterIn):
    phone = body.phone.strip()
    if not _valid_phone(phone):
        return {"ok": False, "message": "请输入 11 位手机号"}
    if len(body.password) < 6:
        return {"ok": False, "message": "密码至少 6 位"}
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
    if not _valid_phone(phone):
        return {"ok": False, "message": "请输入 11 位手机号"}
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE phone = ?", (phone,)).fetchone()
    if not row:
        return {"ok": False, "message": "这个手机号还没注册"}
    if not verify_password(phone, body.password, row["password_hash"]):
        return {"ok": False, "message": "密码不对，检查一下"}
    return {"ok": True, "message": "密码正确，请输入图片验证码", "user": _user_out(row)}


@app.post("/api/auth/third-party", response_model=AuthResp)
def third_party(body: ThirdPartyIn):
    if body.provider not in ("wechat", "qq"):
        return {"ok": False, "message": "不支持的登录方式"}
    now = int(time.time() * 1000)
    with write_db() as conn:
        uid = f"{body.provider}-demo"
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not row:
            nickname = "微信用户" if body.provider == "wechat" else "QQ 用户"
            conn.execute(
                "INSERT INTO users (id, provider, phone, nickname, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (uid, body.provider, "", nickname, "", now),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
    return {"ok": True, "message": "授权成功，请输入图片验证码", "user": _user_out(row)}


@app.post("/api/auth/finish-login", response_model=AuthResp)
def finish_login(body: FinishLoginIn):
    ok, message = captcha_mod.verify(body.captchaId, body.code)
    if not ok:
        return {"ok": False, "message": message}
    now = int(time.time() * 1000)
    with write_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (body.userId,)).fetchone()
        if not row:
            return {"ok": False, "message": "账号不存在，重新登录"}
        token, expires_at = _create_session(conn, row["id"], now)
    return {
        "ok": True,
        "message": "登录成功",
        "user": _user_out(row),
        "token": token,
        "expiresAt": expires_at,
    }


@app.post("/api/auth/change-password", response_model=AuthResp)
def change_password(body: ChangePasswordIn):
    phone = body.phone.strip()
    if not _valid_phone(phone):
        return {"ok": False, "message": "请输入 11 位手机号"}
    if len(body.newPassword) < 6:
        return {"ok": False, "message": "新密码至少 6 位"}
    with get_db() as conn:
        row = conn.execute("SELECT * FROM users WHERE phone = ?", (phone,)).fetchone()
    if not row:
        return {"ok": False, "message": "这个手机号还没注册"}
    if not row["password_hash"]:
        return {"ok": False, "message": "这个账号没有密码，无法修改"}
    if not verify_password(phone, body.oldPassword, row["password_hash"]):
        return {"ok": False, "message": "原密码不对"}
    ok, message = captcha_mod.verify(body.captchaId, body.code)
    if not ok:
        return {"ok": False, "message": message}
    with write_db() as conn:
        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (hash_password(phone, body.newPassword), row["id"]),
        )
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


class ReplyIn(BaseModel):
    body: str


def _posts_payload(conn, viewer_id: str) -> list[dict]:
    posts = conn.execute("SELECT * FROM posts ORDER BY at DESC").fetchall()
    out = []
    for p in posts:
        replies = [
            {"id": r["id"], "author": r["author"], "body": r["body"], "at": r["at"]}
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
        })
    return out


@app.get("/api/community/posts")
def list_posts(user: dict = CurrentUser):
    with get_db() as conn:
        return {"posts": _posts_payload(conn, user["id"])}


@app.post("/api/community/posts")
def add_post(body: PostIn, user: dict = CurrentUser):
    pid = new_id("p")
    with write_db() as conn:
        conn.execute(
            "INSERT INTO posts (id, author, title, body, at, owner_id) VALUES (?, ?, ?, ?, ?, ?)",
            (pid, user["nickname"], body.title.strip(), body.body.strip(), int(time.time() * 1000), user["id"]),
        )
        return {"posts": _posts_payload(conn, user["id"])}


@app.post("/api/community/posts/{post_id}/like")
def toggle_like(post_id: str, user: dict = CurrentUser):
    uid = user["id"]
    with write_db() as conn:
        row = conn.execute("SELECT liked_by, likes FROM posts WHERE id = ?", (post_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="帖子不存在")
        liked_by = [x for x in row["liked_by"].split(",") if x]
        if uid in liked_by:
            liked_by.remove(uid)
            likes = max(0, row["likes"] - 1)
        else:
            liked_by.append(uid)
            likes = row["likes"] + 1
        conn.execute(
            "UPDATE posts SET liked_by = ?, likes = ? WHERE id = ?",
            (",".join(liked_by), likes, post_id),
        )
        return {"posts": _posts_payload(conn, uid)}


@app.post("/api/community/posts/{post_id}/replies")
def add_reply(post_id: str, body: ReplyIn, user: dict = CurrentUser):
    with write_db() as conn:
        if not conn.execute("SELECT 1 FROM posts WHERE id = ?", (post_id,)).fetchone():
            raise HTTPException(status_code=404, detail="帖子不存在")
        conn.execute(
            "INSERT INTO replies (id, post_id, author, body, at) VALUES (?, ?, ?, ?, ?)",
            (new_id("r"), post_id, user["nickname"], body.body.strip(), int(time.time() * 1000)),
        )
        return {"posts": _posts_payload(conn, user["id"])}


@app.delete("/api/community/posts/{post_id}")
def remove_post(post_id: str, user: dict = CurrentUser):
    with write_db() as conn:
        conn.execute("DELETE FROM replies WHERE post_id = ?", (post_id,))
        conn.execute("DELETE FROM posts WHERE id = ? AND owner_id = ?", (post_id, user["id"]))
        return {"posts": _posts_payload(conn, user["id"])}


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
