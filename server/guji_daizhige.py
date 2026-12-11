"""第三书源：殆知阁古代文献（daizhigev20 公开仓库）。

定位：冗余的第三层 + 书目补全。主源（汉典古籍）抓不到时，先按 guji_links
试古登堡计划，再试这里；同一部书三边都有时，一部主源书目会挂两条关联。

为什么选它：
- 古代文献的公版 txt 合集，按「藏 / 类别 / 书名.txt」三级目录组织，
  15694 部，一次 Git Trees API 就能拿到全量清单，适合书目层同步；
- 单本正文走 jsDelivr 的 GitHub 文件 CDN，无需鉴权、无反爬、无云盾；
  （实测：维基文库超时、ctext 有 Cloudflare Turnstile、archive.org 超时，均已排除）
- 纯文本 UTF-8，一行一段，章节用「卷X / 第X回」起头。

书目 id 需要能塞进 URL 路径，而原始路径含中文与斜杠，所以 key 用
base64url 可逆编码 UTF-8 路径——不额外建映射表，重启后依然能反解出路径。

正文整理：统一换行 → 剥掉开头书名行 → 识别卷/回/章标题 → 标题之间正文
不足 30 字的视为目录行直接跳过（殆知阁开头常有一整份目录）→ 繁转简 →
无回目时按约 6000 字分卷兜底。
"""

from __future__ import annotations

import base64
import json
import re
import urllib.parse

NAME = 'daizhige'
LABEL = '殆知阁'
BASE = 'https://cdn.jsdelivr.net/gh/garychowcmu/daizhigev20@master'
NOTE = '古代文献公版 txt 合集'
TREE_API = 'https://api.github.com/repos/garychowcmu/daizhigev20/git/trees/master?recursive=1'
MAX_CHAPTERS = 1200

# 藏 → 站内四部
CANG_SECTION = {
    '儒藏': '经部', '易藏': '经部',
    '史藏': '史部',
    '子藏': '子部', '医藏': '子部', '艺藏': '子部',
    '佛藏': '子部', '道藏': '子部',
    '集藏': '集部', '诗藏': '集部',
}

# 类别名 → 站内五个体裁（前端 CATEGORY_TABS 只认这些）
CATEGORY_HINTS = (
    ('诗词选本', ('诗', '词', '赋', '楚辞', '曲', '对联', '剧曲', '诗话', '词话')),
    ('蒙学与声韵', ('蒙学', '启蒙', '小学', '声韵', '音韵', '韵书')),
    ('古典小说', ('小说', '演义', '话本', '宝卷', '笑话', '谜语')),
    ('山川与工艺', ('医', '药', '本草', '农', '工艺', '琴', '画', '书谱',
                    '地理', '方志', '茶', '食谱', '天文', '算', '术数', '堪舆')),
)

# 编排类合集与不适合自习书架的内容，不收
SKIP_HINTS = ('禁书', '肉蒲团', '绣榻野史', '痴婆子', '浪史', '金瓶梅词话',
              '灯草和尚', '株林野史', '浓情快史')

_HEADING_RE = re.compile(
    r'^(?:'
    r'卷[〇零一二三四五六七八九十百千两0-9]{1,8}'
    r'|第[〇零一二三四五六七八九十百千两0-9]{1,8}[回卷章節节篇部]'
    r'|[〇零一二三四五六七八九十百千两]{1,8}[、．.]'
    r')',
)
_JUNK_RE = re.compile(r'^(?:[-=_*·\s]{4,}|<[^>]+>|#{1,6}\s)')
_SHORT_TITLE = 1


def _to_simplified(text: str) -> str:
    try:
        from .guji import _to_simplified as conv
    except ImportError:
        from guji import _to_simplified as conv
    return conv(text)


def _fetch(url: str, timeout: int = 60, headers: dict | None = None) -> str:
    try:
        from .guji import _fetch as fetch
    except ImportError:
        from guji import _fetch as fetch
    return fetch(url, timeout=timeout, headers=headers)


# ---------------------------------------------------------------- 书目


def _encode(path: str) -> str:
    return base64.urlsafe_b64encode(path.encode('utf-8')).decode('ascii').rstrip('=')


def _decode(key: str) -> str:
    return base64.urlsafe_b64decode(key + '=' * (-len(key) % 4)).decode('utf-8')


def _file_url(path: str) -> str:
    return f"{BASE}/{urllib.parse.quote(path, safe='/')}"


def _category(cang: str, kind: str) -> str:
    for name, words in CATEGORY_HINTS:
        if any(w in kind or w in cang for w in words):
            return name
    if cang in ('诗藏',):
        return '诗词选本'
    if cang in ('集藏',):
        return '诗词选本'
    if cang in ('史藏', '儒藏', '易藏'):
        return '文言与史传'
    return '文言与史传'


