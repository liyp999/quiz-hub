"""可持续更新的内容层：音乐曲目 + 管理员自定义题目。

设计原则：
- 内置曲目/题目模板保持不变，管理员的增改存数据库，运行时叠加，互不破坏。
- 音频文件落盘到 data/audio/，通过 /api/audio/{name} 对外提供，随数据库一起备份。
- 首次启动时把前端内置的曲目清单迁移入库（origin='builtin'），管理员后续可增删改。
"""
from __future__ import annotations

import csv
import io
import json
import os
import re
import shutil
import time
from typing import Any, Optional

try:
    from .db import DATA_DIR, get_db, write_db
except ImportError:
    from db import DATA_DIR, get_db, write_db

AUDIO_DIR = os.path.join(DATA_DIR, "audio")
# 内置音频的候选来源。DATA_DIR 本地是 <项目根>/server/data，服务器是 <站点>/backend/server/data。
# _APP_ROOT: 本地=项目根，服务器=<站点>/backend；_DEPLOY_ROOT: 服务器=<站点>。
_APP_ROOT = os.path.dirname(os.path.dirname(DATA_DIR))
_DEPLOY_ROOT = os.path.dirname(_APP_ROOT)
PUBLIC_AUDIO_DIRS = (
    os.path.join(_APP_ROOT, "public", "audio"),                      # 本地开发
    os.path.join(_APP_ROOT, "dist", "output", "audio"),              # 本地构建产物
    os.path.join(_DEPLOY_ROOT, "frontend", "output", "audio"),       # 服务器部署
    os.path.join(_DEPLOY_ROOT, "frontend", "output_resource", "audio"),
)

