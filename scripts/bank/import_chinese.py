"""用 chinese-xinhua（MIT 许可）生成语文成语与汉字读音题。

用法：python3 import_chinese.py
输入：data/raw/xinhua/idiom.json、word.json
输出：out/chinese_xh.json
"""
import json, os, random, re, sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'raw', 'xinhua')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)


def clean(text):
    s = str(text or '').strip()
    s = s.replace('\u3000', ' ')
    s = re.sub(r'\s+', '', s)
    return s


def load_idioms():
    path = os.path.join(RAW, 'idiom.json')
    data = json.load(open(path)) if os.path.exists(path) else []
    out = []
    for it in data:
        w = clean(it.get('word'))
        ex = clean(it.get('explanation'))
        if re.fullmatch(r'[\u4e00-\u9fff]{3,4}', w) and 6 <= len(ex) <= 34:
            if (it.get('example') or '无') == '无':
                continue
            if any(c in ex for c in '（(）)'):
                ex = re.sub(r'[（(][^）)]*[）)]', '', ex)
            ex = re.sub(r'[“”"\'’‘]', '', ex)
            ex = re.sub(r'[。；;]+$', '。', ex)
            ex = ex.replace('。。', '。')
            parts = [x for x in re.split(r'。', ex) if x and len(x) > 3 and not x.startswith('同')]
            ex = '。'.join(parts)
            if ex and not ex.endswith('。'):
                ex += '。'
            ex = ex.replace('◇', '').replace('◆', '')
            out.append({'word': w, 'expl': ex})
    # 同一释义只留一个成语
    uniq, seen = [], set()
    for it in out:
        if it['expl'] in seen:
            continue
        seen.add(it['expl'])
        uniq.append(it)
    return uniq


def load_chars():
    path = os.path.join(RAW, 'word.json')
    data = json.load(open(path)) if os.path.exists(path) else []
    out = []
    for it in data:
        w = clean(it.get('word'))
        py = (it.get('pinyin') or '').strip()
        strokes = it.get('strokes') or '0'
        if len(w) != 1 or not re.fullmatch(r'[\u4e00-\u9fff]', w):
            continue
        if not py or not re.fullmatch(r"[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüêɑ ]{1,12}", py):
            continue
        try:
            st = int(strokes)
        except ValueError:
            st = 0
        if st and st > 12:
            continue
        out.append({'word': w, 'pinyin': py})
    return out


def corpus_freq():
    from collections import Counter
    cnt = Counter()
    for name in ('idiom.json',):
        path = os.path.join(RAW, name)
        if os.path.exists(path):
            for it in json.load(open(path)):
                for ch in clean(it.get('word')):
                    cnt[ch] += 3
    ppath = os.path.join(HERE, 'data', 'raw', 'poetry')
    for name in ('tang300.json', 'song300.json'):
        path = os.path.join(ppath, name)
        if os.path.exists(path):
            for po in json.load(open(path)):
                for line in po.get('paragraphs') or []:
                    for ch in line:
                        if '\u4e00' <= ch <= '\u9fff':
                            cnt[ch] += 1
    return cnt


def main():
    rng = random.Random(20261123)
    freq = corpus_freq()
    idioms = load_idioms()
    chars = load_chars()

    # 常见度排序：只保留语料中出现较多的字与成语
    chars = [c for c in chars if freq.get(c['word'], 0) >= 4]
    chars.sort(key=lambda c: -freq.get(c['word'], 0))
    idioms = [it for it in idioms if all(freq.get(ch, 0) >= 1 for ch in it['word'])]
    idioms.sort(key=lambda it: -min(len(it['word']) == 4, freq.get(it['word'][0], 0)))
    questions = []
    stats = Counter()

    # 成语：分小学（知名常用）与初中
    primary_idioms = idioms[:80]
    junior_idioms = idioms[80:340]
    pool_words = [it['word'] for it in idioms]
    pool_expl = [it['expl'] for it in idioms]

    for group, stage, grades, n in (
        (primary_idioms, 'primary', ['p4', 'p5', 'p6'], 60),
        (junior_idioms, 'junior', ['j7', 'j8', 'j9'], 240),
    ):
        topic = 'pri-ch-pinyin' if stage == 'primary' else 'jun-ch-zici'
        for idx, it in enumerate(group[:n]):
            grade = grades[idx % len(grades)]
            # A 释义 → 成语
            cand = [w for w in pool_words if w != it['word'] and abs(len(w) - len(it['word'])) <= 1]
            cand = rng.sample(cand, 40) if len(cand) >= 40 else cand
            if len(cand) >= 3:
                opts = [it['word']] + rng.sample(cand, 3)
                rng.shuffle(opts)
                questions.append({
                    'stage': stage, 'subject': 'chinese', 'grade': grade, 'topic': topic,
                    'stem': '「%s」说的是哪个成语？' % it['expl'],
                    'options': opts, 'answer': opts.index(it['word']),
                    'explanation': '%s：%s' % (it['word'], it['expl']),
                    'level': '基础' if stage == 'primary' else '进阶',
                    'source': 'chinese-xinhua（MIT）',
                })
                stats[stage] += 1
            # B 成语 → 释义
            if idx % 2 == 0:
                cand = [e for e in pool_expl if e != it['expl'] and abs(len(e) - len(it['expl'])) <= 6]
                cand = rng.sample(cand, 40) if len(cand) >= 40 else cand
                if len(cand) >= 3:
                    opts = [it['expl']] + rng.sample(cand, 3)
                    rng.shuffle(opts)
                    questions.append({
                        'stage': stage, 'subject': 'chinese', 'grade': grade, 'topic': topic,
                        'stem': '成语「%s」的意思是？' % it['word'],
                        'options': opts, 'answer': opts.index(it['expl']),
                        'explanation': '%s：%s' % (it['word'], it['expl']),
                        'level': '基础' if stage == 'primary' else '进阶',
                        'source': 'chinese-xinhua（MIT）',
                    })
                    stats[stage] += 1

    # 汉字读音（小学低年级）
    rng.shuffle(chars)
    py_pool = [c['pinyin'] for c in chars]
    picked = chars[:220]
    for idx, c in enumerate(picked):
        grade = ['p1', 'p2', 'p3'][idx % 3]
        cand = [p for p in py_pool if p != c['pinyin'] and len(p) <= len(c['pinyin']) + 2]
        cand = rng.sample(cand, 40) if len(cand) >= 40 else cand
        if len(cand) < 3:
            continue
        opts = [c['pinyin']] + rng.sample(cand, 3)
        rng.shuffle(opts)
        questions.append({
            'stage': 'primary', 'subject': 'chinese', 'grade': grade, 'topic': 'pri-ch-pinyin',
            'stem': '汉字「%s」的正确读音是？' % c['word'],
            'options': opts, 'answer': opts.index(c['pinyin']),
            'explanation': '「%s」读作 %s。' % (c['word'], c['pinyin']),
            'level': '基础', 'source': 'chinese-xinhua（MIT）',
        })
        stats['pinyin'] += 1

    with open(os.path.join(OUT, 'chinese_xh.json'), 'w') as fh:
        json.dump(questions, fh, ensure_ascii=False)
    print('chinese_xinhua', len(questions), dict(stats))


if __name__ == '__main__':
    main()
