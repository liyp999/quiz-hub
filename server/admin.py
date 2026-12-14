"""超级管理员后台接口。

挂载在 /api/admin 下，所有路由都要求 super_admin。
高危操作（重置密码、删号、改角色、下载/恢复备份）额外要求 sudo 二次验证。

设计要点：
- 不暴露后台存在：非超管访问一律 404。
- 不可自伤：不能停用自己、不能删自己、不能取消自己的超管身份。
- 每次写操作都落一条 admin_audit，和业务写在同一个事务里。
"""

from __future__ import annotations

import json
import os
import secrets
import sqlite3
import time
from typing import Optional

try:
    from typing import Annotated
except ImportError:  # Python 3.8：Annotated 在 typing_extensions 里
    from typing_extensions import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

try:
    from . import content as content_mod
    from .db import BACKUP_DIR, DB_PATH, backup_db, connect, get_db, write_db
    from .deps import SUDO_TTL_MS, require_admin, require_sudo, session_token
    from .security import hash_password, new_id, verify_password
except ImportError:  # 允许在 server/ 目录内直接运行
    import content as content_mod
    from db import BACKUP_DIR, DB_PATH, backup_db, connect, get_db, write_db
    from deps import SUDO_TTL_MS, require_admin, require_sudo, session_token
    from security import hash_password, new_id, verify_password

router = APIRouter(prefix="/api/admin", tags=["admin"])

Admin = Annotated[dict, Depends(require_admin)]
Sudo = Annotated[dict, Depends(require_sudo)]
Token = Annotated[str, Depends(session_token)]

PAGE_SIZE = 20


def _now() -> int:
    return int(time.time() * 1000)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return (request.client.host if request.client else "")[:64]


def audit(
    conn: sqlite3.Connection,
    admin: dict,
    request: Request,
    action: str,
    target_type: str,
    target_id: str = "",
    detail: Optional[dict] = None,
) -> None:
    """写一条审计记录。必须与业务写在同一个事务里，保证不留无记录的变更。"""
    conn.execute(
        "INSERT INTO admin_audit (id, admin_id, admin_name, action, target_type, target_id, detail, ip, user_agent, at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            new_id("a"),
            admin["id"],
            admin.get("nickname") or "",
            action,
            target_type,
            target_id,
            json.dumps(detail or {}, ensure_ascii=False)[:2000],
            _client_ip(request),
            (request.headers.get("user-agent") or "")[:300],
            _now(),
        ),
    )


def _mask_phone(phone: str) -> str:
    digits = (phone or "").strip()
    if len(digits) == 11:
        return f"{digits[:3]}****{digits[-4:]}"
    return digits


def _notify_removed(conn: sqlite3.Connection, owner_id: str, target_id: str, kind: str) -> None:
    """内容被管理员移除时给作者一条中性提示：不暴露操作人，也不附带原文。"""
    if not owner_id:
        return
    conn.execute(
        "INSERT INTO notifications (id, recipient_id, actor_id, actor_name, type, post_id, excerpt, read, at)"
        " VALUES (?, ?, '', '系统', 'system', ?, ?, 0, ?)",
        (new_id("n"), owner_id, target_id, f"你的{kind}因违反社区规范已被管理员移除", _now()),
    )


def _page_offset(page: int) -> int:
    page = max(1, int(page or 1))
    return (page - 1) * PAGE_SIZE


def _temp_password() -> str:
    """生成 12 位临时密码，四类字符各一个，保证能通过口令策略。"""
    lower = "abcdefghijkmnopqrstuvwxyz"
    upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    digits = "23456789"
    special = "!@#$%^&*-_=+"
    pool = lower + upper + digits + special
    chars = [
        secrets.choice(lower),
        secrets.choice(upper),
        secrets.choice(digits),
        secrets.choice(special),
    ] + [secrets.choice(pool) for _ in range(8)]
    rng = secrets.SystemRandom()
    rng.shuffle(chars)
    return "".join(chars)


# ───────────────────────────── 二次验证 ─────────────────────────────

class SudoIn(BaseModel):
    password: str


@router.post("/sudo")
def sudo_verify(body: SudoIn, admin: Admin, token: Token):
    """高危操作前重输自己的密码，通过后 15 分钟内免重复验证。"""
    phone = (admin.get("phone") or "").strip()
    if not phone:
        return {"ok": False, "message": "当前账号没有密码，无法二次验证"}
    if not verify_password(phone, body.password, admin.get("password_hash") or ""):
        return {"ok": False, "message": "密码不对"}
    until = _now() + SUDO_TTL_MS
    with write_db() as conn:
        conn.execute("UPDATE sessions SET sudo_until = ? WHERE token = ?", (until, token))
    return {"ok": True, "message": "验证通过，15 分钟内有效", "sudoUntil": until}


@router.get("/me")
def admin_me(admin: Admin, token: Token):
    with get_db() as conn:
        row = conn.execute("SELECT sudo_until FROM sessions WHERE token = ?", (token,)).fetchone()
    return {
        "ok": True,
        "admin": {
            "id": admin["id"],
            "nickname": admin.get("nickname"),
            "phone": _mask_phone(admin.get("phone") or ""),
            "role": admin.get("role"),
        },
        "sudoUntil": int(row["sudo_until"] or 0) if row else 0,
    }


# ───────────────────────────── 总览 ─────────────────────────────

