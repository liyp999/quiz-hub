"""第二书源：古登堡计划（Project Gutenberg）中文公版书。

定位：不是主书架，而是「冗余 + 补全」——
1. 汉典古籍没收录、或临时抓不到的书，从这里补；
2. 同一部书两边都有时，建一条 guji_links 关联，主源失效可回落到这里。

为什么选它：
- 纯公版（美国版权法意义上的 public domain），robots.txt 只禁 /ebooks/search，
  书目页与正文 txt 都允许取；
- 一次请求拿到整本正文（/cache/epub/{id}/pg{id}.txt），不像主源要逐章抓，
  对书源压力更小；
- 纯文本 UTF-8，没有反爬、没有云盾（维基文库不可达、ctext 有 Cloudflare 挑战，
  都已实测排除）。

正文整理：古登堡的中文 txt 是按 40 字硬折行的，且不同整理者给的分段方式不一样
（有的用空行分段，有的完全不分段）。这里先按空行切块，再在块内按「行尾是否出现
句末标点」重新粘回自然段，兼顾两种排版。
"""

from __future__ import annotations

import html as html_mod
import re

NAME = 'gutenberg'
LABEL = '古登堡计划'
BASE = 'https://www.gutenberg.org'
NOTE = '中文公版书，整本纯文本'

BROWSE_URL = f'{BASE}/browse/languages/zh'
MAX_CHAPTERS = 1200

# 书目页只给书名，没有分类。用「确切书名」匹配四部，别用单字包含——
# 否则「南部新书」「李贺诗选」会因为带个「书」「诗」字被错分到经部。
JING_TITLES = {
    '易经', '周易', '诗经', '毛诗', '尚书', '礼记', '周礼', '仪礼', '春秋',
    '春秋左传', '左传', '春秋公羊传', '春秋谷梁传', '论语', '孟子', '大学',
    '中庸', '孝经', '尔雅', '说文解字', '三字经', '百家姓', '千字文',
    '弟子规', '声律启蒙', '幼学琼林', '增广贤文', '周易正义', '尚书正义',
    '毛诗正义', '礼记正义', '春秋左传正义', '四书章句集注', '小学', '广韵',
}
SHI_TITLES = {
    '史记', '汉书', '前汉书', '后汉书', '三国志', '晋书', '宋书', '南齐书',
    '梁书', '陈书', '魏书', '北齐书', '周书', '隋书', '旧唐书', '新唐书',
    '旧五代史', '新五代史', '宋史', '辽史', '金史', '元史', '明史', '清史稿',
    '资治通鉴', '续资治通鉴', '国语', '战国策', '竹书纪年', '史通', '通典',
    '文献通考', '水经注', '洛阳伽蓝记', '贞观政要', '吴越春秋', '越绝书',
    '华阳国志', '唐会要', '通志', '读通鉴论',
}
ZI_TITLES = {
    '老子', '道德经', '庄子', '南华经', '列子', '墨子', '荀子', '韩非子',
    '管子', '商君书', '孙子兵法', '孙子', '吴子', '六韬', '尉缭子', '司马法',
    '山海经', '淮南子', '论衡', '梦溪笔谈', '天工开物', '本草纲目', '黄帝内经',
    '伤寒论', '金匮要略', '神农本草经', '齐民要术', '茶经', '太平广记',
    '酉阳杂俎', '容斋随笔', '搜神记', '博物志', '世说新语', '颜氏家训',
    '菜根谭', '小窗幽记', '围炉夜话', '鬼谷子', '三十六计', '素书', '阴符经',
    '抱朴子', '人物志', '文子', '尸子', '公孙龙子', '晏子春秋', '吕氏春秋',
}

# 明显的编排类合集（且常含不适合自习场景的内容），不收进书架
SKIP_HINTS = ('禁书', '十大', '肉蒲团', '绣榻野史', '痴婆子', '浪史')

# 说部（古典小说）判定：这些字样出现在书名里，优先归到「古典小说」体裁
NOVEL_HINTS = ('演義', '演义', '全傳', '全传', '外史', '奇緣', '奇缘', '公案',
               '記', '记', '傳', '传', '話', '话', '案', '緣', '缘', '錄', '录')


def _to_simplified(text: str) -> str:
    try:
        from .guji import _to_simplified as conv
    except ImportError:
        from guji import _to_simplified as conv
    return conv(text)


def _fetch(url: str, timeout: int = 60) -> str:
    try:
        from .guji import _fetch as fetch
    except ImportError:
        from guji import _fetch as fetch
    return fetch(url, timeout=timeout)


# ---------------------------------------------------------------- 书目


def catalog() -> list[dict]:
    """书目页一页列出全部中文书，取书名 + ebook 编号即可。"""
    page = _fetch(BROWSE_URL, timeout=40)
    items: list[dict] = []
    seen: set[str] = set()
    for m in re.finditer(r'<li class="pgdbetext"><a href="/ebooks/(\d+)">([^<]+)</a>', page):
        key, raw_title = m.group(1), html_mod.unescape(m.group(2)).strip()
        if not re.search(r'[\u4e00-\u9fff]', raw_title):
            continue  # 混进来的英文条目不要
        title = _to_simplified(raw_title)
        if any(w in title for w in SKIP_HINTS):
            continue  # 编排类合集不是古籍，且不适合自习书架
        norm = re.sub(r'[^\u4e00-\u9fff0-9]', '', title)
        if not norm or norm in seen:
            continue  # 同一部书常有好几个整理本，只留第一个
        seen.add(norm)
        section, category = _classify(title)
        items.append(
            {
                'key': key,
                'title': title,
                'author': '',
                'dynasty': '',
                'summary': '',
                'section': section,
                'tag': '公版影印',
                'category': category,
                'marks': '',
                'url': f'{BASE}/ebooks/{key}',
            }
        )
    return items


