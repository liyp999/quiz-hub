"""SQLite 数据层：单文件数据库，零配置。

数据库文件放在 server/data/quizhub.db，首次运行时自动建表并写入种子数据。
所有写操作用参数化查询，避免 SQL 注入。
"""

from __future__ import annotations

import os
import sqlite3
import threading
from contextlib import contextmanager
from typing import Iterator

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "quizhub.db")

_write_lock = threading.Lock()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    provider      TEXT NOT NULL,
    phone         TEXT NOT NULL UNIQUE,
    nickname      TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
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
    owner_id  TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS replies (
    id        TEXT PRIMARY KEY,
    post_id   TEXT NOT NULL,
    author    TEXT NOT NULL,
    body      TEXT NOT NULL,
    at        INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_replies_post ON replies(post_id);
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


def init_db() -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    with get_db() as conn:
        conn.executescript(SCHEMA)
        count = conn.execute("SELECT COUNT(*) AS n FROM posts").fetchone()["n"]
        if count == 0:
            _seed_posts(conn)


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