@router.get("/overview")
def overview(admin: Admin):
    now = _now()
    day_start = int(time.mktime(time.localtime()[:3] + (0, 0, 0, 0, 0, -1)) * 1000)
    week_ago = now - 7 * 86400_000
    with get_db() as conn:
        q = conn.execute(
            """
            SELECT
              (SELECT COUNT(*) FROM users WHERE status <> 'deleted') AS users,
              (SELECT COUNT(*) FROM users WHERE status <> 'deleted' AND created_at >= ?) AS new_today,
              (SELECT COUNT(*) FROM users WHERE last_login_at >= ?) AS active7,
              (SELECT COUNT(*) FROM attempts WHERE at >= ?) AS answers_today,
              (SELECT COUNT(*) FROM attempts) AS answers_total,
              (SELECT COUNT(*) FROM posts WHERE hidden = 0) AS posts,
              (SELECT COUNT(*) FROM replies) AS replies,
              (SELECT COUNT(*) FROM reports WHERE status = 'pending') AS pending_reports,
              (SELECT COUNT(*) FROM sessions WHERE expires_at > ?) AS sessions
            """,
            (day_start, week_ago, day_start, now),
        ).fetchone()
        pending_flags = conn.execute(
            "SELECT COUNT(*) AS n FROM question_flags WHERE status = 'pending'"
        ).fetchone()["n"]
    return {
        "ok": True,
        "stats": {**dict(q), "pendingFlags": pending_flags},
    }


# ───────────────────────────── 用户管理 ─────────────────────────────

@router.get("/users")
def list_users(
    admin: Admin,
    q: str = "",
    status: str = "all",
    page: int = 1,
):
    where = ["u.status <> 'deleted'"]
    params: list = []
    keyword = (q or "").strip()
    if keyword:
        where.append("(u.phone LIKE ? OR u.nickname LIKE ? OR u.id LIKE ?)")
        params += [f"%{keyword}%", f"%{keyword}%", f"%{keyword}%"]
    if status in ("active", "disabled"):
        where.append("u.status = ?")
        params.append(status)
    clause = " AND ".join(where)
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS n FROM users u WHERE {clause}", params).fetchone()["n"]
        rows = conn.execute(
            f"""
            SELECT u.*,
              (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id) AS answers,
              (SELECT COUNT(*) FROM posts p WHERE p.owner_id = u.id AND p.hidden = 0) AS post_count
            FROM users u WHERE {clause}
            ORDER BY u.created_at DESC LIMIT ? OFFSET ?
            """,
            params + [PAGE_SIZE, _page_offset(page)],
        ).fetchall()
    return {
        "ok": True,
        "total": total,
        "page": max(1, page),
        "pageSize": PAGE_SIZE,
        "users": [
            {
                "id": r["id"],
                "phone": _mask_phone(r["phone"]),
                "nickname": r["nickname"],
                "provider": r["provider"],
                "role": r["role"] or "user",
                "status": r["status"] or "active",
                "bannedUntil": int(r["banned_until"] or 0),
                "createdAt": r["created_at"],
                "lastLoginAt": int(r["last_login_at"] or 0),
                "answers": r["answers"],
                "posts": r["post_count"],
                # 弱口令待整改：该用户下次登录会被强制改密
                "passwordWeak": bool(r["pwd_weak"]),
            }
            for r in rows
        ],
    }


@router.get("/users/{user_id}")
def user_detail(user_id: str, admin: Admin, request: Request):
    with get_db() as conn:
        r = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not r:
            raise HTTPException(status_code=404, detail="用户不存在")
        answers = conn.execute(
            "SELECT COUNT(*) AS n, COALESCE(SUM(correct), 0) AS c FROM attempts WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        wrong = conn.execute("SELECT COUNT(*) AS n FROM wrong WHERE user_id = ?", (user_id,)).fetchone()["n"]
        posts = conn.execute("SELECT COUNT(*) AS n FROM posts WHERE owner_id = ?", (user_id,)).fetchone()["n"]
        replies = conn.execute("SELECT COUNT(*) AS n FROM replies WHERE owner_id = ?", (user_id,)).fetchone()["n"]
        recent = conn.execute(
            "SELECT id, title, at, hidden FROM posts WHERE owner_id = ? ORDER BY at DESC LIMIT 10",
            (user_id,),
        ).fetchall()
    with write_db() as conn:
        audit(conn, admin, request, "user.view", "user", user_id)
    return {
        "ok": True,
        "user": {
            "id": r["id"],
            "phone": _mask_phone(r["phone"]),
            "nickname": r["nickname"],
            "provider": r["provider"],
            "role": r["role"] or "user",
            "status": r["status"] or "active",
            "bannedUntil": int(r["banned_until"] or 0),
            "createdAt": r["created_at"],
            "lastLoginAt": int(r["last_login_at"] or 0),
        },
        "stats": {
            "answers": answers["n"],
            "correct": answers["c"],
            "accuracy": round(answers["c"] / answers["n"] * 100, 1) if answers["n"] else 0,
            "wrong": wrong,
            "posts": posts,
            "replies": replies,
        },
        "recentPosts": [dict(p) for p in recent],
    }


class UserStatusIn(BaseModel):
    status: str              # active | disabled
    until: Optional[int] = None   # 定时封禁：毫秒时间戳
    reason: str = ""


@router.post("/users/{user_id}/status")
def set_user_status(user_id: str, body: UserStatusIn, admin: Admin, request: Request):
    if body.status not in ("active", "disabled"):
        return {"ok": False, "message": "状态只能是 active 或 disabled"}
    if user_id == admin["id"]:
        return {"ok": False, "message": "不能停用自己的账号"}
    until = int(body.until or 0)
    with write_db() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="用户不存在")
        if target["role"] == "super_admin" and body.status == "disabled":
            return {"ok": False, "message": "不能停用其他超级管理员"}
        conn.execute(
            "UPDATE users SET status = ?, banned_until = ? WHERE id = ?",
            (body.status, until if body.status == "disabled" else 0, user_id),
        )
        kicked = 0
        if body.status == "disabled":
            # 停用即刻失效：删掉全部会话，下一次请求就被拦下
            kicked = conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,)).rowcount
        audit(
            conn, admin, request, f"user.{body.status}", "user", user_id,
            {"until": until, "reason": body.reason, "kicked": kicked},
        )
    return {"ok": True, "message": "已停用并踢下线" if body.status == "disabled" else "已恢复"}


@router.post("/users/{user_id}/logout")
def force_logout(user_id: str, admin: Admin, request: Request):
    with write_db() as conn:
        n = conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,)).rowcount
        audit(conn, admin, request, "user.logout", "user", user_id, {"sessions": n})
    return {"ok": True, "message": f"已让 {n} 个会话下线"}


