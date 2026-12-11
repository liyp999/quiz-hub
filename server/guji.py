"""古籍书架：把公开免费的公版古籍整理进站内书库。

主书源：汉典古籍（gj.zdic.net）。该站按「经 / 史 / 子 / 集」四部收录公版古籍，
提供书目、目录与全文，robots.txt 未禁止正文页抓取。
备用书源（见各 guji_*.py）：古登堡计划中文公版书、殆知阁古代文献 txt 合集，
整本纯文本，用于补缺与多层兜底。
本站只取公版古籍正文，不转载任何受版权保护的现代出版物，并在阅读页注明来源与原始链接。

同步策略（三层，越往上越省请求）：
1. 书目层：四部列表页共 48 页，一次同步约 1360 部书，写入 guji_books；
2. 目录层：点开某本书时才抓它的书页，取回章节清单并落库；
3. 正文层：翻到某一章时才抓该章正文，抓到即落库，之后直接读库。

各书源的书目会按书名去重：同名只入库一次，另在 guji_links 给每个备用源各记
一条关联；主源哪天抓不到正文，就按 ALT_SOURCES 的顺序逐层回落，读者那边不会卡住。

繁简：书源是繁体，统一用 zhconv 转简体后入库，与站内其他文案一致。
礼貌抓取：全局限速（默认 0.7 秒/请求）、串行、带 UA、失败重试 2 次。
"""

from __future__ import annotations

import html as html_mod
import re
import threading
import time
import urllib.error
import urllib.request

try:
    from .db import get_db, write_db
except ImportError:  # 允许在 server/ 目录内直接运行
    from db import get_db, write_db

try:
    import zhconv
except ImportError:  # 没装就退回原文，至少不崩
    zhconv = None

SOURCE_NAME = 'zdic'
SOURCE_LABEL = '汉典古籍'
BASE = 'https://gj.zdic.net'

# 备用书源：按需导入，导入后自行注册（见 _alt_module）
# 顺序即回落优先级：古登堡文本较干净先试，殆知阁作最后一层兜底
ALT_SOURCES = ('gutenberg', 'daizhige')
SOURCE_BASE = {SOURCE_NAME: BASE}
_ALT_MODULES = {'gutenberg': 'guji_gutenberg', 'daizhige': 'guji_daizhige'}

SECTIONS = [
    ('jingbu', '经部'),
    ('shibu', '史部'),
    ('zibu', '子部'),
    ('jibu', '集部'),
]
SECTION_NAME = dict(SECTIONS)
SECTION_PATH = {v: k for k, v in SECTIONS}
SECTION_ORDER = {name: i for i, (_, name) in enumerate(SECTIONS)}

# 书源的「类」（tags）归到站内已有的六个体裁，方便和精选书架统一筛选
TAG_CATEGORY = {
    '蒙學': '蒙学与声韵',
    '詩經': '诗词选本',
    '楚辭': '诗词选本',
    '詞': '诗词选本',
    '詩文評': '诗词选本',
    '總集': '诗词选本',
    '別集': '诗词选本',
    '曲': '诗词选本',
    '小說': '古典小说',
    '十三經': '文言与史传',
    '十三經注疏': '文言与史传',
    '經學史及小學類': '文言与史传',
    '正史': '文言与史传',
    '編年': '文言与史传',
    '紀事本末': '文言与史传',
    '別雜史等': '文言与史传',
    '史評': '文言与史传',
    '詔令奏議': '文言与史传',
    '傳記': '文言与史传',
    '史鈔': '文言与史传',
    '載記': '文言与史传',
    '時令': '文言与史传',
    '地理': '文言与史传',
    '職官': '文言与史传',
    '政書': '文言与史传',
    '目錄': '文言与史传',
    '金石': '文言与史传',
    '儒家': '文言与史传',
    '道家': '文言与史传',
    '法家': '文言与史传',
    '兵家': '文言与史传',
    '雜家': '文言与史传',
    '釋家': '文言与史传',
    '農家': '山川与工艺',
    '醫家': '山川与工艺',
    '術數': '山川与工艺',
    '科技': '山川与工艺',
    '藝術': '山川与工艺',
    '書畫': '山川与工艺',
    '譜錄': '山川与工艺',
    '類書': '山川与工艺',
}

UA = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
    '(KHTML, like Gecko) Chrome/131.0 Safari/537.36 quiz-hub-reader/1.0'
)
MIN_GAP = 0.7          # 全局限速：两次请求之间至少间隔多久
MAX_CHAPTERS = 1200    # 单本书最多收录多少章，防止异常书目把库撑爆

_gate = threading.Lock()
_last_req = 0.0
_sync_lock = threading.Lock()

# 供前端轮询同步进度
SYNC_STATE = {'running': False, 'started_at': 0, 'done': 0, 'total': 0, 'error': '', 'added': 0}
PREWARM_STATE = {'running': False, 'done': 0, 'total': 0, 'current': '', 'error': '', 'chapters': 0}


# ---------------------------------------------------------------- 抓取与解析


def _to_simplified(text: str) -> str:
    if not text:
        return ''
    if zhconv is None:
        return text
    try:
        return zhconv.convert(text, 'zh-cn')
    except Exception:
        return text


def _wait_turn() -> None:
    global _last_req
    with _gate:
        gap = time.time() - _last_req
        if gap < MIN_GAP:
            time.sleep(MIN_GAP - gap)
        _last_req = time.time()


