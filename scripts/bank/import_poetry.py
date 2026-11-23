"""用 chinese-poetry（MIT 许可）生成语文古诗文题。

用法：python3 import_poetry.py
输入：data/raw/poetry/tang300.json、song300.json
输出：out/poetry.json
"""
import json, os, random, re, sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import zhconv
except ImportError:  # 繁体转简体
    zhconv = None

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'raw', 'poetry')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

PRIMARY_TITLES = [
    '静夜思', '咏鹅', '春晓', '悯农', '登鹳雀楼', '望庐山瀑布', '赠汪伦', '江雪', '寻隐者不遇',
    '小池', '村居', '咏柳', '九月九日忆山东兄弟', '黄鹤楼送孟浩然之广陵', '早发白帝城', '鹿柴',
    '画', '风', '古朗月行', '江南', '敕勒歌', '长歌行', '七步诗', '芙蓉楼送辛渐', '送元二使安西',
    '别董大', '枫桥夜泊', '山行', '清明', '江南春', '乐游原', '蜂', '四时田园杂兴', '示儿',
    '题西林壁', '游园不值', '宿新市徐公店', '舟夜书所见', '望天门山', '饮湖上初晴后雨',
    '六月二十七日望湖楼醉书', '书湖阴先生壁', '泊船瓜洲', '夏日绝句', '三衢道中',
    '惠崇春江晚景', '忆江南', '独坐敬亭山', '望洞庭', '浪淘沙', '赋得古原草送别', '池上',
    '村晚', '稚子弄冰', '夜书所见', '司马光', '观书有感', '题临安邸', '己亥杂诗', '竹石',
    '石灰吟', '墨梅', '寒食', '迢迢牵牛星', '十五夜望月', '游子吟', '鸟鸣涧', '从军行',
    '秋夜将晓出篱门迎凉有感', '闻官军收河南河北', '黄鹤楼', '春夜喜雨', '早春呈水部张十八员外',
    '江畔独步寻花', '滁州西涧', '塞下曲', '渔歌子', '小儿垂钓', '所见', '牧童', '题秋江独钓图',
]


def s2s(text):
    return zhconv.convert(text, 'zh-cn') if zhconv else text


def clean_line(text):
    s = s2s(str(text)).strip()
    s = re.sub(r'\s+', '', s)
    s = re.sub(r'（[^）]*）', '', s)
    return s.strip()


def load(path, kind):
    if not os.path.exists(path):
        return []
    data = json.load(open(path))
    poems = []
    for p in data:
        title = s2s(p.get('title') or p.get('rhythmic') or '').strip()
        title = re.sub(r'\s+', ' ', title)
        author = s2s(p.get('author') or '').strip()
        author = re.sub(r'\s+', '', author)
        if not (2 <= len(author) <= 4):
            author = ''
        lines = [clean_line(x) for x in (p.get('paragraphs') or [])]
        lines = [x for x in lines if len(x) >= 4]
        if not title or not author or len(lines) < 2:
            continue
        poems.append({'title': title, 'author': author, 'lines': lines, 'kind': kind})
    return poems


def load_plain(path, kind, default_author=''):
    """诗经/楚辞：字段为 title/section/author/content，诗经无作者。"""
    if not os.path.exists(path):
        return []
    data = json.load(open(path))
    poems = []
    for p in data:
        title = s2s(p.get('title') or p.get('section') or '').strip()
        if kind == 'shijing':
            title = '·'.join(x for x in (p.get('chapter'), p.get('section'), p.get('title')) if x)
        author = s2s(p.get('author') or default_author).strip()
        lines = [clean_line(x) for x in (p.get('content') or [])]
        lines = [x for x in lines if len(x) >= 4]
        if not title or len(lines) < 2:
            continue
        poems.append({'title': title, 'author': author, 'lines': lines, 'kind': kind})
    return poems


def is_primary(poem):
    if poem['kind'] != 'tang':
        return False
    title = poem['title']
    return any(t == title or (len(t) >= 3 and t in title) for t in PRIMARY_TITLES)