@router.post("/users/{user_id}/reset-password")
def reset_password(user_id: str, admin: Sudo, request: Request):
    if user_id == admin["id"]:
        return {"ok": False, "message": "请用「修改密码」改自己的密码"}
    with write_db() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="用户不存在")
        phone = (target["phone"] or "").strip()
        if not phone or target["provider"] != "phone":
            return {"ok": False, "message": "该账号不是密码登录账号，无法重置密码"}
        password = _temp_password()
        conn.execute(
            # 临时密码是按策略生成的强口令，重置后必须同时清掉弱口令标记，
            # 否则用户拿着新密码登录仍会被中间件拦在改密页。
            "UPDATE users SET password_hash = ?, pwd_weak = 0 WHERE id = ?",
            (hash_password(phone, password), user_id),
        )
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
        # 临时密码只在这一刻可见，库里只有哈希
        audit(conn, admin, request, "user.reset_password", "user", user_id)
    return {"ok": True, "message": "已重置，请把临时密码线下告知用户", "password": password}


class UserPatchIn(BaseModel):
    nickname: Optional[str] = None


@router.patch("/users/{user_id}")
def patch_user(user_id: str, body: UserPatchIn, admin: Admin, request: Request):
    nickname = (body.nickname or "").strip()
    if not 2 <= len(nickname) <= 20:
        return {"ok": False, "message": "昵称需要 2–20 个字符"}
    with write_db() as conn:
        conn.execute("UPDATE users SET nickname = ? WHERE id = ?", (nickname, user_id))
        audit(conn, admin, request, "user.rename", "user", user_id, {"nickname": nickname})
    return {"ok": True, "message": "昵称已更新"}


class RoleIn(BaseModel):
    role: str


@router.post("/users/{user_id}/role")
def set_role(user_id: str, body: RoleIn, admin: Sudo, request: Request):
    if body.role not in ("user", "super_admin"):
        return {"ok": False, "message": "角色只能是 user 或 super_admin"}
    if user_id == admin["id"]:
        return {"ok": False, "message": "不能修改自己的角色"}
    with write_db() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="用户不存在")
        if body.role == "user" and target["role"] == "super_admin":
            remaining = conn.execute(
                "SELECT COUNT(*) AS n FROM users WHERE role = 'super_admin' AND status <> 'deleted'"
            ).fetchone()["n"]
            if remaining <= 1:
                return {"ok": False, "message": "至少保留一个超级管理员"}
        conn.execute("UPDATE users SET role = ? WHERE id = ?", (body.role, user_id))
        audit(conn, admin, request, "user.set_role", "user", user_id, {"role": body.role})
    return {"ok": True, "message": "角色已更新"}


@router.delete("/users/{user_id}")
def delete_user(user_id: str, admin: Sudo, request: Request):
    if user_id == admin["id"]:
        return {"ok": False, "message": "不能删除自己的账号"}
    with write_db() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="用户不存在")
        if target["role"] == "super_admin":
            return {"ok": False, "message": "请先取消其超管身份"}
        # 软删除：手机号换成占位值，释放唯一索引；内容保留但作者显示已注销
        conn.execute(
            "UPDATE users SET status = 'deleted', phone = ?, nickname = ? WHERE id = ?",
            (f"deleted_{user_id}", "已注销用户", user_id),
        )
        conn.execute("UPDATE posts SET author = '已注销用户' WHERE owner_id = ?", (user_id,))
        conn.execute("UPDATE replies SET author = '已注销用户' WHERE owner_id = ?", (user_id,))
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
        conn.execute("DELETE FROM notifications WHERE recipient_id = ? OR actor_id = ?", (user_id, user_id))
        audit(conn, admin, request, "user.delete", "user", user_id)
    return {"ok": True, "message": "账号已注销，内容保留"}


@router.delete("/users/{user_id}/purge")
def purge_user(user_id: str, admin: Sudo, request: Request):
    """彻底删除账号及其全部个人数据（不可逆）。

    与上面的「注销」不同：注销只标记状态、保留内容；这里会把该用户
    从库里连同答题、错题、设置、会话、OAuth 映射、发帖/回复、通知、
    举报/纠错等一并移除，并把其 ID 从别人的点赞列表里剔除。
    审计记录（admin_audit）按"只增不删"原则保留。
    """
    if user_id == admin["id"]:
        return {"ok": False, "message": "不能删除自己的账号"}
    with write_db() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="用户不存在")
        if target["role"] == "super_admin":
            return {"ok": False, "message": "请先取消其超管身份"}

        # 该用户发的帖子 → 连同帖下所有回复一起删（否则留孤儿回复）
        post_ids = [r[0] for r in conn.execute("SELECT id FROM posts WHERE owner_id = ?", (user_id,))]
        for pid in post_ids:
            conn.execute("DELETE FROM replies WHERE post_id = ?", (pid,))
        conn.execute("DELETE FROM posts WHERE owner_id = ?", (user_id,))
        # 该用户在别人帖子下的回复
        conn.execute("DELETE FROM replies WHERE owner_id = ? OR recipient_id = ?", (user_id, user_id))
        # 通知：发给他的、他触发的、以及指向已删除帖子的
        conn.execute("DELETE FROM notifications WHERE recipient_id = ? OR actor_id = ?", (user_id, user_id))
        for pid in post_ids:
            conn.execute("DELETE FROM notifications WHERE post_id = ?", (pid,))
        # 从其他帖子的点赞列表里剔除该用户
        for row in conn.execute("SELECT id, liked_by FROM posts WHERE liked_by LIKE ?", (f"%{user_id}%",)).fetchall():
            kept = [x for x in (row["liked_by"] or "").split(",") if x and x != user_id]
            conn.execute("UPDATE posts SET liked_by = ? WHERE id = ?", (",".join(kept), row["id"]))
        # 个人学习数据与身份数据（显式列出表与关联列，captchas 不关联用户故不在此列）
        personal = (
            ("sessions", "user_id"),
            ("attempts", "user_id"),
            ("daily", "user_id"),
            ("wrong", "user_id"),
            ("settings", "user_id"),
            ("oauth_identities", "user_id"),
            ("oauth_states", "user_id"),
            ("reports", "reporter_id"),
            ("question_flags", "reporter_id"),
        )
        for table, col in personal:
            conn.execute(f"DELETE FROM {table} WHERE {col} = ?", (user_id,))
        conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
        audit(conn, admin, request, "user.purge", "user", user_id,
              {"nickname": target["nickname"], "posts_removed": len(post_ids)})
    return {"ok": True, "message": "账号及全部数据已彻底删除，不可恢复"}