def _fetch(url: str, timeout: int = 25, headers: dict | None = None) -> str:
    """取一页 HTML，限速 + 重试 2 次。headers 用于覆盖默认的 Accept 等请求头。"""
    last_err: Exception | None = None
    for attempt in range(3):
        _wait_turn()
        try:
            req_headers = {
                'User-Agent': UA,
                'Accept': 'text/html,application/xhtml+xml',
                'Accept-Language': 'zh-CN,zh;q=0.9',
            }
            if headers:
                req_headers.update(headers)
            req = urllib.request.Request(url, headers=req_headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read()
            for enc in ('utf-8', 'gb18030'):
                try:
                    return raw.decode(enc)
                except UnicodeDecodeError:
                    continue
            return raw.decode('utf-8', 'ignore')
        except Exception as exc:  # 网络抖动、超时、5xx 都走重试
            last_err = exc
            if attempt < 2:
                time.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f'抓取失败 {url}: {last_err}')


_TAG_RE = re.compile(r'<(/?)(div|article|section)\b[^>]*?(/?)>', re.I)


def _balanced_block(src: str, start: int) -> str:
    """从 start 处的 <div 开始，按标签配平取出整块，避免把后续推荐位带进来。"""
    depth = 0
    for m in _TAG_RE.finditer(src, start):
        closing, _name, selfclose = m.group(1), m.group(2).lower(), m.group(3)
        if selfclose:
            continue
        depth += -1 if closing else 1
        if depth == 0:
            return src[start:m.end()]
    return src[start:]


_JUNK_LINE = re.compile(r"^(?:'\);|\}\)|//|\$\(|var |function |newstext|\+\s*')")


def _block_text(block: str) -> list[str]:
    """把正文块拆成段落数组：<p> 与 <br><br> 都当分段。"""
    block = re.sub(r'<script[\s\S]*?</script>', '', block, flags=re.I)
    block = re.sub(r'<style[\s\S]*?</style>', '', block, flags=re.I)
    block = re.sub(r'<br\s*/?>', '\n', block, flags=re.I)
    block = re.sub(r'</p>', '\n', block, flags=re.I)
    block = re.sub(r'<[^>]+>', '', block)
    block = html_mod.unescape(block).replace('\u3000', ' ').replace('\xa0', ' ')
    out: list[str] = []
    for line in block.split('\n'):
        line = re.sub(r'[ \t]+', ' ', line).strip()
        if len(line) >= 2 and not _JUNK_LINE.match(line):
            out.append(line)
    return out


def _plain(fragment: str) -> str:
    return re.sub(r'\s+', ' ', html_mod.unescape(re.sub(r'<[^>]+>', '', fragment))).strip()


def _norm_zh(text: str) -> str:
    """只留汉字与数字，用于「标题与首段是否重复」这类比较。"""
    return re.sub(r'[^\u4e00-\u9fff0-9]', '', text or '')


def _parse_list_page(page: str, section_path: str) -> list[dict]:
    """解析一页书目列表。每项结构：部 / 类 / 书名 / 一两句简介。"""
    items: list[dict] = []
    chunks = page.split('article-details no-image-article')[1:]
    for raw in chunks:
        chunk = raw[:6000]
        m_link = re.search(
            rf'class="article-title"><a href="/{section_path}/(\d+)/"[^>]*>(.*?)</a>', chunk, re.S
        )
        if not m_link:
            continue
        book_no, title_html = m_link.group(1), m_link.group(2)
        title = _plain(re.sub(r'<span class="grb-tags">[\s\S]*?</span>', '', title_html))
        if not title:
            continue
        # 书名后面的小标签：注釋 / 譯文 / 白話
        marks = [
            _to_simplified(_plain(x))
            for x in re.findall(r'<span class="grb-tag[^"]*">(.*?)</span>', title_html, re.S)
        ]
        m_tag = re.search(r'<a href="/tags/\d+/" title="([^"]+)"', chunk)
        tag = m_tag.group(1) if m_tag else ''
        m_body = re.search(r'class="article-body"><a[^>]*>(.*?)</a>', chunk, re.S)
        summary_raw = _plain(m_body.group(1)) if m_body else ''
        dynasty, summary = _split_dynasty(summary_raw)
        items.append(
            {
                'source': SOURCE_NAME,
                'book_no': book_no,
                'section': SECTION_NAME[section_path],
                'tag': _to_simplified(tag),
                'tag_raw': tag,
                'title': _to_simplified(title),
                'dynasty': dynasty,
                'summary': summary,
                'marks': ' / '.join(m for m in marks if m),
                'url': f'{BASE}/{section_path}/{book_no}/',
            }
        )
    return items


DYNASTY_WORDS = [
    '先秦', '春秋', '战国', '西周', '东周', '秦', '两汉', '西汉', '东汉', '汉',
    '三国', '魏', '晋', '南北朝', '隋', '唐', '五代', '北宋', '南宋', '宋',
    '辽', '金', '元', '明', '清', '民国', '近代', '现代',
]

EMPTY_SUMMARY = {'', '暂缺简介。', '暂缺简介', '暂无简介。'}


def _split_dynasty(summary: str) -> tuple[str, str]:
    """简介常以朝代开头（如「宋代 《乐府诗集》一百卷…」），拆出来做筛选项。"""
    summary = _to_simplified(summary).strip()
    if summary in EMPTY_SUMMARY:
        return '', ''
    for word in DYNASTY_WORDS:
        if summary.startswith(word):
            rest = summary[len(word):]
            if rest[:1] in ('代', '朝'):  # 「宋代」「唐朝」这种写法
                rest = rest[1:]
            return word, rest.lstrip('，,。 　')
    return '', summary


def _parse_page_max(page: str, section_path: str) -> int:
    nums = [int(x) for x in re.findall(rf'/{section_path}/index_(\d+)\.html', page)]
    return max(nums) if nums else 1


