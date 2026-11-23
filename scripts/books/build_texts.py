"""把公版文学文本切成按章的文件，供书架阅读器按章懒加载。

输入：
  CLASSICAL_DIR  「classical-modern」仓库的 古文原文 目录（Gitee: eaglexmw/classical-modern）
  LUXUN_DIR      LuXunWorks 仓库的 data 目录（GitHub: BushJiang/LuXunWorks，MIT）
输出：
  public/texts/<bookId>/<nnn>.txt   每章正文（段落用空行分隔）
  src/data/book-chapters.ts         章节目录
"""
import json, os, re, sys, unicodedata
from glob import glob

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CLASSICAL = os.environ.get('CLASSICAL_DIR', '/tmp/cm/古文原文')
LUXUN = os.environ.get('LUXUN_DIR', '/tmp/luxun/data')
OUT = os.path.join(ROOT, 'public', 'texts')
META = os.path.join(ROOT, 'src', 'data', 'book-chapters.ts')

CN = {'一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9}


def cn_num(s):
    """一 -> 1，一百一十一 -> 111"""
    if not s:
        return 0
    total, section, num = 0, 0, 0
    for ch in s:
        if ch in CN:
            num = CN[ch]
        elif ch == '十':
            section += (num or 1) * 10
            num = 0
        elif ch == '百':
            section += (num or 1) * 100
            num = 0
    return total + section + num


def read(path):
    with open(path, 'rb') as fh:
        raw = fh.read()
    for enc in ('utf-8', 'gb18030'):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode('utf-8', 'replace')
    text = text.replace('\ufffd', '')
    text = unicodedata.normalize('NFKC', text)
    lines = [ln.strip() for ln in text.split('\n')]
    paras = [ln for ln in lines if ln]
    return paras


def write_book(book_id, chapters):
    folder = os.path.join(OUT, book_id)
    os.makedirs(folder, exist_ok=True)
    titles = []
    for i, (title, paras) in enumerate(chapters, start=1):
        titles.append(title)
        with open(os.path.join(folder, f'{i:03d}.txt'), 'w') as fh:
            fh.write('\n\n'.join(paras))
    return titles


def novel_chapters(dirname):
    """按「第X回」目录切小说"""
    rows = []
    for d in os.listdir(os.path.join(CLASSICAL, dirname)):
        m = re.match(r'^第(.+?)回$', d)
        if not m:
            continue
        path = os.path.join(CLASSICAL, dirname, d, 'text.txt')
        if not os.path.exists(path):
            continue
        rows.append((cn_num(m.group(1)), d, path))
    rows.sort()
    chapters = []
    for num, d, path in rows:
        paras = read(path)
        title = paras[0] if paras else d
        chapters.append((f'{d}　{title}', paras[1:] if len(paras) > 1 else paras))
    return chapters


def luxun_book(name):
    recs = []
    for f in sorted(glob(os.path.join(LUXUN, '*.json'))):
        recs.extend(json.load(open(f)))
    rows = [r for r in recs if r.get('book') == name]
    order, text = [], {}
    for r in rows:
        idx = int(re.search(r'chunk(\d+)', r['id']).group(1))
        t = r['title']
        if t not in text:
            text[t] = []
            order.append((idx, t))
        text[t].append((idx, r['chunk']))
    order.sort()
    chapters = []
    for _, t in order:
        chunks = sorted(text[t])
        body = ''.join(c for _, c in chunks).strip()
        if body:
            chapters.append((t, [body]))
    return chapters


def liaozhai_selected(names):
    found = {}
    for vol in os.listdir(os.path.join(CLASSICAL, '聊斋志异')):
        vpath = os.path.join(CLASSICAL, '聊斋志异', vol)
        if not os.path.isdir(vpath):
            continue
        for item in os.listdir(vpath):
            if item in names and item not in found:
                p = os.path.join(vpath, item, 'text.txt')
                if os.path.exists(p):
                    found[item] = read(p)
    return [(n, found[n]) for n in names if n in found]


def shiji(names):
    chapters = []
    for group in ('十二本纪', '七十列传'):
        for name in names:
            p = os.path.join(CLASSICAL, '史记', group, name, 'text.txt')
            if os.path.exists(p):
                chapters.append((name, read(p)))
    return chapters


def walk_book(dirname, order=None):
    """按子目录（可多层）取 text.txt，order 给定时按给定名序排列"""
    root = os.path.join(CLASSICAL, dirname)
    rows = []
    for path in glob(os.path.join(root, '**', 'text.txt'), recursive=True):
        name = os.path.basename(os.path.dirname(path))
        paras = read(path)
        if paras:
            rows.append((name, paras))
    if order:
        taken = {n for n, _ in rows}
        rows = [(n, dict(rows)[n]) for n in order if n in taken]
    else:
        rows.sort(key=lambda r: r[0])
    return rows


def rime_book():
    rows = []
    for sec in ('上卷', '下卷'):
        base = os.path.join(CLASSICAL, '声律启蒙', sec)
        for d in sorted(os.listdir(base), key=lambda x: cn_num(x.split(' ')[0])):
            path = os.path.join(base, d, 'text.txt')
            if os.path.exists(path):
                rows.append((d, read(path)))
    return rows


def mencius(order):
    rows = []
    for name in order:
        base = os.path.join(CLASSICAL, '孟子', name)
        if not os.path.isdir(base):
            continue
        paras = []
        secs = sorted(os.listdir(base), key=lambda d: cn_num(re.sub(r'[第节]', '', d)))
        for sec in secs:
            path = os.path.join(base, sec, 'text.txt')
            if os.path.exists(path):
                paras += read(path)
        rows.append((name, paras))
    return rows


def single(dirname, title):
    path = os.path.join(CLASSICAL, dirname, '全文', 'text.txt')
    return [(title, read(path))]


def main():
    targets = {}

    targets['jun-ch-2'] = luxun_book('朝花夕拾')
    targets['jun-ch-6'] = luxun_book('呐喊')
    targets['sen-ch-4'] = luxun_book('彷徨')
    targets['sen-ch-5'] = luxun_book('野草')

    lunyu = json.load(open('/tmp/lunyu.json'))
    targets['sen-ch-6'] = [(c['chapter'], c['paragraphs']) for c in lunyu]

    targets['sen-ch-7'] = shiji(['项羽本纪', '廉颇蔺相如列传', '屈原贾生列传', '李将军列传', '刺客列传', '魏公子列传', '太史公自序'])


    targets['pri-ch-6'] = single('三字经', '三字经全文')
    targets['pri-ch-7'] = rime_book()

    targets['jun-ch-11'] = walk_book('世说新语', [
        '德行', '言语', '政事', '文学', '方正', '雅量', '识鉴', '赏誉', '品藻',
        '规箴', '捷悟', '夙惠', '豪爽', '容止', '自新', '企羡', '伤逝', '栖逸',
        '贤媛', '术解', '巧蓺', '宠礼', '任诞', '简傲', '排调', '轻诋', '假谲',
        '黜免', '俭啬', '汰侈', '忿狷', '谗险', '尤悔', '纰漏', '惑溺', '仇隙',
    ])
    targets['jun-ch-12'] = walk_book('浮生六记', ['闺房记乐', '闲情记趣', '坎坷记愁', '浪游记快'])
    targets['jun-ch-13'] = novel_chapters('镜花缘')
    targets['jun-ch-14'] = novel_chapters('老残游记')
    targets['jun-ch-15'] = novel_chapters('封神演义')

    targets['sen-ch-8'] = mencius([
        '梁惠王章句上', '梁惠王章句下', '公孙丑章句上', '公孙丑章句下',
        '滕文公章句上', '滕文公章句下', '离娄章句上', '离娄章句下',
        '万章章句上', '万章章句下', '告子章句上', '告子章句下',
        '尽心章句上', '尽心章句下',
    ])

    targets['sen-hi-2'] = walk_book('三国志', [
        '武帝纪', '文帝纪', '先主传', '诸葛亮传', '关张马黄赵传', '周瑜鲁肃吕蒙传',
    ])
    targets['sen-ge-2'] = walk_book('徐霞客游记', [
        '游天台山日记', '游雁宕山日记', '游黄山日记', '游庐山日记',
        '游黄山日记后', '闽游日记前', '闽游日记后', '楚游日记一',
    ])
    targets['jun-ma-2'] = walk_book('九章算术', [
        '序', '卷一', '卷二', '卷三', '卷四', '卷五', '卷六', '卷七', '卷八', '卷九', '卷十',
    ])
    targets['jun-chm-2'] = walk_book('天工开物', [
        '乃粒', '乃服', '彰施', '粹精', '作咸', '甘嗜',
        '陶埏', '冶铸', '舟车', '锤锻', '燔石', '膏液', '杀青',
        '五金', '佳兵', '丹青', '曲蘖', '珠玉',
    ])

    targets['jun-ch-10'] = novel_chapters('三国演义')
    targets['jun-ch-9'] = novel_chapters('水浒传')
    targets['sen-ch-3'] = novel_chapters('红楼梦')
    targets['jun-ch-8'] = novel_chapters('儒林外史')

    targets['jun-ch-7'] = liaozhai_selected([
        '促织', '狼', '山市', '劳山道士', '聂小倩', '画皮', '婴宁',
        '席方平', '香玉', '司文郎', '连城', '红玉',
    ])

    meta = {}
    for book_id, chapters in targets.items():
        if not chapters:
            print('跳过（无内容）', book_id)
            continue
        titles = write_book(book_id, chapters)
        meta[book_id] = titles
        print(book_id, len(titles), '章')

    body = json.dumps(meta, ensure_ascii=False, indent=0)
    with open(META, 'w') as fh:
        fh.write('// 由 scripts/books/build_texts.py 生成，勿手改。\n')
        fh.write('export const BOOK_CHAPTERS: Record<string, string[]> = ')
        fh.write(body)
        fh.write(';\n')


if __name__ == '__main__':
    main()