# ───────────────────────────── 内容管理 ─────────────────────────────

@router.get("/posts")
def admin_posts(
    admin: Admin,
    q: str = "",
    filter: str = "all",
    page: int = 1,
):
    where = ["1 = 1"]
    params: list = []
    keyword = (q or "").strip()
    if keyword:
        where.append("(p.title LIKE ? OR p.body LIKE ? OR p.author LIKE ?)")
        params += [f"%{keyword}%"] * 3
    if filter == "hidden":
        where.append("p.hidden = 1")
    elif filter == "pinned":
        where.append("p.pinned = 1")
    clause = " AND ".join(where)
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS n FROM posts p WHERE {clause}", params).fetchone()["n"]
        rows = conn.execute(
            f"""
            SELECT p.*,
              (SELECT COUNT(*) FROM replies r WHERE r.post_id = p.id) AS reply_count,
              (SELECT COUNT(*) FROM reports rp WHERE rp.target_type = 'post' AND rp.target_id = p.id AND rp.status = 'pending') AS report_count
            FROM posts p WHERE {clause}
            ORDER BY p.pinned DESC, p.at DESC LIMIT ? OFFSET ?
            """,
            params + [PAGE_SIZE, _page_offset(page)],
        ).fetchall()
    return {
        "ok": True,
        "total": total,
        "page": max(1, page),
        "pageSize": PAGE_SIZE,
        "posts": [
            {
                "id": r["id"],
                "author": r["author"],
                "ownerId": r["owner_id"],
                "title": r["title"],
                "body": r["body"],
                "at": r["at"],
                "likes": r["likes"],
                "pinned": bool(r["pinned"]),
                "locked": bool(r["locked"]),
                "hidden": bool(r["hidden"]),
                "replyCount": r["reply_count"],
                "reportCount": r["report_count"],
            }
            for r in rows
        ],
    }


@router.get("/posts/{post_id}/replies")
def admin_replies(post_id: str, admin: Admin):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM replies WHERE post_id = ? ORDER BY at ASC", (post_id,)
        ).fetchall()
    return {
        "ok": True,
        "replies": [
            {"id": r["id"], "author": r["author"], "ownerId": r["owner_id"], "body": r["body"], "at": r["at"]}
            for r in rows
        ],
    }


class PostActionIn(BaseModel):
    action: str   # hide | show | pin | unpin | lock | unlock | delete


@router.post("/posts/{post_id}/action")
def post_action(post_id: str, body: PostActionIn, admin: Admin, request: Request):
    action = body.action
    mapping = {
        "hide": "hidden = 1",
        "show": "hidden = 0",
        "pin": "pinned = 1",
        "unpin": "pinned = 0",
        "lock": "locked = 1",
        "unlock": "locked = 0",
    }
    with write_db() as conn:
        post = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
        if not post:
            raise HTTPException(status_code=404, detail="帖子不存在")
        if action == "delete":
            conn.execute("DELETE FROM replies WHERE post_id = ?", (post_id,))
            conn.execute("DELETE FROM notifications WHERE post_id = ?", (post_id,))
            conn.execute("DELETE FROM posts WHERE id = ?", (post_id,))
            conn.execute(
                "UPDATE reports SET status = 'resolved', handled_by = ?, handled_at = ?"
                " WHERE target_type = 'post' AND target_id = ? AND status = 'pending'",
                (admin["id"], _now(), post_id),
            )
            _notify_removed(conn, post["owner_id"] or "", "", "帖子")
            audit(conn, admin, request, "post.delete", "post", post_id, {"title": post["title"]})
            return {"ok": True, "message": "帖子已删除"}
        if action not in mapping:
            return {"ok": False, "message": "不支持的操作"}
        conn.execute(f"UPDATE posts SET {mapping[action]} WHERE id = ?", (post_id,))
        audit(conn, admin, request, f"post.{action}", "post", post_id, {"title": post["title"]})
    return {"ok": True, "message": "已更新"}


@router.delete("/replies/{reply_id}")
def delete_reply(reply_id: str, admin: Admin, request: Request):
    with write_db() as conn:
        reply = conn.execute("SELECT * FROM replies WHERE id = ?", (reply_id,)).fetchone()
        if not reply:
            raise HTTPException(status_code=404, detail="回复不存在")
        conn.execute("DELETE FROM replies WHERE id = ?", (reply_id,))
        conn.execute("DELETE FROM notifications WHERE post_id = ? AND excerpt = ?", (reply["post_id"], reply["body"]))
        _notify_removed(conn, reply["owner_id"] or "", reply["post_id"], "回复")
        conn.execute(
            "UPDATE reports SET status = 'resolved', handled_by = ?, handled_at = ?"
            " WHERE target_type = 'reply' AND target_id = ? AND status = 'pending'",
            (admin["id"], _now(), reply_id),
        )
        audit(conn, admin, request, "reply.delete", "reply", reply_id, {"postId": reply["post_id"]})
    return {"ok": True, "message": "回复已删除"}


class BulkDeleteIn(BaseModel):
    ids: list[str]