def _parse_chapters(page: str, section_path: str, book_no: str) -> list[dict]:
    """从书页取章节清单。

    书源把奇偶回目分两栏排（第一回、第三回…然后第二回、第四回…），
    所以按 DOM 顺序取会错位，这里按章节 id 升序还原成真正的阅读顺序。
    """
    out: list[dict] = []
    seen: set[str] = set()
    for m in re.finditer(
        rf'<a[^>]+href="/{section_path}/{book_no}/(\d+)\.html"[^>]*>(.*?)</a>', page, re.S
    ):
        cid, label_html = m.group(1), m.group(2)
        if cid in seen:
            continue
        seen.add(cid)
        label = _plain(label_html)
        if not label:
            continue
        out.append(
            {
                'cid': cid,
                'title': _to_simplified(label),
                'url': f'{BASE}/{section_path}/{book_no}/{cid}.html',
            }
        )
    out.sort(key=lambda c: int(c['cid']))
    return out[:MAX_CHAPTERS]


def _parse_chapter_text(page: str) -> list[str]:
    """取正文块：优先带 newstext 的那个，再用标签配平截断。"""
    m = None
    for pat in (
        r'<div[^>]*class="[^"]*article-body[^"]*newstext[^"]*"',
        r'<div[^>]*class="[^"]*article-body[^"]*"',
    ):
        found = list(re.finditer(pat, page))
        if found:
            m = found[-1]
            break
    if not m:
        return []
    return _block_text(_balanced_block(page, m.start()))


def _author_of(page: str, title: str) -> str:
    """书页 <title> 形如「曹雪芹 《紅樓夢》- 集部 - 小說 - 漢典古籍」。"""
    m = re.search(r'<title>(.*?)</title>', page, re.S)
    if not m:
        return ''
    head = _plain(m.group(1)).split('《')[0].strip(' -_')
    if not head or head == title or len(head) > 12:
        return ''
    return _to_simplified(head)


# ---------------------------------------------------------------- 数据库读写


def _book_id(section_path: str, book_no: str) -> str:
    return f'{SOURCE_NAME}-{section_path}-{book_no}'


def _alt_module(source: str):
    """按名字取备用书源模块。延迟导入，免得多个模块 import 打架。"""
    mod_name = _ALT_MODULES.get(source)
    if not mod_name:
        raise ValueError(f'不认识的书源: {source}')
    try:
        from importlib import import_module
        return import_module(f'.{mod_name}', __package__) if __package__ else import_module(mod_name)
    except ImportError:
        return import_module(mod_name)  # 允许在 server/ 目录内直接跑


def source_label(name: str) -> str:
    if name == SOURCE_NAME:
        return SOURCE_LABEL
    try:
        return _alt_module(name).LABEL
    except Exception:
        return name


def source_base(name: str) -> str:
    if name == SOURCE_NAME:
        return BASE
    try:
        return _alt_module(name).BASE
    except Exception:
        return ''


def _split_book_id(book_id: str) -> tuple[str, str]:
    """zdic-jibu-961 → ('zdic','jibu-961')；gutenberg-25288 → ('gutenberg','25288')。"""
    source, sep, key = book_id.partition('-')
    if not sep or not source or not key:
        raise ValueError(f'不认识的书目 id: {book_id}')
    return source, key


def _zdic_key(key: str) -> tuple[str, str]:
    section_path, _, book_no = key.partition('-')
    if not section_path or not book_no:
        raise ValueError(f'不认识的汉典书目编号: {key}')
    return section_path, book_no


def _category_of(tag_raw: str) -> str:
    return TAG_CATEGORY.get(tag_raw, '文言与史传')


def _upsert_books(items: list[dict]) -> int:
    if not items:
        return 0
    now = int(time.time() * 1000)
    added = 0
    with write_db() as conn:
        for it in items:
            bid = _book_id(SECTION_PATH[it['section']], it['book_no'])
            row = conn.execute('SELECT title, summary, tag FROM guji_books WHERE id=?', (bid,)).fetchone()
            if row is None:
                added += 1
            elif row['summary'] == it['summary'] and row['tag'] == it['tag']:
                conn.execute('UPDATE guji_books SET updated_at=? WHERE id=?', (now, bid))
                continue
            conn.execute(
                """INSERT INTO guji_books
                   (id, source, section, tag, category, title, author, dynasty,
                    summary, marks, chapter_count, chapters_at, url, first_seen, updated_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,0,0,?,?,?)
                   ON CONFLICT(id) DO UPDATE SET
                     section=excluded.section, tag=excluded.tag, category=excluded.category,
                     title=excluded.title, dynasty=excluded.dynasty, summary=excluded.summary,
                     marks=excluded.marks, url=excluded.url, updated_at=excluded.updated_at""",
                (
                    bid, SOURCE_NAME, it['section'], it['tag'], _category_of(it['tag_raw']),
                    it['title'], '', it['dynasty'], it['summary'], it['marks'], it['url'],
                    now, now,
                ),
            )
    return added