# 内置曲目模板（与前端 src/data/playlist.ts + tracks.ts 保持一致）。
# 迁移时若音频文件已在 public/audio 则复制到 data/audio。
BUILTIN_TRACKS: list[dict[str, Any]] = [
    # 自习室电台（氛围曲）
    {"id": "t1", "title": "夜航灯", "artist": "自习室电台", "note": "低速电钢琴 + 磁带底噪，适合连刷一套题。", "tone": "bg-chart-1", "src": "audio/night-lofi.mp3"},
    {"id": "t2", "title": "傍晚的钢琴", "artist": "自习室电台", "note": "三拍子钢琴，翻错题的时候放。", "tone": "bg-chart-2", "src": "audio/evening-piano.mp3"},
    {"id": "t3", "title": "雨落自习室", "artist": "自习室电台", "note": "窗外细雨与远处低频，长时间专注用。", "tone": "bg-chart-5", "src": "audio/rain-study.mp3"},
    {"id": "t4", "title": "低频暖流", "artist": "自习室电台", "note": "和弦铺底的环境音，几乎没有旋律干扰。", "tone": "bg-chart-3", "src": "audio/warm-pad.mp3"},
    {"id": "t5", "title": "灯下钢琴", "artist": "自习室电台", "note": "一盏台灯下的暖钢琴，节奏很慢，适合从头做完一套。", "tone": "bg-chart-2", "src": "audio/lamp-piano.mp3"},
    {"id": "t6", "title": "图书馆午后", "artist": "自习室电台", "note": "翻书声与桌椅轻响，像坐在靠窗的自习位。", "tone": "bg-chart-4", "src": "audio/library-afternoon.mp3"},
    {"id": "t7", "title": "深夜爵士", "artist": "自习室电台", "note": "低音钢琴与懒散律动，凌晨补题的背景。", "tone": "bg-chart-1", "src": "audio/late-jazz.mp3"},
    {"id": "t8", "title": "咖啡馆低语", "artist": "自习室电台", "note": "听不清的低语和杯盏声，写论文时的白噪音。", "tone": "bg-chart-3", "src": "audio/cafe-murmur.mp3"},
    {"id": "t9", "title": "森林清晨", "artist": "自习室电台", "note": "鸟鸣、溪流与风，适合清早背单词。", "tone": "bg-chart-5", "src": "audio/forest-dawn.mp3"},
    {"id": "t10", "title": "白噪音风扇", "artist": "自习室电台", "note": "均匀的风扇声，宿舍再吵也能划出一块安静。", "tone": "bg-chart-4", "src": "audio/fan-white.mp3"},
    {"id": "t11", "title": "城市夜雨", "artist": "自习室电台", "note": "窗外雨声与远处车流，晚上刷题听最稳。", "tone": "bg-chart-2", "src": "audio/metro-rain.mp3"},
    # 华语轻音乐（原创合成）
    {"id": "a1", "title": "晨光", "artist": "晨光钢琴", "note": "慢板钢琴，天刚亮的那几分钟，适合从第一道题开始。", "tone": "bg-chart-1", "src": "audio/tune-morning-light.mp3"},
    {"id": "a2", "title": "稻浪", "artist": "晨光钢琴", "note": "轻快分解和弦，节奏稳，适合连着刷一套卷子。", "tone": "bg-chart-3", "src": "audio/tune-rice-fragrance.mp3"},
    {"id": "a3", "title": "夏风", "artist": "晨光钢琴", "note": "明亮的钢琴，当背景音不抢注意力。", "tone": "bg-chart-2", "src": "audio/tune-summer-breeze.mp3"},
    {"id": "a4", "title": "夜曲", "artist": "晨光钢琴", "note": "小调钢琴，情绪安静，夜里刷题刚好。", "tone": "bg-chart-5", "src": "audio/tune-night-piano.mp3"},
    {"id": "a5", "title": "深弦", "artist": "晨光钢琴", "note": "弦乐铺得长，适合需要沉下去的长题。", "tone": "bg-chart-4", "src": "audio/tune-deep-string.mp3"},
    {"id": "a6", "title": "甜空气", "artist": "晨光钢琴", "note": "清脆的钟琴，错题间隙换口气。", "tone": "bg-chart-1", "src": "audio/tune-sweet-air.mp3"},
    {"id": "a7", "title": "慢语", "artist": "晨光钢琴", "note": "五声音阶的慢板，复盘错题的时候放。", "tone": "bg-chart-2", "src": "audio/tune-slow-talk.mp3"},
    {"id": "a8", "title": "拉丁步", "artist": "晨光钢琴", "note": "拨弦节奏，状态沉的时候提一提神。", "tone": "bg-chart-3", "src": "audio/tune-latin-step.mp3"},
    {"id": "b1", "title": "唯一", "artist": "氛围节拍", "note": "干净的慢板，旋律不吵，长时间听也不腻。", "tone": "bg-chart-1", "src": "audio/tune-only-one.mp3"},
    {"id": "b2", "title": "城光", "artist": "氛围节拍", "note": "城市感的轻快钟琴，适合开局热手。", "tone": "bg-chart-2", "src": "audio/tune-city-love.mp3"},
    {"id": "b3", "title": "未说", "artist": "氛围节拍", "note": "慢板小调，边听边整理错题笔记合适。", "tone": "bg-chart-5", "src": "audio/tune-untold.mp3"},
    {"id": "b4", "title": "我们的歌", "artist": "氛围节拍", "note": "怀旧感的弦乐，长时间专注也不腻。", "tone": "bg-chart-3", "src": "audio/tune-our-song.mp3"},
    {"id": "b5", "title": "疾风", "artist": "氛围节拍", "note": "拨弦节奏强，卡住的时候提神用。", "tone": "bg-chart-4", "src": "audio/tune-hero-beat.mp3"},
    {"id": "b6", "title": "落叶", "artist": "氛围节拍", "note": "情绪浓的小调，深夜自习放这首很应景。", "tone": "bg-chart-1", "src": "audio/tune-fallen-leaves.mp3"},
    {"id": "b7", "title": "桥", "artist": "氛围节拍", "note": "五声弦乐，开阔，想冲一套难题时用。", "tone": "bg-chart-2", "src": "audio/tune-bridge.mp3"},
    {"id": "b8", "title": "向阳", "artist": "氛围节拍", "note": "老派钟琴的轻快感，节奏一起来状态就顺。", "tone": "bg-chart-3", "src": "audio/tune-sunshine.mp3"},
]

ALLOWED_AUDIO_EXT = {".mp3", ".m4a", ".wav", ".ogg", ".webm"}
AUDIO_MIME = {
    ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav",
    ".ogg": "audio/ogg", ".webm": "audio/webm",
}
QUESTION_ASSET_DIR = os.path.join(DATA_DIR, "question-assets")
ALLOWED_IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
IMAGE_MIME = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".gif": "image/gif", ".bmp": "image/bmp",
}
# 扩展名 -> 期望的内容类型（用于魔数校验，防止改后缀上传任意文件）
AUDIO_KIND = {
    ".mp3": "mp3", ".m4a": "m4a", ".wav": "wav", ".ogg": "ogg", ".webm": "webm",
}
IMAGE_KIND = {
    ".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg",
    ".webp": "webp", ".gif": "gif", ".bmp": "bmp",
}
VALID_STAGES = {"preschool", "primary", "junior", "senior", "college", "career"}
VALID_LEVELS = {"基础", "进阶", "挑战"}