@router.post("/posts/bulk-delete")
def bulk_delete_posts(body: BulkDeleteIn, admin: Admin, request: Request):
    ids = [x for x in (body.ids or []) if x][:50]
    if not ids:
        return {"ok": False, "message": "没有选中任何帖子"}
    marks = ",".join("?" * len(ids))
    with write_db() as conn:
        conn.execute(f"DELETE FROM replies WHERE post_id IN ({marks})", ids)
        conn.execute(f"DELETE FROM notifications WHERE post_id IN ({marks})", ids)
        n = conn.execute(f"DELETE FROM posts WHERE id IN ({marks})", ids).rowcount
        audit(conn, admin, request, "post.bulk_delete", "post", "", {"ids": ids, "deleted": n})
    return {"ok": True, "message": f"已删除 {n} 条"}


# ───────────────────────────── 举报处理 ─────────────────────────────

@router.get("/reports")
def list_reports(admin: Admin, status: str = "pending", page: int = 1):
    where = ["1 = 1"]
    params: list = []
    if status in ("pending", "resolved", "rejected"):
        where.append("r.status = ?")
        params.append(status)
    clause = " AND ".join(where)
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS n FROM reports r WHERE {clause}", params).fetchone()["n"]
        rows = conn.execute(
            f"""
            SELECT r.*, u.nickname AS reporter_name,
              CASE r.target_type
                WHEN 'post'  THEN (SELECT title FROM posts WHERE id = r.target_id)
                WHEN 'reply' THEN (SELECT body FROM replies WHERE id = r.target_id)
                WHEN 'user'  THEN (SELECT nickname FROM users WHERE id = r.target_id)
              END AS target_name
            FROM reports r LEFT JOIN users u ON u.id = r.reporter_id
            WHERE {clause} ORDER BY r.at DESC LIMIT ? OFFSET ?
            """,
            params + [PAGE_SIZE, _page_offset(page)],
        ).fetchall()
    return {
        "ok": True,
        "total": total,
        "page": max(1, page),
        "pageSize": PAGE_SIZE,
        "reports": [dict(r) for r in rows],
    }


class HandleIn(BaseModel):
    action: str    # delete | reject | ban
    note: str = ""


@router.post("/reports/{report_id}/handle")
def handle_report(report_id: str, body: HandleIn, admin: Admin, request: Request):
    if body.action not in ("delete", "reject", "ban"):
        return {"ok": False, "message": "不支持的处理方式"}
    now = _now()
    with write_db() as conn:
        report = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not report:
            raise HTTPException(status_code=404, detail="举报不存在")
        target_type, target_id = report["target_type"], report["target_id"]
        if body.action == "reject":
            conn.execute(
                "UPDATE reports SET status = 'rejected', handled_by = ?, handled_at = ? WHERE id = ?",
                (admin["id"], now, report_id),
            )
            message = "已驳回"
        else:
            if target_type == "post":
                conn.execute("DELETE FROM replies WHERE post_id = ?", (target_id,))
                conn.execute("DELETE FROM notifications WHERE post_id = ?", (target_id,))
                conn.execute("DELETE FROM posts WHERE id = ?", (target_id,))
            elif target_type == "reply":
                conn.execute("DELETE FROM replies WHERE id = ?", (target_id,))
            elif target_type == "user" and body.action == "ban":
                conn.execute("UPDATE users SET status = 'disabled' WHERE id = ?", (target_id,))
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (target_id,))
            conn.execute(
                "UPDATE reports SET status = 'resolved', handled_by = ?, handled_at = ? WHERE id = ?",
                (admin["id"], now, report_id),
            )
            message = "已处理"
        # 给举报人一条中性回执，不暴露操作人
        if report["reporter_id"]:
            conn.execute(
                "INSERT INTO notifications (id, recipient_id, actor_id, actor_name, type, post_id, excerpt, read, at)"
                " VALUES (?, ?, '', '系统', 'system', ?, ?, 0, ?)",
                (new_id("n"), report["reporter_id"], target_id, f"你提交的举报{message}", now),
            )
        audit(conn, admin, request, f"report.{body.action}", "report", report_id,
              {"target_type": target_type, "target_id": target_id, "note": body.note})
    return {"ok": True, "message": message}


# ───────────────────────────── 公告 ─────────────────────────────

class AnnouncementIn(BaseModel):
    title: str
    body: str
    level: str = "info"
    pinned: bool = False
    active: bool = True


@router.get("/announcements")
def list_announcements(admin: Admin):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM announcements ORDER BY pinned DESC, at DESC"
        ).fetchall()
    return {"ok": True, "announcements": [dict(r) for r in rows]}


@router.post("/announcements")
def create_announcement(body: AnnouncementIn, admin: Admin, request: Request):
    title = body.title.strip()
    content = body.body.strip()
    if not title or not content:
        return {"ok": False, "message": "标题和正文都要填"}
    if body.level not in ("info", "important", "urgent"):
        return {"ok": False, "message": "级别只能是 info / important / urgent"}
    aid = new_id("an")
    with write_db() as conn:
        conn.execute(
            "INSERT INTO announcements (id, title, body, level, pinned, active, author_id, at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (aid, title, content, body.level, int(body.pinned), int(body.active), admin["id"], _now()),
        )
        audit(conn, admin, request, "announcement.create", "announcement", aid, {"title": title})
    return {"ok": True, "message": "已发布", "id": aid}


@router.patch("/announcements/{aid}")
def update_announcement(aid: str, body: dict, admin: Admin, request: Request):
    fields = []
    params: list = []
    for key in ("title", "body", "level"):
        if key in body and isinstance(body[key], str):
            fields.append(f"{key} = ?")
            params.append(body[key].strip())
    for key in ("pinned", "active"):
        if key in body:
            fields.append(f"{key} = ?")
            params.append(int(bool(body[key])))
    if not fields:
        return {"ok": False, "message": "没有要修改的字段"}
    with write_db() as conn:
        params.append(aid)
        conn.execute(f"UPDATE announcements SET {', '.join(fields)} WHERE id = ?", params)
        audit(conn, admin, request, "announcement.update", "announcement", aid, body)
    return {"ok": True, "message": "已更新"}