def _upsert_alt_books(source: str, items: list[dict]) -> int:
    """备用书源的书目入库（自带部类判定，无需再解析 tag）。"""
    if not items:
        return 0
    now = int(time.time() * 1000)
    added = 0
    with write_db() as conn:
        for it in items:
            bid = f'{source}-{it["key"]}'
            if conn.execute('SELECT 1 FROM guji_books WHERE id=?', (bid,)).fetchone() is None:
                added += 1
            conn.execute(
                """INSERT INTO guji_books
                   (id, source, section, tag, category, title, author, dynasty,
                    summary, marks, chapter_count, chapters_at, url, first_seen, updated_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,0,0,?,?,?)
                   ON CONFLICT(id) DO UPDATE SET
                     section=excluded.section, tag=excluded.tag, category=excluded.category,
                     title=excluded.title, dynasty=excluded.dynasty, summary=excluded.summary,
                     url=excluded.url, updated_at=excluded.updated_at""",
                (
                    bid, source, it['section'], it.get('tag', ''), it.get('category', ''),
                    it['title'], it.get('author', ''), it.get('dynasty', ''),
                    it.get('summary', ''), it.get('marks', ''), it['url'], now, now,
                ),
            )
    return added


def _title_index(exclude_source: str = '') -> dict[str, str]:
    """书名归一化后的索引，主源优先：跨源同名只入库一次，其余建关联。"""
    with get_db() as conn:
        if exclude_source:
            rows = conn.execute(
                """SELECT id, title FROM guji_books WHERE source<>?
                   ORDER BY CASE WHEN source=? THEN 0 ELSE 1 END, (chapter_count=0), id""",
                (exclude_source, SOURCE_NAME),
            ).fetchall()
        else:
            rows = conn.execute(
                """SELECT id, title FROM guji_books
                   ORDER BY CASE WHEN source=? THEN 0 ELSE 1 END, (chapter_count=0), id""",
                (SOURCE_NAME,),
            ).fetchall()
    index: dict[str, str] = {}
    for r in rows:
        key = _norm_zh(r['title'])
        if key and key not in index:
            index[key] = r['id']
    return index


def _link_book(book_id: str, alt_source: str, alt_key: str, url: str) -> None:
    _link_many([(book_id, alt_source, alt_key, url)])


def _link_many(records: list[tuple[str, str, str, str]]) -> None:
    """批量建关联，一次事务写完，别为一本书开一次连接。"""
    if not records:
        return
    now = int(time.time() * 1000)
    with write_db() as conn:
        conn.executemany(
            """INSERT INTO guji_links (book_id, alt_source, alt_key, url, created_at)
               VALUES (?,?,?,?,?)
               ON CONFLICT(book_id, alt_source) DO UPDATE SET
                 alt_key=excluded.alt_key, url=excluded.url""",
            [(bid, src, key, url, now) for bid, src, key, url in records],
        )


def _links_of(book_id: str) -> list[dict]:
    with get_db() as conn:
        rows = conn.execute(
            'SELECT alt_source, alt_key, url FROM guji_links WHERE book_id=?', (book_id,)
        ).fetchall()
    return [{'source': r['alt_source'], 'key': r['alt_key'], 'url': r['url']} for r in rows]


def _meta_get(key: str, default: str = '') -> str:
    with get_db() as conn:
        row = conn.execute('SELECT v FROM guji_meta WHERE k=?', (key,)).fetchone()
    return row['v'] if row else default


def _meta_set(key: str, value: str) -> None:
    with write_db() as conn:
        conn.execute(
            'INSERT INTO guji_meta (k, v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',
            (key, value),
        )


def _touch_source(name: str, book_count: int, note: str = '') -> None:
    now = int(time.time() * 1000)
    with write_db() as conn:
        conn.execute(
            """INSERT INTO guji_sources (name, last_sync, book_count, note)
               VALUES (?,?,?,?)
               ON CONFLICT(name) DO UPDATE SET
                 last_sync=excluded.last_sync, book_count=excluded.book_count,
                 note=excluded.note""",
            (name, now, book_count, note or source_label(name)),
        )


def _sync_alt(source: str) -> int:
    """同步一个备用书源的书目；与已有书目同名的不重复入库，只建关联。"""
    mod = _alt_module(source)
    items = mod.catalog()
    # 书源临时返回空页/挑战页时，宁可本次不同步，也不能把已有书目当「下架」清掉
    if len(items) < 20:
        raise ValueError(f'{source_label(source)} 书目返回异常（{len(items)} 条），本次跳过')
    # 只看别的书源：自己的旧书目要留在这次结果里，才能把分类刷新掉
    index = _title_index(exclude_source=source)
    fresh: list[dict] = []
    links: list[tuple[str, str, str, str]] = []
    for it in items:
        norm = _norm_zh(it['title'])
        if not norm:
            continue
        if norm in index:
            links.append((index[norm], source, it['key'], it['url']))
            continue
        index[norm] = f'{source}-{it["key"]}'
        fresh.append(it)
    _link_many(links)
    added = _upsert_alt_books(source, fresh)

    # 书源下架 / 被过滤掉的旧条目，顺手清掉，别留死链
    valid = {f'{source}-{it["key"]}' for it in fresh}
    with get_db() as conn:
        stale = [
            r['id']
            for r in conn.execute('SELECT id FROM guji_books WHERE source=?', (source,)).fetchall()
            if r['id'] not in valid
        ]
    if stale:
        with write_db() as conn:
            conn.executemany('DELETE FROM guji_chapters WHERE book_id=?', [(x,) for x in stale])
            conn.executemany('DELETE FROM guji_links WHERE book_id=?', [(x,) for x in stale])
            conn.executemany('DELETE FROM guji_books WHERE id=?', [(x,) for x in stale])

    with get_db() as conn:
        n = conn.execute(
            'SELECT COUNT(*) AS n FROM guji_books WHERE source=?', (source,)
        ).fetchone()['n']
    _touch_source(source, n, getattr(mod, 'NOTE', ''))
    return added


def _count_of(source: str) -> int:
    with get_db() as conn:
        return conn.execute(
            'SELECT COUNT(*) AS n FROM guji_books WHERE source=?', (source,)
        ).fetchone()['n']