def catalog() -> list[dict]:
    """Git Trees API 一次拿全量 txt 清单，映射成站内书目结构。"""
    # GitHub REST 对 Accept 有要求，默认 text/html 会回 415
    raw = _fetch(
        TREE_API,
        timeout=90,
        headers={'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'},
    )
    data = json.loads(raw)
    tree = data.get('tree') or []
    if data.get('truncated'):
        raise ValueError('文件树被截断，本次不同步')
    items: list[dict] = []
    seen: set[str] = set()
    for node in tree:
        if node.get('type') != 'blob':
            continue
        path = node.get('path') or ''
        if not path.endswith('.txt') or '/' not in path:
            continue
        parts = path.split('/')
        cang = parts[0]
        if cang not in CANG_SECTION:
            continue
        raw_title = parts[-1][:-4].strip()
        title = _to_simplified(raw_title)
        if len(title) < 2 or len(title) > 40:
            continue
        if any(w in title for w in SKIP_HINTS):
            continue
        # 同一部书在不同藏下可能重复，只留第一个
        norm = re.sub(r'[^\u4e00-\u9fff0-9]', '', title)
        if not norm or norm in seen:
            continue
        seen.add(norm)
        kind = parts[1] if len(parts) > 2 else cang
        items.append(
            {
                'key': _encode(path),
                'title': title,
                'author': '',
                'dynasty': '',
                'summary': '',
                'section': CANG_SECTION[cang],
                'tag': _to_simplified(kind),
                'category': _category(cang, kind),
                'marks': '',
                'url': _file_url(path),
            }
        )
    return items


# ---------------------------------------------------------------- 正文


def _is_heading(line: str) -> bool:
    if len(line) > 60 or not _HEADING_RE.match(line):
        return False
    # 目录行往往是「卷十五 」这类残行或纯标题，正文行不会这么短
    return True


def _paragraphs(text: str) -> list[tuple[str, str]]:
    """返回 [(kind, text)]，kind 为 'h'（卷/回目）或 'p'（正文段）。"""
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    out: list[tuple[str, str]] = []
    for raw in text.split('\n'):
        line = re.sub(r'[ \t\u3000]+', ' ', raw).strip()
        if not line or _JUNK_RE.match(line):
            continue
        if _is_heading(line):
            out.append(('h', line))
        else:
            out.append(('p', line))
    return out


def _chunk(paras: list[tuple[str, str]]) -> list[dict]:
    """按卷/回切章；标题之间正文不足 30 字的是目录行，直接跳过。"""
    chapters: list[dict] = []
    cur_title = ''
    cur: list[str] = []
    for kind, text in paras:
        if kind == 'h':
            if sum(len(p) for p in cur) >= 30:
                chapters.append({'title': cur_title or f'第 {len(chapters) + 1} 卷', 'paras': cur})
            cur_title, cur = text, []
            continue
        cur.append(text)
    if sum(len(p) for p in cur) >= 30:
        chapters.append({'title': cur_title or f'第 {len(chapters) + 1} 卷', 'paras': cur})

    if len(chapters) >= 2:
        return chapters[:MAX_CHAPTERS]

    # 没有回目：整本按 ~6000 字分卷，翻页体验不至于是一堵墙
    flat = [p for _, p in paras]
    if not flat:
        return []
    chunks, buf, size = [], [], 0
    for p in flat:
        buf.append(p)
        size += len(p)
        if size >= 6000:
            chunks.append(buf)
            buf, size = [], 0
    if buf:
        chunks.append(buf)
    return [{'title': f'第 {i + 1} 卷', 'paras': ps} for i, ps in enumerate(chunks)][:MAX_CHAPTERS]


def fetch_book(key: str) -> dict:
    """取整本书：一次请求拿全文，回来后按卷/回切开，正文一起返回。"""
    path = _decode(key)
    url = _file_url(path)
    text = _fetch(url, timeout=90)
    if not text.strip():
        raise ValueError('这本书没有取到正文')
    chapters = _chunk(_paragraphs(text))
    if not chapters:
        raise ValueError('这本书没有可读的正文')
    title = _to_simplified(path.split('/')[-1][:-4])
    return {
        'title': title,
        'author': '',
        'url': url,
        'chapters': [
            {
                'title': _to_simplified(ch['title'].strip()),
                'url': url,
                'text': '\n\n'.join(_to_simplified(p) for p in ch['paras'] if len(p) >= 2),
            }
            for ch in chapters
        ],
    }