def main():
    rng = random.Random(20261123)
    poems = load(os.path.join(RAW, 'tang300.json'), 'tang') + \
            load(os.path.join(RAW, 'song300.json'), 'song') + \
            load_plain(os.path.join(RAW, 'shijing.json'), 'shijing', '佚名') + \
            load_plain(os.path.join(RAW, 'chuci.json'), 'chuci', '佚名')
    if not poems:
        print('no poetry data')
        return

    lines_by_len = defaultdict(list)
    for p in poems:
        for ln in p['lines']:
            lines_by_len[len(ln)].append(ln)
    authors = sorted({p['author'] for p in poems})
    titles = sorted({p['title'] for p in poems})

    def sim_lines(target, n=40):
        pool = []
        for delta in range(0, 6):
            for L in (len(target) - delta, len(target) + delta):
                pool.extend(lines_by_len.get(L, []))
            if len(pool) >= 60:
                break
        return pool

    questions = []
    stats = Counter()

    for p in poems:
        if is_primary(p):
            stage, subject, grades, topic = 'primary', 'chinese', ['p3', 'p4', 'p5', 'p6'], 'pri-ch-gushi'
        elif p['kind'] == 'shijing':
            stage, subject, grades, topic = 'junior', 'chinese', ['j7', 'j8', 'j9'], 'jun-ch-shiwen'
        elif p['kind'] == 'chuci':
            stage, subject, grades, topic = 'senior', 'chinese', ['s1', 's2', 's3'], 'sen-ch-wenyan'
        elif p['kind'] == 'tang':
            stage, subject, grades, topic = 'junior', 'chinese', ['j7', 'j8', 'j9'], 'jun-ch-shiwen'
        else:
            stage, subject, grades, topic = 'senior', 'chinese', ['s1', 's2', 's3'], 'sen-ch-wenyan'

        grade = grades[rng.randrange(len(grades))]
        base = {'stage': stage, 'subject': subject, 'grade': grade, 'topic': topic,
                'source': 'chinese-poetry（MIT）', 'level': '基础' if stage == 'primary' else '进阶'}

        # 1. 名句接续
        for i in range(len(p['lines']) - 1):
            cur, nxt = p['lines'][i], p['lines'][i + 1]
            if len(cur) < 5 or len(nxt) < 5:
                continue
            cand = [x for x in sim_lines(nxt) if x != nxt and x != cur]
            cand = [x for x in cand if x not in p['lines']]
            if len(cand) < 3:
                continue
            distract = rng.sample(cand, 3)
            opts = [nxt] + distract
            rng.shuffle(opts)
            if len(set(opts)) != 4:
                continue
            q = dict(base)
            q.update({
                'stem': '“%s”的下一句是？' % cur,
                'options': opts, 'answer': opts.index(nxt),
                'explanation': '出自%s《%s》：%s，%s。' % (
                    p['author'], p['title'], cur, nxt),
            })
            questions.append(q)
            stats[grade] += 1
            break  # 每首只出一题接续，避免同一首诗刷题

        # 2. 作者
        if p['author'] == '佚名':
            continue
        other_authors = [a for a in authors if a != p['author']]
        distract = rng.sample(other_authors, 3) if len(other_authors) >= 3 else []
        if len(distract) == 3:
            opts = [p['author']] + distract
            rng.shuffle(opts)
            q = dict(base)
            q.update({
                'stem': '《%s》的作者是？' % p['title'],
                'options': opts, 'answer': opts.index(p['author']),
                'explanation': '《%s》为%s所作，名句：“%s”。' % (
                    p['title'], p['author'], p['lines'][0]),
            })
            questions.append(q)
            stats[grade] += 1

    # 控制各学段题量
    cap = {'primary': 180, 'junior': 430, 'senior': 430}
    by_stage = {}
    for q in questions:
        by_stage.setdefault(q['stage'], []).append(q)
    final = []
    for st, items in by_stage.items():
        rng.shuffle(items)
        final.extend(items[:cap.get(st, 300)])
    questions = final

    with open(os.path.join(OUT, 'poetry.json'), 'w') as fh:
        json.dump(questions, fh, ensure_ascii=False)
    print('poetry', len(questions), dict(stats))


if __name__ == '__main__':
    main()