def sync_catalog(deep: bool = False) -> dict:
    """同步全部书源的书目。deep=True 时连每本书的封面页也抓一遍（很慢，仅运维手动用）。

    某个书源挂了不影响其它书源，错误汇总到 SYNC_STATE['error'] 里给运维看。
    """
    if not _sync_lock.acquire(blocking=False):
        return {'busy': True}
    SYNC_STATE.update(running=True, started_at=int(time.time() * 1000), done=0, total=0, error='', added=0)
    added = 0
    errors: list[str] = []
    try:
        plan: list[tuple[str, int]] = []
        for path, _name in SECTIONS:
            first = _fetch(f'{BASE}/{path}/')
            plan.append((path, _parse_page_max(first, path)))
        SYNC_STATE['total'] = sum(n for _, n in plan) + len(ALT_SOURCES)

        for path, pages in plan:
            collected: list[dict] = []
            for p in range(1, pages + 1):
                url = f'{BASE}/{path}/' if p == 1 else f'{BASE}/{path}/index_{p}.html'
                page = _fetch(url)
                collected.extend(_parse_list_page(page, path))
                SYNC_STATE['done'] = SYNC_STATE['done'] + 1
            added += _upsert_books(collected)
        _touch_source(SOURCE_NAME, _count_of(SOURCE_NAME))

        for src in ALT_SOURCES:
            try:
                added += _sync_alt(src)
            except Exception as exc:  # 备用源挂了不影响主源
                errors.append(f'{source_label(src)}：{exc}')
            finally:
                SYNC_STATE['done'] = SYNC_STATE['done'] + 1

        with get_db() as conn:
            total = conn.execute('SELECT COUNT(*) AS n FROM guji_books').fetchone()['n']
        SYNC_STATE['added'] = added
        SYNC_STATE['error'] = '；'.join(errors)
        if deep:
            with get_db() as conn:
                ids = [
                    r['id']
                    for r in conn.execute(
                        'SELECT id FROM guji_books WHERE source=?', (SOURCE_NAME,)
                    ).fetchall()
                ]
            for bid in ids:
                try:
                    ensure_chapters(bid)
                except Exception:
                    continue
        return {'busy': False, 'added': added, 'total': total, 'errors': errors}
    except Exception as exc:
        SYNC_STATE['error'] = str(exc)
        raise
    finally:
        SYNC_STATE['running'] = False
        _sync_lock.release()


def _cached_chapters(book_id: str) -> list[dict]:
    with get_db() as conn:
        rows = conn.execute(
            'SELECT idx, title FROM guji_chapters WHERE book_id=? ORDER BY idx', (book_id,)
        ).fetchall()
    return [{'idx': r['idx'], 'title': r['title']} for r in rows]


def _write_alt_chapters(book_id: str, data: dict) -> list[dict]:
    """把备用源的整本正文写进本馆的章节表（备用源一次给全文，所以直接连正文一起存）。"""
    chapters = data.get('chapters') or []
    if not chapters:
        raise ValueError('这本书没有可读的正文')
    now = int(time.time() * 1000)
    with get_db() as conn:
        row = conn.execute('SELECT title FROM guji_books WHERE id=?', (book_id,)).fetchone()
    if row is None:
        raise KeyError('书目不存在')
    with write_db() as conn:
        conn.execute('DELETE FROM guji_chapters WHERE book_id=?', (book_id,))
        for i, ch in enumerate(chapters[:MAX_CHAPTERS]):
            conn.execute(
                """INSERT INTO guji_chapters (book_id, idx, title, url, text, fetched_at)
                   VALUES (?,?,?,?,?,?)""",
                (book_id, i, ch['title'], ch.get('url', ''), ch.get('text', ''), now),
            )
        sets = ['chapter_count=?', 'chapters_at=?', 'updated_at=?']
        args: list = [len(chapters), now, now]
        if data.get('title') and not row['title']:
            sets.append('title=?')
            args.append(data['title'])
        if data.get('author'):
            sets.append('author=?')
            args.append(data['author'])
        if data.get('url'):
            sets.append('url=?')
            args.append(data['url'])
        args.append(book_id)
        conn.execute(f'UPDATE guji_books SET {", ".join(sets)} WHERE id=?', args)
    return [{'idx': i, 'title': c['title']} for i, c in enumerate(chapters)]


def _fill_from_links(book_id: str) -> bool:
    """主源抓不到时，按 ALT_SOURCES 优先级找备用源的同名书把正文补进来。"""
    links = {x['source']: x for x in _links_of(book_id)}
    for source in ALT_SOURCES:
        link = links.get(source)
        if not link:
            continue
        try:
            data = _alt_module(source).fetch_book(link['key'])
            _write_alt_chapters(book_id, data)
            return True
        except Exception:
            continue
    return False


def _ensure_alt_chapters(book_id: str, source: str, key: str, max_age_ms: int) -> list[dict]:
    with get_db() as conn:
        row = conn.execute('SELECT chapters_at FROM guji_books WHERE id=?', (book_id,)).fetchone()
    if row is None:
        raise KeyError('书目不存在')
    fresh = row['chapters_at'] and int(time.time() * 1000) - row['chapters_at'] < max_age_ms
    if fresh:
        cached = _cached_chapters(book_id)
        if cached:
            return cached
    data = _alt_module(source).fetch_book(key)
    return _write_alt_chapters(book_id, data)


