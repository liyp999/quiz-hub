"""用 ECDICT（MIT 许可，skywind3000/ECDICT）生成英语词汇题。

用法：python3 import_english.py
输入：data/raw/ecdict.csv
输出：out/english.json
"""
import csv, json, os, random, re, sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'raw', 'ecdict.csv')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

POS = ['n.', 'vt.', 'vi.', 'v.', 'a.', 'ad.', 'adv.', 'adj.', 'prep.', 'pron.', 'conj.',
       'art.', 'num.', 'int.', 'aux.', 'abbr.', 'pl.']

# 每个等级的题量、知识点、年级分布
LEVELS = [
    {'key': 'primary', 'tags': ['zk'], 'stage': 'primary', 'subject': 'english',
     'topic': 'pri-en-word', 'grades': ['p3', 'p4', 'p5', 'p6'], 'count': 160, 'rank': 'asc'},
    {'key': 'junior', 'tags': ['zk'], 'stage': 'junior', 'subject': 'english',
     'topic': 'jun-en-word', 'grades': ['j7', 'j8', 'j9'], 'count': 180, 'rank': 'desc'},
    {'key': 'senior', 'tags': ['gk'], 'stage': 'senior', 'subject': 'english',
     'topic': 'sen-en-word', 'grades': ['s1', 's2', 's3'], 'count': 210, 'rank': 'asc'},
    {'key': 'cet4', 'tags': ['cet4'], 'stage': 'college', 'subject': 'college-english',
     'topic': 'col-en-cet4', 'grades': ['cet4'], 'count': 220},
    {'key': 'cet6', 'tags': ['cet6'], 'stage': 'college', 'subject': 'college-english',
     'topic': 'col-en-cet6', 'grades': ['cet6'], 'rank': 'desc', 'count': 120},
    {'key': 'ielts', 'tags': ['ielts'], 'stage': 'college', 'subject': 'college-english',
     'topic': 'col-en-ielts', 'grades': ['ielts'], 'rank': 'desc', 'count': 70},
    {'key': 'toefl', 'tags': ['toefl'], 'stage': 'college', 'subject': 'college-english',
     'topic': 'col-en-toefl', 'grades': ['toefl'], 'rank': 'desc', 'count': 70},
    {'key': 'ky', 'tags': ['ky'], 'stage': 'college', 'subject': 'kaoyan-english',
     'topic': 'ky-en-word', 'grades': ['ky'], 'rank': 'desc', 'count': 120},
]

CJK = re.compile(r'[\u4e00-\u9fff]')


def norm_gloss(text):
    text = text.replace('\\r', ' ').replace('\\n', '\n')
    line = text.split('\n')[0].strip()
    for p in POS:
        if line.startswith(p):
            line = line[len(p):].strip()
    parts = [x.strip() for x in re.split(r'[,，；;]', line) if x.strip()]
    parts = [x for x in parts if CJK.search(x) and not x.startswith('[')]
    if not parts:
        return ''
    keep = parts[:2]
    g = '、'.join(keep)
    g = re.sub(r'\([^)]*\)', '', g)
    g = re.sub(r'（[^）]*）', '', g)
    g = re.sub(r'\s+', '', g)
    g = g.strip('、 ')
    if not (2 <= len(g) <= 16):
        return ''
    return g


def load_words():
    pool = defaultdict(list)
    with open(RAW, newline='', encoding='utf-8') as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            word = (row.get('word') or '').strip().lower()
            if not re.fullmatch(r"[a-z][a-z' -]{2,24}", word):
                continue
            gloss = norm_gloss(row.get('translation') or '')
            if not gloss:
                continue
            tags = set((row.get('tag') or '').split())
            try:
                frq = int(row.get('frq') or 0)
            except ValueError:
                frq = 0
            ph = (row.get('phonetic') or '').strip()
            for lv in LEVELS:
                if tags & set(lv['tags']):
                    pool[lv['key']].append({'word': word, 'gloss': gloss, 'frq': frq, 'phonetic': ph})
    return pool


