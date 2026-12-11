"""SQLite 数据层：单文件数据库，零配置。

数据库文件放在 server/data/quizhub.db，首次运行时自动建表并写入种子数据。
所有写操作用参数化查询，避免 SQL 注入。
"""

from __future__ import annotations

import os
import sqlite3
import threading
import time
from contextlib import contextmanager
from typing import Iterator

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "quizhub.db")
BACKUP_DIR = os.path.join(DATA_DIR, "backups")
MAX_BACKUPS = 5                 # 最多保留几份快照
BACKUP_INTERVAL_S = 6 * 60 * 60  # 每 6 小时自动备份一次

_write_lock = threading.Lock()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    provider      TEXT NOT NULL,
    phone         TEXT NOT NULL UNIQUE,
    nickname      TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user',      -- user | super_admin
    status        TEXT NOT NULL DEFAULT 'active',    -- active | disabled | deleted
    banned_until  INTEGER NOT NULL DEFAULT 0,
    last_login_at INTEGER NOT NULL DEFAULT 0,
    -- 口令强度不达标的存量账号：登录时判定并置 1，改密成功后清零。
    -- 置 1 期间除改密外的接口一律 403，防止弱口令账号继续使用。
    pwd_weak      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    sudo_until INTEGER NOT NULL DEFAULT 0   -- 二次验证有效期（管理员高危操作）
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS captchas (
    id         TEXT PRIMARY KEY,
    code       TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS attempts (
    user_id     TEXT NOT NULL,
    question_id TEXT NOT NULL,
    selected    INTEGER NOT NULL,
    correct     INTEGER NOT NULL,
    at          INTEGER NOT NULL,
    PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS daily (
    user_id  TEXT NOT NULL,
    day      TEXT NOT NULL,
    answered INTEGER NOT NULL DEFAULT 0,
    correct  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS wrong (
    user_id     TEXT NOT NULL,
    question_id TEXT NOT NULL,
    selected    INTEGER NOT NULL,
    at          INTEGER NOT NULL,
    PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS settings (
    user_id TEXT PRIMARY KEY,
    volume  REAL NOT NULL DEFAULT 0.8,
    repeat  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS posts (
    id        TEXT PRIMARY KEY,
    author    TEXT NOT NULL,
    title     TEXT NOT NULL,
    body      TEXT NOT NULL,
    at        INTEGER NOT NULL,
    likes     INTEGER NOT NULL DEFAULT 0,
    liked_by  TEXT NOT NULL DEFAULT '',
    owner_id  TEXT NOT NULL DEFAULT '',
    pinned    INTEGER NOT NULL DEFAULT 0,
    locked    INTEGER NOT NULL DEFAULT 0,
    hidden    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS replies (
    id            TEXT PRIMARY KEY,
    post_id       TEXT NOT NULL,
    author        TEXT NOT NULL,
    body          TEXT NOT NULL,
    at            INTEGER NOT NULL,
    recipient_id  TEXT NOT NULL DEFAULT '',
    owner_id      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_replies_post ON replies(post_id);

-- 站内提醒：回复/点赞时给帖子作者生成一条，前端轮询未读数。
CREATE TABLE IF NOT EXISTS notifications (
    id           TEXT PRIMARY KEY,
    recipient_id TEXT NOT NULL,
    actor_id     TEXT NOT NULL DEFAULT '',
    actor_name   TEXT NOT NULL,
    type         TEXT NOT NULL,
    post_id      TEXT NOT NULL DEFAULT '',
    excerpt      TEXT NOT NULL DEFAULT '',
    read         INTEGER NOT NULL DEFAULT 0,
    at           INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient
    ON notifications(recipient_id, read, at DESC);

-- 登录/验证码失败限流：按 key 记录连续失败次数与锁定截止时间
CREATE TABLE IF NOT EXISTS login_attempts (
    key          TEXT PRIMARY KEY,
    failures     INTEGER NOT NULL DEFAULT 0,
    locked_until INTEGER NOT NULL DEFAULT 0,
    updated_at   INTEGER NOT NULL
);

-- 第三方 OAuth 身份映射：(provider, openid) -> 本地用户。
-- provider 形如 wechat-qr / wechat-mp / qq；同平台扫码与公众号用 unionid 归并。
CREATE TABLE IF NOT EXISTS oauth_identities (
    provider    TEXT NOT NULL,
    openid      TEXT NOT NULL,
    unionid     TEXT NOT NULL DEFAULT '',
    user_id     TEXT NOT NULL,
    nickname    TEXT NOT NULL DEFAULT '',
    avatar      TEXT NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (provider, openid)
);
CREATE INDEX IF NOT EXISTS idx_oauth_unionid ON oauth_identities(unionid);

-- OAuth 授权 state（防 CSRF）与回调后换取 userId 的短期票据。
-- kind: state | ticket
CREATE TABLE IF NOT EXISTS oauth_states (
    token       TEXT PRIMARY KEY,
    kind        TEXT NOT NULL,      -- state | ticket
    provider    TEXT NOT NULL DEFAULT '',
    user_id     TEXT NOT NULL DEFAULT '',
    expires_at  INTEGER NOT NULL
);

-- ───────────── 以下为后台管理相关表 ─────────────

-- 全站公告：首页顶部展示，超管维护
CREATE TABLE IF NOT EXISTS announcements (
    id        TEXT PRIMARY KEY,
    title     TEXT NOT NULL,
    body      TEXT NOT NULL,
    level     TEXT NOT NULL DEFAULT 'info',   -- info | important | urgent
    pinned    INTEGER NOT NULL DEFAULT 0,
    active    INTEGER NOT NULL DEFAULT 1,
    author_id TEXT NOT NULL,
    at        INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_announcements_active ON announcements(active, pinned DESC, at DESC);

-- 举报：普通用户举报帖子/回复/用户，超管处理
CREATE TABLE IF NOT EXISTS reports (
    id          TEXT PRIMARY KEY,
    target_type TEXT NOT NULL,                    -- post | reply | user
    target_id   TEXT NOT NULL,
    reporter_id TEXT NOT NULL,
    reason      TEXT NOT NULL DEFAULT '',
    status      TEXT NOT NULL DEFAULT 'pending',  -- pending | resolved | rejected
    handled_by  TEXT NOT NULL DEFAULT '',
    handled_at  INTEGER NOT NULL DEFAULT 0,
    at          INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, at DESC);

-- 题目纠错：用户或超管标记某题有问题
CREATE TABLE IF NOT EXISTS question_flags (
    id          TEXT PRIMARY KEY,
    question_id TEXT NOT NULL,
    reporter_id TEXT NOT NULL DEFAULT '',
    kind        TEXT NOT NULL DEFAULT 'content',  -- content | answer | typo
    note        TEXT NOT NULL DEFAULT '',
    status      TEXT NOT NULL DEFAULT 'pending',  -- pending | resolved | rejected
    at          INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_question_flags_status ON question_flags(status, at DESC);

-- 题目覆盖：题库是构建期静态文件，运行时只能在此覆盖（下架/改题干答案）
CREATE TABLE IF NOT EXISTS question_overrides (
    question_id TEXT PRIMARY KEY,
    action      TEXT NOT NULL,                -- hide | fix
    patch       TEXT NOT NULL DEFAULT '',     -- JSON: {"stem":..., "options":[...], "answer":0}
    note        TEXT NOT NULL DEFAULT '',
    admin_id    TEXT NOT NULL,
    at          INTEGER NOT NULL
);

-- 管理审计：只增不改不删
CREATE TABLE IF NOT EXISTS admin_audit (
    id          TEXT PRIMARY KEY,
    admin_id    TEXT NOT NULL,
    admin_name  TEXT NOT NULL,
    action      TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id   TEXT NOT NULL DEFAULT '',
    detail      TEXT NOT NULL DEFAULT '',
    ip          TEXT NOT NULL DEFAULT '',
    user_agent  TEXT NOT NULL DEFAULT '',
    at          INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_admin ON admin_audit(admin_id, at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action ON admin_audit(action, at DESC);

-- 古籍书架：书目来自公开书源（汉典古籍），只收公版正文。
CREATE TABLE IF NOT EXISTS guji_books (
    id            TEXT PRIMARY KEY,              -- zdic-jibu-961
    source        TEXT NOT NULL,
    section       TEXT NOT NULL,                 -- 经部 / 史部 / 子部 / 集部
    tag           TEXT NOT NULL DEFAULT '',      -- 书源的类：十三经 / 小说 / 蒙学…
    category      TEXT NOT NULL DEFAULT '',      -- 归到站内体裁：诗词选本 / 古典小说…
    title         TEXT NOT NULL,
    author        TEXT NOT NULL DEFAULT '',
    dynasty       TEXT NOT NULL DEFAULT '',
    summary       TEXT NOT NULL DEFAULT '',
    marks         TEXT NOT NULL DEFAULT '',      -- 注释 / 译文 / 白话
    chapter_count INTEGER NOT NULL DEFAULT 0,
    chapters_at   INTEGER NOT NULL DEFAULT 0,    -- 章节清单抓取时间
    url           TEXT NOT NULL DEFAULT '',
    first_seen    INTEGER NOT NULL,
    updated_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_guji_section ON guji_books(section, tag);
CREATE INDEX IF NOT EXISTS idx_guji_category ON guji_books(category);
CREATE INDEX IF NOT EXISTS idx_guji_title ON guji_books(title);

CREATE TABLE IF NOT EXISTS guji_chapters (
    book_id    TEXT NOT NULL,
    idx        INTEGER NOT NULL,
    title      TEXT NOT NULL,
    url        TEXT NOT NULL DEFAULT '',
    text       TEXT NOT NULL DEFAULT '',         -- 抓到就缓存整章
    fetched_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (book_id, idx)
);

CREATE TABLE IF NOT EXISTS guji_sources (
    name       TEXT PRIMARY KEY,
    last_sync  INTEGER NOT NULL DEFAULT 0,
    book_count INTEGER NOT NULL DEFAULT 0,
    note       TEXT NOT NULL DEFAULT ''
);

-- 同一部书在备用书源里的对应条目：主源抓不到正文时按这里回落
CREATE TABLE IF NOT EXISTS guji_links (
    book_id    TEXT NOT NULL,
    alt_source TEXT NOT NULL,
    alt_key    TEXT NOT NULL,
    url        TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (book_id, alt_source)
);

-- 古籍模块的小状态（如上次预热时间）
CREATE TABLE IF NOT EXISTS guji_meta (
    k TEXT PRIMARY KEY,
    v TEXT NOT NULL DEFAULT ''
);

-- 音乐曲目（管理员可持续补充/更新；音频文件落盘到 data/audio/）
CREATE TABLE IF NOT EXISTS music_tracks (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    artist      TEXT NOT NULL DEFAULT '',
    note        TEXT NOT NULL DEFAULT '',
    tone        TEXT NOT NULL DEFAULT 'bg-chart-1',
    src         TEXT NOT NULL,            -- 站内音频相对路径 audio/xxx.mp3
    sort_order  INTEGER NOT NULL DEFAULT 0,
    enabled     INTEGER NOT NULL DEFAULT 1,
    origin      TEXT NOT NULL DEFAULT 'builtin',  -- builtin=内置 / custom=管理员新增
    created_at  INTEGER NOT NULL DEFAULT 0,
    updated_at  INTEGER NOT NULL DEFAULT 0
);

-- 管理员自定义题目：叠加在静态题库之上，可增删改，按学段取用
CREATE TABLE IF NOT EXISTS custom_questions (
    id          TEXT PRIMARY KEY,
    stage       TEXT NOT NULL,
    subject     TEXT NOT NULL,
    grade       TEXT NOT NULL DEFAULT '',
    topic       TEXT NOT NULL DEFAULT '',
    stem        TEXT NOT NULL,
    options     TEXT NOT NULL,            -- JSON 数组
    answer      INTEGER NOT NULL DEFAULT 0,
    explanation TEXT NOT NULL DEFAULT '',
    image       TEXT NOT NULL DEFAULT '',      -- 题干配图，question-assets/xxx
    level       TEXT NOT NULL DEFAULT '基础',
    enabled     INTEGER NOT NULL DEFAULT 1,
    created_at  INTEGER NOT NULL DEFAULT 0,
    updated_at  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_custom_q_stage ON custom_questions(stage, enabled);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@contextmanager
def write_db() -> Iterator[sqlite3.Connection]:
    """写操作串行化，避免 SQLite 并发锁冲突。"""
    conn = connect()
    with _write_lock:
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def backup_db() -> str | None:
    """用 SQLite 在线备份 API 生成一致性快照，并轮转保留最近若干份。

    比直接 copy 文件更安全：WAL 模式下 copy 可能拿到不一致的半成品。
    """
    if not os.path.exists(DB_PATH):
        return None
    os.makedirs(BACKUP_DIR, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    dest = os.path.join(BACKUP_DIR, f"quizhub-{stamp}.db")
    # 同一秒内重复启动会撞名，加个序号兜底
    if os.path.exists(dest):
        dest = os.path.join(BACKUP_DIR, f"quizhub-{stamp}-{int(time.time() * 1000) % 1000}.db")
    src = sqlite3.connect(DB_PATH)
    dst = sqlite3.connect(dest)
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()

    snapshots = sorted(
        (
            os.path.join(BACKUP_DIR, name)
            for name in os.listdir(BACKUP_DIR)
            if name.startswith("quizhub-") and name.endswith(".db")
        ),
        key=os.path.getmtime,
        reverse=True,
    )
    for stale in snapshots[MAX_BACKUPS:]:
        try:
            os.remove(stale)
        except OSError:
            pass
    return dest


_backup_thread_started = False


def start_backup_scheduler() -> None:
    """启动后台定时备份（daemon 线程，进程退出即结束）。重复调用无副作用。"""
    global _backup_thread_started
    if _backup_thread_started:
        return
    _backup_thread_started = True

    def loop() -> None:
        stop = threading.Event()
        while not stop.wait(BACKUP_INTERVAL_S):
            try:
                backup_db()
            except Exception:
                # 备份失败不影响服务，下次再试
                pass

    threading.Thread(target=loop, name="quizhub-backup", daemon=True).start()


def init_db() -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    with get_db() as conn:
        conn.executescript(SCHEMA)
        _ensure_columns(conn)
        count = conn.execute("SELECT COUNT(*) AS n FROM posts").fetchone()["n"]
        if count == 0:
            _seed_posts(conn)
        _bootstrap_super_admin(conn)
    # 每次启动做一份快照，避免单文件损坏后无历史可恢复
    try:
        backup_db()
    except Exception:
        pass


# 旧库升级用的列迁移：全部幂等，新库执行时直接跳过。
_COLUMN_MIGRATIONS = (
    ("replies", "recipient_id", "TEXT NOT NULL DEFAULT ''"),
    ("replies", "owner_id", "TEXT NOT NULL DEFAULT ''"),
    ("users", "role", "TEXT NOT NULL DEFAULT 'user'"),
    ("users", "status", "TEXT NOT NULL DEFAULT 'active'"),
    ("users", "banned_until", "INTEGER NOT NULL DEFAULT 0"),
    ("users", "last_login_at", "INTEGER NOT NULL DEFAULT 0"),
    ("users", "pwd_weak", "INTEGER NOT NULL DEFAULT 0"),
    ("sessions", "sudo_until", "INTEGER NOT NULL DEFAULT 0"),
    ("posts", "pinned", "INTEGER NOT NULL DEFAULT 0"),
    ("posts", "locked", "INTEGER NOT NULL DEFAULT 0"),
    ("posts", "hidden", "INTEGER NOT NULL DEFAULT 0"),
    ("custom_questions", "image", "TEXT NOT NULL DEFAULT ''"),
)


def _ensure_columns(conn: sqlite3.Connection) -> None:
    for table, column, ddl in _COLUMN_MIGRATIONS:
        existing = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})")}
        if column not in existing:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}")


def promote_super_admin(phone: str) -> bool:
    """把指定手机号提为超级管理员。返回是否命中账号。"""
    phone = phone.strip()
    if not phone:
        return False
    with write_db() as conn:
        cur = conn.execute(
            "UPDATE users SET role = 'super_admin', status = 'active' WHERE phone = ?",
            (phone,),
        )
        return cur.rowcount > 0


def _bootstrap_super_admin(conn: sqlite3.Connection) -> None:
    """启动时按环境变量提升超管：QUIZHUB_SUPER_ADMIN_PHONE=13800138000。

    只升不降，账号不存在时只提示不改库——避免把拼错的号码悄悄建成管理员。
    """
    phone = (os.environ.get("QUIZHUB_SUPER_ADMIN_PHONE") or "").strip()
    if not phone:
        return
    cur = conn.execute(
        "UPDATE users SET role = 'super_admin' WHERE phone = ? AND role <> 'super_admin'",
        (phone,),
    )
    if cur.rowcount:
        print(f"[quizhub] 已将 {phone} 提升为超级管理员")
    elif not conn.execute("SELECT 1 FROM users WHERE phone = ?", (phone,)).fetchone():
        print(f"[quizhub] QUIZHUB_SUPER_ADMIN_PHONE={phone} 尚未注册，未做任何修改")


def _seed_posts(conn: sqlite3.Connection) -> None:
    """首次启动时种入交流区示例帖，与前端原种子一致。"""
    now = int(__import__("time").time() * 1000)
    seeds = [
        (
            "seed-1", "夜读 0512", "资料分析有没有提速的笨办法？",
            "一套资料分析我总要 25 分钟，正确率还行但严重拖时间。试过先看题干再看材料，感觉反而更乱。有没有人练到 15 分钟以内的，是怎么分配时间的？",
            now - 1000 * 60 * 60 * 20, 12,
            [("seed-1-r1", "夜读 7788", "先扫一遍材料把「时间、单位、主体」标出来，再看题，能省一半回看。", now - 1000 * 60 * 60 * 19)],
        ),
        (
            "seed-2", "夜读 3301", "六级听力跟不上，求一个能坚持的练法",
            "精听一篇要花一小时，坚持了三天就断了。有没有那种每天 20 分钟、但确实能提分的做法？",
            now - 1000 * 60 * 60 * 9, 8, [],
        ),
        (
            "seed-3", "夜读 2046", "错题本按「错误类型」分，比按科目分好用",
            "我把错题重新打标：概念不清 / 算错 / 看错题 / 蒙对。两周后发现「看错题」占了一半，先改这个习惯，正确率立刻上来了。",
            now - 1000 * 60 * 60 * 3, 21,
            [
                ("seed-3-r1", "夜读 0512", "这个分类思路好，比单纯刷题数量有用多了。", now - 1000 * 60 * 60 * 2),
                ("seed-3-r2", "夜读 7788", "我加了一类「知识点没学过」，一眼能看出该回去补哪一章。", now - 1000 * 60),
            ],
        ),
        (
            "seed-4", "夜读 9902", "晚上 22 点以后脑子就锈了，要不要改成早起？",
            "熬夜刷题效率越来越低，但早上起不来。想听听真实体验，早起真的比熬夜划算吗？",
            now - 1000 * 60 * 45, 5, [],
        ),
    ]
    for pid, author, title, body, at, likes, replies in seeds:
        conn.execute(
            "INSERT INTO posts (id, author, title, body, at, likes) VALUES (?, ?, ?, ?, ?, ?)",
            (pid, author, title, body, at, likes),
        )
        for rid, rauthor, rbody, rat in replies:
            conn.execute(
                "INSERT INTO replies (id, post_id, author, body, at) VALUES (?, ?, ?, ?, ?)",
                (rid, pid, rauthor, rbody, rat),
            )