def _ensure_zdic_chapters(book_id: str, key: str, max_age_ms: int) -> list[dict]:
    section_path, book_no = _zdic_key(key)
    with get_db() as conn:
        row = conn.execute('SELECT chapters_at, title FROM guji_books WHERE id=?', (book_id,)).fetchone()
        if row is None:
            raise KeyError('书目不存在')
        fresh = row['chapters_at'] and int(time.time() * 1000) - row['chapters_at'] < max_age_ms
        if fresh:
            cached = _cached_chapters(book_id)
            if cached:
                return cached

    page = _fetch(f'{BASE}/{section_path}/{book_no}/')
    chapters = _parse_chapters(page, section_path, book_no)
    if not chapters:
        raise ValueError('这本书没有取到章节')

    author = _author_of(page, row['title'])
    now = int(time.time() * 1000)
    with write_db() as conn:
        old = {r['idx']: r for r in conn.execute(
            'SELECT idx, url, text FROM guji_chapters WHERE book_id=?', (book_id,)
        ).fetchall()}
        conn.execute('DELETE FROM guji_chapters WHERE book_id=?', (book_id,))
        for i, ch in enumerate(chapters):
            prev = old.get(i)
            keep_text = prev['text'] if prev and prev['url'] == ch['url'] else ''
            conn.execute(
                """INSERT INTO guji_chapters (book_id, idx, title, url, text, fetched_at)
                   VALUES (?,?,?,?,?,?)""",
                (book_id, i, ch['title'], ch['url'], keep_text, now if keep_text else 0),
            )
        conn.execute(
            'UPDATE guji_books SET chapter_count=?, chapters_at=?, author=?, updated_at=? WHERE id=?',
            (len(chapters), now, author or '', now, book_id),
        )
    return [{'idx': i, 'title': c['title']} for i, c in enumerate(chapters)]


def ensure_chapters(book_id: str, max_age_ms: int = 7 * 86400 * 1000) -> list[dict]:
    """确保这本书的章节清单已落库，返回 [{idx,title}]。主源失败会自动回落到备用源。"""
    source, key = _split_book_id(book_id)
    if source != SOURCE_NAME:
        return _ensure_alt_chapters(book_id, source, key, max_age_ms)
    try:
        return _ensure_zdic_chapters(book_id, key, max_age_ms)
    except Exception:
        if _fill_from_links(book_id):
            return _cached_chapters(book_id)
        raise


def get_chapter(book_id: str, idx: int) -> dict:
    """取某一章正文，命中缓存直接返回。"""
    source, key = _split_book_id(book_id)
    with get_db() as conn:
        row = conn.execute(
            'SELECT title, url, text FROM guji_chapters WHERE book_id=? AND idx=?', (book_id, idx)
        ).fetchone()
    if row is None:
        ensure_chapters(book_id)
        with get_db() as conn:
            row = conn.execute(
                'SELECT title, url, text FROM guji_chapters WHERE book_id=? AND idx=?', (book_id, idx)
            ).fetchone()
        if row is None:
            raise KeyError('章节不存在')
    if row['text']:
        return {'idx': idx, 'title': row['title'], 'paragraphs': row['text'].split('\n\n')}
    if source != SOURCE_NAME:
        # 备用源入库时就是整本带正文，走到这里说明数据不对，重取一次
        ensure_chapters(book_id, max_age_ms=0)
        with get_db() as conn:
            row = conn.execute(
                'SELECT title, text FROM guji_chapters WHERE book_id=? AND idx=?', (book_id, idx)
            ).fetchone()
        if row is None or not row['text']:
            raise ValueError('这一章没取到正文')
        return {'idx': idx, 'title': row['title'], 'paragraphs': row['text'].split('\n\n')}

    section_path, book_no = _zdic_key(key)
    page = _fetch(f"{row['url'] or f'{BASE}/{section_path}/{book_no}/'}")
    paras = [_to_simplified(p) for p in _parse_chapter_text(page)]
    # 去掉注释引用的 [1] 这类角标，正文更好读
    paras = [re.sub(r'\[\d{1,3}\]', '', p).strip() for p in paras]
    paras = [p for p in paras if len(p) >= 2]
    # 有些页面正文第一行就是篇名（可能带 [1] 之类的角标），和标题重复，去掉
    if paras and _norm_zh(paras[0]).startswith(_norm_zh(row['title'])) and len(
        _norm_zh(paras[0])
    ) <= len(_norm_zh(row['title'])) + 8:
        paras = paras[1:]
    if not paras:
        raise ValueError('这一章没取到正文')
    now = int(time.time() * 1000)
    with write_db() as conn:
        conn.execute(
            'UPDATE guji_chapters SET text=?, fetched_at=? WHERE book_id=? AND idx=?',
            ('\n\n'.join(paras), now, book_id, idx),
        )
    return {'idx': idx, 'title': row['title'], 'paragraphs': paras}


# ---------------------------------------------------------------- 查询