@router.delete("/announcements/{aid}")
def delete_announcement(aid: str, admin: Admin, request: Request):
    with write_db() as conn:
        conn.execute("DELETE FROM announcements WHERE id = ?", (aid,))
        audit(conn, admin, request, "announcement.delete", "announcement", aid)
    return {"ok": True, "message": "已删除"}


# ───────────────────────────── 题目纠错 ─────────────────────────────

@router.get("/question-flags")
def list_flags(admin: Admin, status: str = "pending", page: int = 1):
    where = ["1 = 1"]
    params: list = []
    if status in ("pending", "resolved", "rejected"):
        where.append("f.status = ?")
        params.append(status)
    clause = " AND ".join(where)
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS n FROM question_flags f WHERE {clause}", params).fetchone()["n"]
        rows = conn.execute(
            f"SELECT f.*, u.nickname AS reporter_name FROM question_flags f"
            f" LEFT JOIN users u ON u.id = f.reporter_id WHERE {clause}"
            f" ORDER BY f.at DESC LIMIT ? OFFSET ?",
            params + [PAGE_SIZE, _page_offset(page)],
        ).fetchall()
        overrides = conn.execute("SELECT * FROM question_overrides ORDER BY at DESC").fetchall()
    return {
        "ok": True,
        "total": total,
        "flags": [dict(r) for r in rows],
        "overrides": [dict(r) for r in overrides],
    }


class FlagResolveIn(BaseModel):
    action: str   # resolved | rejected


@router.post("/question-flags/{flag_id}/resolve")
def resolve_flag(flag_id: str, body: FlagResolveIn, admin: Admin, request: Request):
    if body.action not in ("resolved", "rejected"):
        return {"ok": False, "message": "只能标记为 resolved 或 rejected"}
    with write_db() as conn:
        conn.execute("UPDATE question_flags SET status = ? WHERE id = ?", (body.action, flag_id))
        audit(conn, admin, request, f"flag.{body.action}", "question_flag", flag_id)
    return {"ok": True, "message": "已标记"}


class OverrideIn(BaseModel):
    questionId: str
    action: str                  # hide | fix
    patch: Optional[dict] = None
    note: str = ""


@router.post("/question-overrides")
def upsert_override(body: OverrideIn, admin: Admin, request: Request):
    if body.action not in ("hide", "fix"):
        return {"ok": False, "message": "action 只能是 hide 或 fix"}
    if not body.questionId.strip():
        return {"ok": False, "message": "缺少题目 ID"}
    patch = json.dumps(body.patch or {}, ensure_ascii=False)
    with write_db() as conn:
        conn.execute(
            "INSERT INTO question_overrides (question_id, action, patch, note, admin_id, at)"
            " VALUES (?, ?, ?, ?, ?, ?)"
            " ON CONFLICT(question_id) DO UPDATE SET action = excluded.action,"
            " patch = excluded.patch, note = excluded.note, admin_id = excluded.admin_id, at = excluded.at",
            (body.questionId.strip(), body.action, patch, body.note.strip(), admin["id"], _now()),
        )
        audit(conn, admin, request, f"question.{body.action}", "question", body.questionId, {"note": body.note})
    return {"ok": True, "message": "已保存覆盖规则"}


@router.delete("/question-overrides/{question_id}")
def delete_override(question_id: str, admin: Admin, request: Request):
    with write_db() as conn:
        conn.execute("DELETE FROM question_overrides WHERE question_id = ?", (question_id,))
        audit(conn, admin, request, "question.restore", "question", question_id)
    return {"ok": True, "message": "已恢复原题"}


# ───────────────────────────── 内容运营：音乐 / 自定义题目 ─────────────────────────────

class MusicTrackIn(BaseModel):
    id: Optional[str] = None
    title: str
    artist: str = ""
    note: str = ""
    tone: str = "bg-chart-1"
    src: Optional[str] = None
    enabled: bool = True


@router.get("/music/tracks")
def admin_list_tracks(admin: Admin):
    return {"tracks": content_mod.list_tracks(include_disabled=True)}


@router.post("/music/upload")
async def admin_upload_audio(request: Request, admin: Admin, file: UploadFile = File(...)):
    """上传音频到 data/audio，返回对外 src。"""
    raw = await file.read()
    if not raw:
        return {"ok": False, "message": "文件为空"}
    if len(raw) > 40 * 1024 * 1024:
        return {"ok": False, "message": "音频不能超过 40MB"}
    try:
        src = content_mod.save_audio(file.filename or "track.mp3", raw)
    except ValueError as exc:
        return {"ok": False, "message": str(exc)}
    with write_db() as conn:
        audit(conn, admin, request, "music.upload", "music", src)
    return {"ok": True, "src": src}