def _classify(title: str) -> tuple[str, str]:
    norm = re.sub(r'[^\u4e00-\u9fff0-9]', '', title)
    if norm in JING_TITLES:
        return '经部', '文言与史传'
    if norm in SHI_TITLES:
        return '史部', '文言与史传'
    if norm in ZI_TITLES:
        return '子部', '山川与工艺'
    if any(w in title for w in NOVEL_HINTS):
        return '集部', '古典小说'
    return '集部', '诗词选本'


# ---------------------------------------------------------------- 正文


_START_RE = re.compile(r'\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*', re.I)
_END_RE = re.compile(r'\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*', re.I)
_HEADING_RE = re.compile(r'^第[〇零一二三四五六七八九十百千两0-9]{1,8}[回卷章節篇节]')
# 另一类小标题：单独一行的「南山經」「卷三」「逍遥游」这种，很短且没有标点
_HEADING2_RE = re.compile(r'^[^\s，。！？；：、（）「」『』""''《》]{2,12}(?:經|经|卷|篇)$')
_SENT_END = '。！？；…」』”"）)．.!?'
_RULE_RE = re.compile(r'^[-=_~*·\s]{4,}$')
_CREDIT_RE = re.compile(r'^(?:Produced by|E-text prepared by|Transcribed from|Credits:|Character set|Encoding|校对|校對)', re.I)


def _split_title(text: str) -> str:
    m = re.search(r'^Title:\s*(.+)$', text, re.M)
    if not m:
        return ''
    return _to_simplified(m.group(1).strip())


def _author(text: str) -> str:
    m = re.search(r'^Author:\s*(.+)$', text, re.M)
    if not m:
        return ''
    name = m.group(1).strip()
    if name.lower() in ('anonymous', 'unknown', 'n/a'):
        return ''
    name = _to_simplified(name)
    # 「Xueqin Cao」这种拼音署名对中文读者没意义，宁可不显示
    if not re.search(r'[\u4e00-\u9fff]', name):
        return ''
    return name


def _body(text: str) -> str:
    # 古登堡的中文 txt 有些是 CR-only 换行，先统一成 \n，否则分章会全乱
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    m = _START_RE.search(text)
    body = text[m.end():] if m else text
    m = _END_RE.search(body)
    if m:
        body = body[:m.start()]
    return body


def _is_heading(line: str) -> bool:
    """判断这一行是不是回目/卷名，而不是正文里恰好提到「第五回」。"""
    if len(line) > 60:
        return False
    if _HEADING_RE.match(line):
        # 正文里的「第二回了．你怎么尝不出来」既带标点又很长，排除掉
        return line[-1] not in _SENT_END and '，' not in line and '。' not in line
    return bool(_HEADING2_RE.match(line))


def _reflow(lines: list[str]) -> list[str]:
    """把硬折行的行流粘回自然段：行尾出现句末标点就断开。"""
    paras: list[str] = []
    buf = ''
    for line in lines:
        line = line.strip('\u3000 \t')
        if not line:
            continue
        buf += line
        if len(buf) >= 300 or line[-1] in _SENT_END:
            paras.append(buf)
            buf = ''
    if buf:
        paras.append(buf)
    return paras


def _paragraphs(body: str) -> list[tuple[str, str]]:
    """返回 [(kind, text)]，kind 为 'h'（回目/卷名）或 'p'（正文段）。

    逐行扫：空行与分隔线当段落边界，回目行单独成章，其余行按句末标点粘回自然段。
    这样「用空行分段」和「完全不分段、只硬折行」两种 txt 都能读。
    """
    out: list[tuple[str, str]] = []
    buf: list[str] = []

    def flush() -> None:
        if buf:
            for p in _reflow(buf):
                out.append(('p', p))
            buf.clear()

    for raw in body.split('\n'):
        line = raw.strip('\u3000 \t')
        if not line or _RULE_RE.match(line) or _CREDIT_RE.match(line):
            flush()
            continue
        if _is_heading(line):
            flush()
            out.append(('h', line))
            continue
        buf.append(line)
    flush()
    return out


def _chunk(paras: list[tuple[str, str]]) -> list[dict]:
    """把段落流切成章。取不到回目就按长度均匀切成几卷，至少保证能翻页。"""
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
    """取整本书：一次请求拿全文，回来后按回目切开，正文一起返回。"""
    text = _fetch(f'{BASE}/cache/epub/{key}/pg{key}.txt', timeout=90)
    body = _body(text)
    if not body.strip():
        raise ValueError('这本书没有取到正文')
    chapters = _chunk(_paragraphs(body))
    if not chapters:
        raise ValueError('这本书没有可读的正文')
    return {
        'title': _split_title(text),
        'author': _author(text),
        'url': f'{BASE}/ebooks/{key}',
        'chapters': [
            {
                'title': _to_simplified(ch['title'].strip()),
                'url': f'{BASE}/ebooks/{key}',
                'text': '\n\n'.join(_to_simplified(p) for p in ch['paras'] if len(p) >= 2),
            }
            for ch in chapters
        ],
    }