def stats() -> dict:
    with get_db() as conn:
        total = conn.execute('SELECT COUNT(*) AS n FROM guji_books').fetchone()['n']
        by_section = {
            r['section']: r['n']
            for r in conn.execute('SELECT section, COUNT(*) AS n FROM guji_books GROUP BY section')
        }
        by_category = {
            r['category']: r['n']
            for r in conn.execute('SELECT category, COUNT(*) AS n FROM guji_books GROUP BY category')
        }
        cached = conn.execute('SELECT COUNT(*) AS n FROM guji_chapters WHERE text<>""').fetchone()['n']
        linked = conn.execute('SELECT COUNT(*) AS n FROM guji_links').fetchone()['n']
        per_source = {
            r['source']: r['n']
            for r in conn.execute('SELECT source, COUNT(*) AS n FROM guji_books GROUP BY source')
        }
        src_rows = conn.execute('SELECT name, last_sync FROM guji_sources').fetchall()
    stamps = {r['name']: int(r['last_sync']) for r in src_rows}
    sources = [
        {
            'name': name,
            'label': source_label(name),
            'url': source_base(name),
            'bookCount': per_source.get(name, 0),
            'lastSync': stamps.get(name, 0),
        }
        for name in (SOURCE_NAME,) + ALT_SOURCES
    ]
    return {
        'total': total,
        'bySection': by_section,
        'byCategory': by_category,
        'chaptersCached': cached,
        'linked': linked,
        'lastSync': max((s['lastSync'] for s in sources), default=0),
        'lastPrewarm': int(_meta_get('prewarm_at', '0') or 0),
        'sources': sources,
        'source': sources[0],  # 兼容旧前端：主书源
        'sync': dict(SYNC_STATE),
        'prewarm': dict(PREWARM_STATE),
    }


def list_books(
    q: str = '',
    section: str = '',
    category: str = '',
    tag: str = '',
    source: str = '',
    offset: int = 0,
    limit: int = 30,
) -> dict:
    where, args = [], []
    if q:
        where.append('(title LIKE ? OR summary LIKE ? OR author LIKE ? OR tag LIKE ?)')
        like = f'%{q}%'
        args += [like, like, like, like]
    if section:
        where.append('section=?')
        args.append(section)
    if category:
        where.append('category=?')
        args.append(category)
    if tag:
        where.append('tag=?')
        args.append(tag)
    if source:
        where.append('source=?')
        args.append(source)
    clause = ('WHERE ' + ' AND '.join(where)) if where else ''
    with get_db() as conn:
        total = conn.execute(f'SELECT COUNT(*) AS n FROM guji_books {clause}', args).fetchone()['n']
        rows = conn.execute(
            f"""SELECT id, source, section, tag, category, title, author, dynasty, summary, marks,
                       chapter_count, chapters_at, url
                FROM guji_books {clause}
                ORDER BY CASE section WHEN '经部' THEN 0 WHEN '史部' THEN 1 WHEN '子部' THEN 2 ELSE 3 END,
                         (chapter_count=0), title COLLATE NOCASE
                LIMIT ? OFFSET ?""",
            args + [max(1, min(limit, 60)), max(0, offset)],
        ).fetchall()
    return {
        'total': total,
        'items': [
            {
                'id': r['id'],
                'title': r['title'],
                'section': r['section'],
                'tag': r['tag'],
                'category': r['category'],
                'author': r['author'],
                'dynasty': r['dynasty'],
                'summary': r['summary'],
                'marks': r['marks'],
                'chapterCount': r['chapter_count'],
                'source': r['source'],
                'sourceLabel': source_label(r['source']),
                'url': r['url'],
            }
            for r in rows
        ],
    }


def book_detail(book_id: str) -> dict:
    with get_db() as conn:
        row = conn.execute('SELECT * FROM guji_books WHERE id=?', (book_id,)).fetchone()
    if row is None:
        raise KeyError('书目不存在')
    chapters = ensure_chapters(book_id)
    with get_db() as conn:
        fresh = conn.execute('SELECT * FROM guji_books WHERE id=?', (book_id,)).fetchone()
    return {
        'id': fresh['id'],
        'title': fresh['title'],
        'section': fresh['section'],
        'tag': fresh['tag'],
        'category': fresh['category'],
        'author': fresh['author'],
        'dynasty': fresh['dynasty'],
        'summary': fresh['summary'],
        'marks': fresh['marks'],
        'url': fresh['url'],
        'source': fresh['source'],
        'sourceLabel': source_label(fresh['source']),
        'chapters': chapters,
    }


# ---------------------------------------------------------------- 热门书预热

# 常读的经典，固定清单优先预热。预热只做「目录 + 首篇正文」，不整本抓。
# 书库里叫法略有出入（如「春秋左傳」），解析时先精确再模糊匹配，匹配不到就跳过。
PREWARM_TITLES = [
    # 说部
    '红楼梦', '三国演义', '西游记', '水浒传', '儒林外史', '聊斋志异', '封神演义',
    '东周列国志', '镜花缘', '老残游记', '官场现形记', '二十年目睹之怪现状',
    '儿女英雄传', '三侠五义', '说岳全传', '隋唐演义', '醒世恒言', '喻世明言',
    '警世通言', '初刻拍案惊奇', '二刻拍案惊奇', '世说新语', '山海经', '搜神记',
    # 经部
    '论语', '孟子', '大学', '中庸', '诗经', '尚书', '周易', '礼记', '周礼',
    '春秋左传', '孝经', '尔雅', '说文解字', '三字经', '百家姓', '千字文',
    '弟子规', '声律启蒙', '幼学琼林', '增广贤文',
    # 史部
    '史记', '汉书', '后汉书', '三国志', '资治通鉴', '国语', '战国策', '史通',
    '水经注', '贞观政要', '吴越春秋',
    # 子部
    '老子', '庄子', '列子', '墨子', '荀子', '韩非子', '管子', '孙子兵法',
    '六韬', '淮南子', '论衡', '梦溪笔谈', '天工开物', '神农本草经', '颜氏家训',
    '菜根谭', '小窗幽记', '围炉夜话', '三十六计', '鬼谷子', '博物志',
    # 集部
    '楚辞', '文选', '乐府诗集', '唐诗三百首', '古文观止', '文心雕龙', '诗品',
    '沧浪诗话', '人间词话', '陶渊明集',
]