@router.post("/music/tracks")
def admin_save_track(body: MusicTrackIn, admin: Admin, request: Request):
    title = (body.title or "").strip()
    if not title:
        return {"ok": False, "message": "曲名不能为空"}
    now = _now()
    with write_db() as conn:
        tid = (body.id or "").strip()
        if tid and conn.execute("SELECT 1 FROM music_tracks WHERE id=?", (tid,)).fetchone():
            # 更新已有
            if body.src is None:
                conn.execute(
                    "UPDATE music_tracks SET title=?, artist=?, note=?, tone=?, enabled=?, updated_at=? WHERE id=?",
                    (title, (body.artist or "").strip(), (body.note or "").strip(),
                     (body.tone or "bg-chart-1").strip(), 1 if body.enabled else 0, now, tid),
                )
            else:
                conn.execute(
                    "UPDATE music_tracks SET title=?, artist=?, note=?, tone=?, src=?, enabled=?, updated_at=? WHERE id=?",
                    (title, (body.artist or "").strip(), (body.note or "").strip(),
                     (body.tone or "bg-chart-1").strip(), body.src.strip(), 1 if body.enabled else 0, now, tid),
                )
            audit(conn, admin, request, "music.update", "music", tid)
            return {"ok": True, "message": "已更新曲目", "id": tid}
        # 新建
        tid = tid or f"m-{now}-{secrets.token_hex(3)}"
        if not body.src:
            return {"ok": False, "message": "缺少音频文件，请先上传"}
        conn.execute(
            """INSERT INTO music_tracks
               (id, title, artist, note, tone, src, sort_order, enabled, origin, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (tid, title, (body.artist or "").strip(), (body.note or "").strip(),
             (body.tone or "bg-chart-1").strip(), body.src.strip(), 9999,
             1 if body.enabled else 0, "custom", now, now),
        )
        audit(conn, admin, request, "music.create", "music", tid)
    return {"ok": True, "message": "已新增曲目", "id": tid}


@router.post("/music/tracks/reorder")
def admin_reorder_tracks(body: dict, admin: Admin, request: Request):
    ids = body.get("ids")
    if not isinstance(ids, list) or not all(isinstance(x, str) for x in ids):
        return {"ok": False, "message": "排序参数不合法"}
    content_mod.reorder_tracks(ids)
    with write_db() as conn:
        audit(conn, admin, request, "music.reorder", "music", "")
    return {"ok": True, "message": "顺序已保存"}


@router.delete("/music/tracks/{track_id}")
def admin_delete_track(track_id: str, admin: Admin, request: Request):
    with write_db() as conn:
        row = conn.execute("SELECT src, origin FROM music_tracks WHERE id=?", (track_id,)).fetchone()
        if not row:
            return {"ok": False, "message": "曲目不存在"}
        conn.execute("DELETE FROM music_tracks WHERE id=?", (track_id,))
        audit(conn, admin, request, "music.delete", "music", track_id)
    # 仅删除管理员自行上传的音频，内置音频保留
    if row["origin"] == "custom" and row["src"]:
        content_mod.delete_audio(row["src"])
    return {"ok": True, "message": "已删除曲目"}


class CustomQuestionIn(BaseModel):
    id: Optional[str] = None
    stage: str
    subject: str
    grade: str = ""
    topic: str = ""
    stem: str
    options: list[str]
    answer: int
    explanation: str = ""
    image: str = ""
    level: str = "基础"


@router.get("/custom-questions")
def admin_list_questions(admin: Admin, stage: Optional[str] = None):
    return {"questions": content_mod.list_custom_questions(stage=stage, include_disabled=True)}


@router.post("/custom-questions")
def admin_save_question(body: CustomQuestionIn, admin: Admin, request: Request):
    payload = body.model_dump()
    with write_db() as conn:
        audit(conn, admin, request, "question.custom.save", "question", body.id or "new")
    if body.id:
        ok, msg, row = content_mod.update_question(body.id, payload)
    else:
        ok, msg, row = content_mod.create_question(payload)
    return {"ok": ok, "message": msg, "question": row}


@router.post("/custom-questions/{qid}/enabled")
def admin_toggle_question(qid: str, body: dict, admin: Admin, request: Request):
    enabled = bool(body.get("enabled"))
    ok = content_mod.set_question_enabled(qid, enabled)
    if not ok:
        return {"ok": False, "message": "题目不存在"}
    with write_db() as conn:
        audit(conn, admin, request, "question.custom.toggle", "question", qid)
    return {"ok": True, "message": "已更新状态"}


@router.delete("/custom-questions/{qid}")
def admin_delete_question(qid: str, admin: Admin, request: Request):
    ok = content_mod.delete_question(qid)
    if not ok:
        return {"ok": False, "message": "题目不存在"}
    with write_db() as conn:
        audit(conn, admin, request, "question.custom.delete", "question", qid)
    return {"ok": True, "message": "已删除题目"}


@router.post("/question-assets/upload")
async def admin_upload_question_asset(admin: Admin, request: Request, file: UploadFile = File(...)):
    """上传题干配图，返回可写入 image 字段的 src。"""
    raw = await file.read()
    if not raw:
        return {"ok": False, "message": "文件为空"}
    ok, result = content_mod.save_question_asset(file.filename or "img.png", raw)
    if not ok:
        return {"ok": False, "message": result}
    with write_db() as conn:
        audit(conn, admin, request, "question.asset.upload", "question", result)
    return {"ok": True, "src": result, "message": "图片已上传"}


@router.post("/questions/import")
async def admin_import_questions(
    admin: Admin,
    request: Request,
    file: UploadFile = File(...),
    stage: str = Form(""),
    subject: str = Form(""),
):
    """上传 CSV/TSV/TXT/JSON 批量补充题目；文件里没写的学段/科目用表单默认值补齐。"""
    raw = await file.read()
    if not raw:
        return {"ok": False, "message": "文件为空", "created": 0, "errors": []}
    defaults = {"stage": stage.strip(), "subject": subject.strip()}
    questions, parse_errors = content_mod.parse_questions_file(file.filename or "questions.csv", raw, defaults)
    if not questions and parse_errors:
        return {"ok": False, "message": parse_errors[0], "created": 0, "errors": parse_errors}
    created, save_errors = content_mod.import_questions(questions)
    errors = parse_errors + save_errors
    with write_db() as conn:
        audit(conn, admin, request, "question.custom.import", "question",
              "%s:%d" % (file.filename or "", created))
    return {
        "ok": created > 0,
        "message": "导入完成：成功 %d 道，失败 %d 道" % (created, len(errors)),
        "created": created,
        "errors": errors[:50],
    }


# ───────────────────────────── 数据看板 ─────────────────────────────

@router.get("/stats")
def stats(admin: Admin, days: int = 7):
    days = max(1, min(30, int(days or 7)))
    now = _now()
    start = now - days * 86400_000
    with get_db() as conn:
        daily_rows = conn.execute(
            "SELECT day, SUM(answered) AS answered, SUM(correct) AS correct"
            " FROM daily WHERE day >= ? GROUP BY day ORDER BY day",
            (time.strftime("%Y-%m-%d", time.localtime(start / 1000)),),
        ).fetchall()
        stage_rows = conn.execute(
            "SELECT substr(question_id, 1, 3) AS stage, COUNT(*) AS n FROM attempts GROUP BY stage ORDER BY n DESC"
        ).fetchall()
        detail = conn.execute(
            """
            SELECT
              (SELECT COUNT(*) FROM users WHERE status <> 'deleted') AS users,
              (SELECT COUNT(*) FROM users WHERE last_login_at >= ?) AS active7,
              (SELECT COUNT(*) FROM users WHERE last_login_at >= ?) AS active30,
              (SELECT COUNT(*) FROM posts WHERE hidden = 0) AS posts,
              (SELECT COUNT(*) FROM replies) AS replies,
              (SELECT COUNT(*) FROM reports WHERE status = 'pending') AS pending_reports
            """,
            (now - 7 * 86400_000, now - 30 * 86400_000),
        ).fetchone()
        top_wrong = conn.execute(
            "SELECT question_id, COUNT(*) AS n FROM wrong GROUP BY question_id ORDER BY n DESC LIMIT 20"
        ).fetchall()
    return {
        "ok": True,
        "users": dict(detail),
        "daily": [dict(r) for r in daily_rows],
        "stages": [dict(r) for r in stage_rows],
        "topWrong": [dict(r) for r in top_wrong],
    }


# ───────────────────────────── 运维 ─────────────────────────────

def _backup_files() -> list[dict]:
    if not os.path.isdir(BACKUP_DIR):
        return []
    out = []
    for name in os.listdir(BACKUP_DIR):
        if not name.endswith(".db"):
            continue
        path = os.path.join(BACKUP_DIR, name)
        try:
            stat = os.stat(path)
        except OSError:
            continue
        out.append({"name": name, "size": stat.st_size, "at": int(stat.st_mtime * 1000)})
    out.sort(key=lambda x: x["at"], reverse=True)
    return out


@router.get("/backups")
def list_backups(admin: Admin):
    return {"ok": True, "backups": _backup_files(), "maxBackups": 5}


@router.post("/backups")
def create_backup(admin: Admin, request: Request):
    path = backup_db()
    with write_db() as conn:
        audit(conn, admin, request, "backup.create", "backup", os.path.basename(path or ""))
    return {"ok": True, "message": "备份完成", "name": os.path.basename(path or "")}


def _safe_backup_path(name: str) -> str:
    base = os.path.basename(name or "")
    if not base.endswith(".db") or base.startswith(".."):
        raise HTTPException(status_code=400, detail="非法文件名")
    path = os.path.join(BACKUP_DIR, base)
    if not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="备份不存在")
    return path


@router.get("/backups/{name}/download")
def download_backup(name: str, admin: Sudo, request: Request):
    path = _safe_backup_path(name)
    with write_db() as conn:
        audit(conn, admin, request, "backup.download", "backup", os.path.basename(path))
    return FileResponse(path, media_type="application/octet-stream", filename=os.path.basename(path))


@router.post("/backups/{name}/restore")
def restore_backup(name: str, admin: Sudo, request: Request):
    """只恢复到新文件，绝不覆盖线上库；人工确认后替换。"""
    src = _safe_backup_path(name)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    dest = os.path.join(os.path.dirname(DB_PATH), f"quizhub-restored-{stamp}.db")
    try:
        source = sqlite3.connect(src)
        target = sqlite3.connect(dest)
        try:
            source.backup(target)
        finally:
            target.close()
            source.close()
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"恢复失败: {exc}") from exc
    with write_db() as conn:
        audit(conn, admin, request, "backup.restore", "backup", name, {"dest": os.path.basename(dest)})
    return {
        "ok": True,
        "message": "已恢复到新文件，请确认后手动替换线上库并重启",
        "file": os.path.basename(dest),
    }


@router.get("/limits")
def list_limits(admin: Admin):
    now = _now()
    with get_db() as conn:
        rows = conn.execute(
            "SELECT key, failures, locked_until, updated_at FROM login_attempts ORDER BY updated_at DESC LIMIT 100"
        ).fetchall()
    return {
        "ok": True,
        "limits": [
            {**dict(r), "locked": int(r["locked_until"] or 0) > now}
            for r in rows
        ],
    }


@router.delete("/limits/{key}")
def clear_limit(key: str, admin: Admin, request: Request):
    with write_db() as conn:
        conn.execute("DELETE FROM login_attempts WHERE key = ?", (key,))
        audit(conn, admin, request, "limit.clear", "limit", key)
    return {"ok": True, "message": "已解除限制"}


@router.get("/system")
def system_info(admin: Admin):
    size = os.path.getsize(DB_PATH) if os.path.exists(DB_PATH) else 0
    with get_db() as conn:
        sessions = conn.execute("SELECT COUNT(*) AS n FROM sessions WHERE expires_at > ?", (_now(),)).fetchone()["n"]
        version = conn.execute("SELECT sqlite_version() AS v").fetchone()["v"]
    return {
        "ok": True,
        "system": {
            "dbPath": DB_PATH,
            "dbSize": size,
            "sqlite": version,
            "sessions": sessions,
            "backups": len(_backup_files()),
            "python": os.sys.version.split()[0],
            "uptimeSince": int(time.time() * 1000),
        },
    }


# ───────────────────────────── 审计日志 ─────────────────────────────

@router.get("/audit")
def list_audit(
    admin: Admin,
    action: str = "",
    adminId: str = "",
    page: int = 1,
):
    where = ["1 = 1"]
    params: list = []
    if action.strip():
        where.append("action LIKE ?")
        params.append(f"%{action.strip()}%")
    if adminId.strip():
        where.append("admin_id = ?")
        params.append(adminId.strip())
    clause = " AND ".join(where)
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS n FROM admin_audit WHERE {clause}", params).fetchone()["n"]
        rows = conn.execute(
            f"SELECT * FROM admin_audit WHERE {clause} ORDER BY at DESC LIMIT ? OFFSET ?",
            params + [PAGE_SIZE * 2, _page_offset(page) * 2],
        ).fetchall()
    return {
        "ok": True,
        "total": total,
        "page": max(1, page),
        "pageSize": PAGE_SIZE * 2,
        "logs": [dict(r) for r in rows],
    }