def main():
    rng = random.Random(20261123)
    pool = load_words()

    # 同一 gloss 只能对应一个单词，避免选项歧义
    gloss_owner = {}
    for key, items in pool.items():
        for it in items:
            gloss_owner.setdefault(it['gloss'], set()).add(it['word'])

    questions = []
    stats = Counter()

    for lv in LEVELS:
        items = pool[lv['key']]
        # 去掉同词性重复与歧义项
        uniq = {}
        for it in items:
            if len(gloss_owner[it['gloss']]) == 1:
                uniq.setdefault(it['word'], it)
        items = list(uniq.values())
        if lv.get('rank') == 'asc':
            items.sort(key=lambda x: x['frq'] or 999999)
        elif lv.get('rank') == 'desc':
            items.sort(key=lambda x: -(x['frq'] or 0))
        else:
            items.sort(key=lambda x: x['frq'] or 999999)

        need = lv['count']
        take = min(need, len(items))
        picked = items[:take]
        grades = lv['grades']
        words_all = [it['word'] for it in items]
        glosses_all = [it['gloss'] for it in items]

        for idx, it in enumerate(picked):
            grade = grades[idx % len(grades)]
            stats[grade] += 1
            # 干扰项：同池的其它释义 / 单词
            distract_gloss = [g for g in rng.sample(glosses_all, min(12, len(glosses_all))) if g != it['gloss']][:3]
            distract_word = [w for w in rng.sample(words_all, min(12, len(words_all))) if w != it['word']][:3]
            if len(distract_gloss) < 3 or len(distract_word) < 3:
                continue

            # 干扰项贴近正确项：释义长度相近、单词首字母相近
            gl = it['gloss']
            cand_g = sorted([g for g in glosses_all if g != gl], key=lambda g: abs(len(g) - len(gl)))[:40]
            distract_gloss = rng.sample(cand_g, 3) if len(cand_g) >= 3 else distract_gloss
            same_init = [w for w in words_all if w != it['word'] and w[0] == it['word'][0]
                         and abs(len(w) - len(it['word'])) <= 3]
            cand_w = same_init if len(same_init) >= 3 else [w for w in words_all if w != it['word']]
            cand_w = sorted(cand_w, key=lambda w: abs(len(w) - len(it['word'])))[:40]
            distract_word = rng.sample(cand_w, 3) if len(cand_w) >= 3 else distract_word

            # A：英译中
            opts = [it['gloss']] + distract_gloss
            rng.shuffle(opts)
            questions.append({
                'stage': lv['stage'], 'subject': lv['subject'], 'grade': grade,
                'topic': lv['topic'],
                'stem': '单词 “%s” 的中文意思是？' % it['word'],
                'options': opts, 'answer': opts.index(it['gloss']),
                'explanation': '%s /%s/ 意为「%s」。' % (it['word'], it['phonetic'] or '', it['gloss']),
                'level': '基础' if it['frq'] and it['frq'] < 2000 else '进阶',
                'source': 'ECDICT（MIT）',
            })

            # B：中译英（隔一个取一个，控制总量）
            if idx % 2 == 0:
                opts = [it['word']] + distract_word
                rng.shuffle(opts)
                questions.append({
                    'stage': lv['stage'], 'subject': lv['subject'], 'grade': grade,
                    'topic': lv['topic'],
                    'stem': '下列哪个单词的意思是「%s」？' % it['gloss'],
                    'options': opts, 'answer': opts.index(it['word']),
                    'explanation': '「%s」对应英文 %s，读音 /%s/。' % (it['gloss'], it['word'], it['phonetic'] or ''),
                    'level': '基础' if it['frq'] and it['frq'] < 2000 else '进阶',
                    'source': 'ECDICT（MIT）',
                })

    with open(os.path.join(OUT, 'english.json'), 'w') as fh:
        json.dump(questions, fh, ensure_ascii=False)
    print('english', len(questions), dict(stats))


if __name__ == '__main__':
    main()