def _now() -> int:
    return int(time.time() * 1000)


def sniff_media(data: bytes) -> str:
    """按文件头识别真实类型，返回类型标签；识别不了返回空串。

    上传只按扩展名判断是不够的：改个后缀就能把任意内容写进站点目录。
    这里做最小成本的内容嗅探，配合 AUDIO_KIND / IMAGE_KIND 校验一致性。
    """
    if len(data) >= 3 and (
        data[:3] == b"ID3" or (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0)
    ):
        return "mp3"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"\x1a\x45\xdf\xa3":  # EBML（WebM/Matroska）
        return "webm"
    if len(data) >= 12 and data[4:8] == b"ftyp":
        return "m4a"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpeg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if data[:2] == b"BM":
        return "bmp"
    return ""


def ensure_audio_dir() -> None:
    os.makedirs(AUDIO_DIR, exist_ok=True)


def audio_path(name: str) -> Optional[str]:
    """把对外 src（audio/xxx.mp3）解析为落盘绝对路径，越界返回 None。"""
    if not name.startswith("audio/"):
        return None
    base = name[len("audio/"):]
    if not base or "/" in base or "\\" in base or ".." in base:
        return None
    return os.path.join(AUDIO_DIR, base)


def migrate_builtin_tracks() -> None:
    """首次启动把内置曲目迁移入库，并复制音频到 data/audio。幂等。"""
    ensure_audio_dir()
    with write_db() as conn:
        existing = {row[0] for row in conn.execute("SELECT id FROM music_tracks")}
        for order, t in enumerate(BUILTIN_TRACKS):
            # 音频文件：优先从 public/audio 复制到 data/audio
            src_path = audio_path(t["src"])
            if src_path and not os.path.exists(src_path):
                fname = t["src"].split("/", 1)[1]
                for src_dir in PUBLIC_AUDIO_DIRS:
                    public_src = os.path.join(src_dir, fname)
                    if os.path.exists(public_src):
                        try:
                            shutil.copyfile(public_src, src_path)
                        except OSError:
                            pass
                        break
            if t["id"] in existing:
                continue
            conn.execute(
                """INSERT INTO music_tracks
                   (id, title, artist, note, tone, src, sort_order, enabled, origin, created_at, updated_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
                (t["id"], t["title"], t["artist"], t["note"], t["tone"], t["src"],
                 order, 1, "builtin", _now(), _now()),
            )


def list_tracks(include_disabled: bool = False) -> list[dict[str, Any]]:
    sql = "SELECT * FROM music_tracks"
    if not include_disabled:
        sql += " WHERE enabled=1"
    sql += " ORDER BY sort_order ASC, created_at ASC"
    with get_db() as conn:
        rows = conn.execute(sql).fetchall()
    return [_track_out(r) for r in rows]


def _track_out(row: Any) -> dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"],
        "artist": row["artist"],
        "note": row["note"],
        "tone": row["tone"],
        "src": row["src"],
        "sortOrder": row["sort_order"],
        "enabled": bool(row["enabled"]),
        "origin": row["origin"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def reorder_tracks(ids: list[str]) -> None:
    with write_db() as conn:
        for order, tid in enumerate(ids):
            conn.execute("UPDATE music_tracks SET sort_order=?, updated_at=? WHERE id=?",
                         (order, _now(), tid))


def save_audio(filename: str, data: bytes) -> str:
    """保存上传音频，返回对外 src（audio/xxx）。文件名做安全化。"""
    ensure_audio_dir()
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_AUDIO_EXT:
        raise ValueError("仅支持 mp3/m4a/wav/ogg/webm 音频")
    if sniff_media(data) != AUDIO_KIND[ext]:
        raise ValueError("音频内容与文件后缀不符，或不是有效的音频文件")
    safe = re.sub(r"[^A-Za-z0-9_-]", "", os.path.splitext(filename)[0])[:40] or "track"
    name = f"{safe}-{int(time.time()*1000) % 10000000}{ext}"
    path = os.path.join(AUDIO_DIR, name)
    with open(path, "wb") as f:
        f.write(data)
    return "audio/" + name


def delete_audio(src: str) -> None:
    path = audio_path(src)
    if path and os.path.exists(path):
        try:
            os.remove(path)
        except OSError:
            pass


def question_asset_path(name: str) -> Optional[str]:
    """把对外 src（question-assets/xxx.png）解析为落盘绝对路径，越界返回 None。"""
    if not name.startswith("question-assets/"):
        return None
    base = name[len("question-assets/"):]
    if not base or "/" in base or "\\" in base or ".." in base:
        return None
    return os.path.join(QUESTION_ASSET_DIR, base)


def save_question_asset(filename: str, data: bytes) -> tuple[bool, str]:
    """保存题目配图，返回 (ok, 对外 src 或错误信息)。文件名做安全化。"""
    os.makedirs(QUESTION_ASSET_DIR, exist_ok=True)
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_IMAGE_EXT:
        return False, "仅支持 png/jpg/jpeg/webp/gif/bmp 图片"
    if len(data) > 8 * 1024 * 1024:
        return False, "图片不能超过 8MB"
    if sniff_media(data) != IMAGE_KIND[ext]:
        return False, "图片内容与文件后缀不符，或不是有效的图片"
    safe = re.sub(r"[^A-Za-z0-9_-]", "", os.path.splitext(filename)[0])[:32] or "img"
    name = f"{safe}-{int(time.time()*1000) % 10000000}{ext}"
    with open(os.path.join(QUESTION_ASSET_DIR, name), "wb") as f:
        f.write(data)
    return True, "question-assets/" + name


def list_custom_questions(stage: Optional[str] = None, include_disabled: bool = False) -> list[dict[str, Any]]:
    sql = "SELECT * FROM custom_questions WHERE 1=1"
    args: list[Any] = []
    if stage:
        sql += " AND stage=?"
        args.append(stage)
    if not include_disabled:
        sql += " AND enabled=1"
    sql += " ORDER BY created_at ASC"
    with get_db() as conn:
        rows = conn.execute(sql, args).fetchall()
    return [_question_out(r) for r in rows]


def _question_out(row: Any) -> dict[str, Any]:
    try:
        options = json.loads(row["options"])
    except (ValueError, TypeError):
        options = []
    return {
        "id": row["id"],
        "stage": row["stage"],
        "subject": row["subject"],
        "grade": row["grade"],
        "topic": row["topic"],
        "stem": row["stem"],
        "options": options,
        "answer": row["answer"],
        "explanation": row["explanation"],
        "image": row["image"] if "image" in row.keys() else "",
        "level": row["level"],
        "enabled": bool(row["enabled"]),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _clean_image(value: Any) -> str:
    """配图只允许指向本站已上传的 question-assets 文件，避免外链/越界路径。"""
    s = str(value or "").strip()
    if not s.startswith("question-assets/"):
        return ""
    base = s[len("question-assets/"):]
    if not base or "/" in base or "\\" in base or ".." in base:
        return ""
    return "question-assets/" + base


def validate_question(q: dict[str, Any]) -> tuple[bool, str]:
    stage = str(q.get("stage", "")).strip()
    if stage not in VALID_STAGES:
        return False, "学段不合法"
    if not str(q.get("subject", "")).strip():
        return False, "科目不能为空"
    if not str(q.get("stem", "")).strip():
        return False, "题干不能为空"
    options = q.get("options")
    if not isinstance(options, list) or len(options) < 2:
        return False, "至少需要两个选项"
    if not all(isinstance(x, str) and x.strip() for x in options):
        return False, "选项内容不能为空"
    try:
        answer = int(q.get("answer", -1))
    except (ValueError, TypeError):
        return False, "答案不合法"
    if answer < 0 or answer >= len(options):
        return False, "答案序号超出选项范围"
    level = str(q.get("level", "基础")).strip()
    if level not in VALID_LEVELS:
        return False, "难度不合法"
    return True, ""


def _question_id(stage: str) -> str:
    return f"cus-{stage[:3]}-{int(time.time()*1000)}-{os.urandom(2).hex()}"


def create_question(q: dict[str, Any]) -> tuple[bool, str, Optional[dict[str, Any]]]:
    ok, msg = validate_question(q)
    if not ok:
        return False, msg, None
    stage = str(q["stage"]).strip()
    qid = str(q.get("id", "")).strip() or _question_id(stage)
    now = _now()
    with write_db() as conn:
        if conn.execute("SELECT 1 FROM custom_questions WHERE id=?", (qid,)).fetchone():
            return False, "题目 ID 已存在", None
        conn.execute(
            """INSERT INTO custom_questions
               (id, stage, subject, grade, topic, stem, options, answer, explanation, image, level, enabled, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (qid, stage, str(q["subject"]).strip(), str(q.get("grade", "")).strip(),
             str(q.get("topic", "")).strip(), str(q["stem"]).strip(),
             json.dumps(q["options"], ensure_ascii=False), int(q["answer"]),
             str(q.get("explanation", "")).strip(), _clean_image(q.get("image", "")),
             str(q.get("level", "基础")).strip(), 1, now, now),
        )
        row = conn.execute("SELECT * FROM custom_questions WHERE id=?", (qid,)).fetchone()
    return True, "已新增题目", _question_out(row)


def update_question(qid: str, q: dict[str, Any]) -> tuple[bool, str, Optional[dict[str, Any]]]:
    ok, msg = validate_question(q)
    if not ok:
        return False, msg, None
    with write_db() as conn:
        if not conn.execute("SELECT 1 FROM custom_questions WHERE id=?", (qid,)).fetchone():
            return False, "题目不存在", None
        conn.execute(
            """UPDATE custom_questions SET stage=?, subject=?, grade=?, topic=?, stem=?, options=?,
               answer=?, explanation=?, image=?, level=?, updated_at=? WHERE id=?""",
            (str(q["stage"]).strip(), str(q["subject"]).strip(), str(q.get("grade", "")).strip(),
             str(q.get("topic", "")).strip(), str(q["stem"]).strip(),
             json.dumps(q["options"], ensure_ascii=False), int(q["answer"]),
             str(q.get("explanation", "")).strip(), _clean_image(q.get("image", "")),
             str(q.get("level", "基础")).strip(), _now(), qid),
        )
        row = conn.execute("SELECT * FROM custom_questions WHERE id=?", (qid,)).fetchone()
    return True, "已更新题目", _question_out(row)


def set_question_enabled(qid: str, enabled: bool) -> bool:
    with write_db() as conn:
        cur = conn.execute("UPDATE custom_questions SET enabled=?, updated_at=? WHERE id=?",
                           (1 if enabled else 0, _now(), qid))
        return cur.rowcount > 0


def delete_question(qid: str) -> bool:
    with write_db() as conn:
        cur = conn.execute("DELETE FROM custom_questions WHERE id=?", (qid,))
        return cur.rowcount > 0


def custom_questions_by_stage() -> dict[str, list[dict[str, Any]]]:
    """供前端题库叠加：按学段分组的启用题目。"""
    result: dict[str, list[dict[str, Any]]] = {}
    for q in list_custom_questions(include_disabled=False):
        result.setdefault(q["stage"], []).append(q)
    return result


# ─────────────────────── 文件批量导入 ───────────────────────

MAX_IMPORT_BYTES = 2 * 1024 * 1024
MAX_IMPORT_ITEMS = 500

_CSV_FIELDS = {
    "stage": ("stage", "学段"),
    "subject": ("subject", "科目"),
    "grade": ("grade", "年级"),
    "topic": ("topic", "知识点"),
    "level": ("level", "难度"),
    "stem": ("stem", "题干"),
    "options": ("options", "选项"),
    "answer": ("answer", "答案", "正确答案"),
    "explanation": ("explanation", "解析", "答案解析"),
    "image": ("image", "配图", "图片"),
}
_STAGE_ALIASES = {
    "学前": "preschool", "小学": "primary", "初中": "junior",
    "高中": "senior", "大学": "college", "职业": "career",
}


def _pick(row: dict, field: str) -> str:
    for key in _CSV_FIELDS[field]:
        for actual in row:
            if str(actual).strip().lower() == key.lower():
                val = row[actual]
                if val is not None and str(val).strip():
                    return str(val).strip()
    return ""


def _parse_options(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    s = str(value or "").strip()
    if s.startswith("["):
        try:
            parsed = json.loads(s)
            if isinstance(parsed, list):
                return [str(x).strip() for x in parsed if str(x).strip()]
        except ValueError:
            pass
    return [x.strip() for x in re.split(r"[|｜;；\n]+", s) if x.strip()]


def _parse_answer(value: Any, count: int) -> int:
    """统一转成 0-based 序号；支持 1-based 数字、A/B/C/D、中文数字。"""
    s = str(value if value is not None else "").strip()
    if not s:
        return -1
    upper = s.upper()
    if upper[:1] in ("A", "B", "C", "D", "E", "F") and len(upper) == 1:
        return ord(upper) - ord("A")
    cn = {"一": 0, "二": 1, "三": 2, "四": 3}
    if s in cn:
        return cn[s]
    try:
        n = int(float(s))
    except ValueError:
        return -1
    # 数字按「选项序号从 1 开始」处理，与后台表单一致
    return n - 1 if n >= 1 else -1


def _normalize_question(raw: dict, defaults: dict) -> tuple[Optional[dict], str]:
    stage = _pick(raw, "stage") or str(defaults.get("stage", "")).strip() or "primary"
    stage = _STAGE_ALIASES.get(stage, stage)
    q = {
        "stage": stage,
        "subject": _pick(raw, "subject") or str(defaults.get("subject", "")).strip(),
        "grade": _pick(raw, "grade"),
        "topic": _pick(raw, "topic"),
        "level": _pick(raw, "level") or "基础",
        "stem": _pick(raw, "stem"),
        "options": _parse_options(raw.get("options") if "options" in raw else _pick(raw, "options")),
        "explanation": _pick(raw, "explanation"),
        "image": _clean_image(_pick(raw, "image")),
    }
    q["answer"] = _parse_answer(
        raw.get("answer") if "answer" in raw else _pick(raw, "answer"), len(q["options"])
    )
    ok, msg = validate_question(q)
    if not ok:
        return None, msg
    return q, ""


def parse_questions_file(filename: str, data: bytes, defaults: Optional[dict] = None) -> tuple[list[dict], list[str]]:
    """把 CSV/TSV/TXT/JSON 文件解析成题目列表，返回 (题目, 逐行错误)。"""
    defaults = defaults or {}
    if len(data) > MAX_IMPORT_BYTES:
        return [], ["文件超过 2MB，请拆分后导入"]
    ext = os.path.splitext(filename)[1].lower()
    text = data.decode("utf-8-sig", errors="replace")
    items: list[tuple[int, dict]] = []
    errors: list[str] = []

    if ext == ".json":
        try:
            payload = json.loads(text)
        except ValueError as exc:
            return [], ["JSON 解析失败：%s" % exc]
        if isinstance(payload, dict):
            payload = payload.get("questions", [])
        if not isinstance(payload, list):
            return [], ["JSON 需要是题目数组，或含 questions 数组的对象"]
        items = [(i, x if isinstance(x, dict) else {}) for i, x in enumerate(payload, 1)]
    else:
        delimiter = "\t" if ext == ".tsv" else ","
        reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
        if not reader.fieldnames:
            return [], ["文件为空或缺少表头"]
        keys = {str(k).strip().lower() for k in reader.fieldnames if k}
        known = {alias.lower() for aliases in _CSV_FIELDS.values() for alias in aliases}
        if not keys.intersection(known):
            return [], ["表头不认识，请下载模板按格式填写"]
        for lineno, row in enumerate(reader, 2):
            items.append((lineno, row))

    if not items:
        return [], ["文件里没有题目"]
    if len(items) > MAX_IMPORT_ITEMS:
        return [], ["单次最多导入 %d 道题，请拆分文件" % MAX_IMPORT_ITEMS]

    questions: list[dict] = []
    for lineno, raw in items:
        q, err = _normalize_question(raw, defaults)
        if err:
            errors.append("第 %d 条：%s" % (lineno, err))
        else:
            questions.append(q)
    return questions, errors


def import_questions(items: list[dict]) -> tuple[int, list[str]]:
    """批量入库，逐条校验；返回 (成功数, 失败明细)。"""
    created = 0
    errors: list[str] = []
    for idx, q in enumerate(items, 1):
        ok, msg, _ = create_question(q)
        if ok:
            created += 1
        else:
            errors.append("第 %d 题：%s" % (idx, msg))
    return created, errors