# 四部均衡补充：每部再挑这么多本还没预热过的主源书目。
# 挑书优先「有跨源关联」的（多个书源都收录，通常是常见书），再按书名长短与字典序，
# 保证每次跑出来的顺序稳定、可复现；调大这个数就能逐步扩大预热覆盖面。
PREWARM_PER_SECTION = 100

_prewarm_lock = threading.Lock()


def _prewarm_candidates() -> list[tuple[str, str]]:
    """返回 [(显示名, book_id)]：固定经典清单 + 按经史子集各挑一批。"""
    out: list[tuple[str, str]] = []
    seen: set[str] = set()
    for title in PREWARM_TITLES:
        book_id = _resolve_book(title)
        if book_id and book_id not in seen:
            seen.add(book_id)
            out.append((title, book_id))

    with get_db() as conn:
        rows = conn.execute(
            """SELECT b.id, b.title, b.section, COUNT(l.alt_source) AS links
               FROM guji_books b
               LEFT JOIN guji_links l ON l.book_id = b.id
               WHERE b.source=? AND (b.chapters_at=0 OR b.chapters_at IS NULL)
               GROUP BY b.id""",
            (SOURCE_NAME,),
        ).fetchall()
    by_section: dict[str, list] = {}
    for row in rows:
        by_section.setdefault(row['section'], []).append(row)
    for _path, section in SECTIONS:
        pool = sorted(
            by_section.get(section, []),
            key=lambda r: (-r['links'], len(r['title']), r['title']),
        )
        for row in pool[:PREWARM_PER_SECTION]:
            if row['id'] not in seen:
                seen.add(row['id'])
                out.append((row['title'], row['id']))
    return out


def _resolve_book(title: str) -> str:
    with get_db() as conn:
        exact = conn.execute(
            """SELECT id FROM guji_books WHERE title=?
               ORDER BY CASE WHEN source=? THEN 0 ELSE 1 END, (chapter_count=0) LIMIT 1""",
            (title, SOURCE_NAME),
        ).fetchone()
        if exact:
            return exact['id']
        fuzzy = conn.execute(
            """SELECT id FROM guji_books WHERE title LIKE ?
               ORDER BY LENGTH(title), CASE WHEN source=? THEN 0 ELSE 1 END LIMIT 1""",
            (f'%{title}%', SOURCE_NAME),
        ).fetchone()
    return fuzzy['id'] if fuzzy else ''


def _prewarm_worker(candidates: list[tuple[str, str]]) -> None:
    try:
        for title, book_id in candidates:
            PREWARM_STATE['current'] = title
            try:
                chapters = ensure_chapters(book_id)
                PREWARM_STATE['chapters'] += len(chapters)
                try:
                    get_chapter(book_id, 0)
                except Exception:
                    pass  # 目录到手就够了，首篇抓不到下次点开再试
            except Exception:
                pass  # 单本失败不阻断其它书
            finally:
                PREWARM_STATE['done'] = PREWARM_STATE['done'] + 1
        _meta_set('prewarm_at', str(int(time.time() * 1000)))
    except Exception as exc:
        PREWARM_STATE['error'] = str(exc)
    finally:
        PREWARM_STATE['running'] = False
        PREWARM_STATE['current'] = ''


def start_prewarm() -> dict:
    """后台预热候选书目：先取目录，再取首篇正文。"""
    with _prewarm_lock:
        if PREWARM_STATE['running']:
            return {'ok': False, 'message': '预热正在进行', 'prewarm': dict(PREWARM_STATE)}
        try:
            candidates = _prewarm_candidates()
        except Exception as exc:
            PREWARM_STATE['error'] = str(exc)
            return {'ok': False, 'message': '候选书目计算失败', 'prewarm': dict(PREWARM_STATE)}
        # 在锁内先置状态，调用方不会拿到 total=0 的瞬间态，运维页进度条才接得上
        PREWARM_STATE.update(
            running=True, done=0, total=len(candidates), current='', error='', chapters=0
        )
        threading.Thread(
            target=_prewarm_worker, args=(candidates,), name='guji-prewarm', daemon=True
        ).start()
        return {'ok': True, 'message': '已开始预热，稍后自动完成', 'prewarm': dict(PREWARM_STATE)}


def prewarm_last() -> int:
    try:
        return int(_meta_get('prewarm_at', '0') or 0)
    except ValueError:
        return 0


# ---------------------------------------------------------------- 定时刷新


def _age_ms() -> int:
    """所有书源里最旧的那个决定了是否要再同步，避免备用源挂了却因主源新鲜而被跳过。"""
    with get_db() as conn:
        rows = conn.execute('SELECT name, last_sync FROM guji_sources').fetchall()
    stamps = {r['name']: int(r['last_sync']) for r in rows}
    now = int(time.time() * 1000)
    return max(now - stamps.get(name, 0) for name in (SOURCE_NAME,) + ALT_SOURCES)


def start_auto_sync(interval_s: int = 24 * 3600, stale_ms: int = 24 * 3600 * 1000) -> None:
    """后台线程：启动时若书源过期就先同步一次，之后每 interval_s 复查。

    书目同步只补书目（约 50 个请求）；热门书预热单独起线程，7 天一轮，
    两者都不碰普通读者的请求路径，对书源压力很小。
    """

    def loop() -> None:
        time.sleep(4)  # 让服务先起来，别和首屏请求抢
        while True:
            try:
                if _age_ms() > stale_ms:
                    sync_catalog()
            except Exception:
                pass
            try:
                if int(time.time() * 1000) - prewarm_last() > 7 * 86400 * 1000:
                    start_prewarm()
            except Exception:
                pass
            time.sleep(interval_s)

    threading.Thread(target=loop, name='guji-auto-sync', daemon=True).start()
