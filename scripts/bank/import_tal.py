"""把 TAL-SCQ5K-CN（好未来，MIT 许可）导入题库结构。

用法：python3 import_tal.py
输入：data/raw/tal/cn-train.jsonl、cn-test.jsonl
输出：out/tal.json
"""
import json, os, re, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from latex_clean import latex_to_text

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'raw', 'tal')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

GRADE_PATTERNS = [
    ('p1', r'一年级'), ('p2', r'二年级'), ('p3', r'三年级'), ('p4', r'四年级'),
    ('p5', r'五年级'), ('p6', r'六年级'),
    ('j7', r'初一|七年级'), ('j8', r'初二|八年级'), ('j9', r'初三|九年级'),
    ('s1', r'高一'), ('s2', r'高二'), ('s3', r'高三'),
]

ROUTE_HINTS = [
    ('s3', ['导数', '圆锥曲线', '复数', '排列组合', '二项式', '概率统计', '统计']),
    ('s2', ['数列', '向量', '立体几何', '空间', '不等式', '直线与圆']),
    ('s1', ['集合', '函数', '三角', '对数', '指数', '幂函数']),
]

CAP = {'p1': 90, 'p2': 60, 'p3': 180, 'p4': 240, 'p5': 240, 'p6': 240,
       'j7': 240, 'j8': 240, 'j9': 90, 's1': 255, 's2': 255, 's3': 255}


def norm_text(s):
    s = re.sub(r'\s+', ' ', s).strip()
    s = s.replace('．', '。')
    s = re.sub(r'。\s*。', '。', s)
    s = re.sub(r'^\s*\d+\s*[\\.、]\s*', '', s)
    s = re.sub(r'^\s*【[^】]*】\s*', '', s)
    s = re.sub(r'\(\s*\)|（\s*）', '（　）', s)
    s = re.sub(r'^[，。、；：]+', '', s)
    return s.strip()


def norm_stem(s):
    s = norm_text(latex_to_text(s))
    if s and not s.endswith(('。', '？', '！', '）')):
        s += '。'
    return s


def norm_option(s):
    s = norm_text(latex_to_text(s))
    return s.strip('。 ')


def pick_grade(rec):
    hay = ' '.join(rec.get('competition_source_list') or []) + ' ' + \
          ' '.join(rec.get('knowledge_point_routes') or [])
    for gid, pat in GRADE_PATTERNS:
        if re.search(pat, hay):
            return gid
    for gid, keys in ROUTE_HINTS:
        if any(k in hay for k in keys):
            return gid
    return None


def main():
    rows = []
    for name in ('cn-train.jsonl', 'cn-test.jsonl'):
        path = os.path.join(RAW, name)
        if not os.path.exists(path):
            continue
        with open(path) as fh:
            for line in fh:
                line = line.strip()
                if line:
                    rows.append(json.loads(line))

    import random
    random.Random(20261123).shuffle(rows)
    miss = Counter()
    seen = set()
    by_grade = {}
    FIGURE = re.compile(r'如图|下图|图中|右图|左图|上图|图所示|如图所示|图形|示意图')

    for rec in rows:
        if rec.get('qtype') != 'single_choice':
            miss['qtype'] += 1
            continue
        opts_raw = rec.get('answer_option_list') or []
        if len(opts_raw) != 4:
            miss['option_count'] += 1
            continue
        opts, letters = [], []
        for item in opts_raw:
            node = item[0] if isinstance(item, list) else item
            opts.append(norm_option(node.get('content', '')))
            letters.append((node.get('aoVal') or '').strip().upper())
        if len(set(opts)) != 4 or any(len(o) == 0 for o in opts):
            miss['option_dup'] += 1
            continue
        if any(re.search(r'以上都|以上均|都不对|None of the above', o) for o in opts):
            miss['option_none'] += 1
            continue

        stem = norm_stem(rec.get('problem', ''))
        if len(stem) < 8:
            miss['stem_short'] += 1
            continue
        if FIGURE.search(stem):
            miss['stem_figure'] += 1
            continue

        grade = pick_grade(rec)
        if not grade:
            miss['no_grade'] += 1
            continue

        ans = (rec.get('answer_value') or '').strip().upper()
        if ans not in letters:
            miss['answer'] += 1
            continue
        answer = letters.index(ans)

        analysis = norm_text(latex_to_text(' '.join(rec.get('answer_analysis') or [])))
        if len(analysis) < 4:
            analysis = '按题目条件逐步计算，可得出正确选项。'
        if len(analysis) > 220:
            analysis = analysis[:218] + '…'

        key = re.sub(r'[\s，。？、（）()？！：；,\.\?!:;"\'“”‘’《》—\-]', '', stem).lower()
        if key in seen:
            miss['dup'] += 1
            continue

        topic = f'pri-ma-{grade}' if grade.startswith('p') else (
            f'jun-ma-{grade}' if grade.startswith('j') else f'sen-ma-{grade}')
        stage = 'primary' if grade.startswith('p') else ('junior' if grade.startswith('j') else 'senior')

        if len(by_grade.get(grade, [])) >= CAP[grade]:
            miss['cap'] += 1
            continue
        seen.add(key)
        diff = int(rec.get('difficulty') or 0)
        level = '基础' if diff <= 1 else ('进阶' if diff <= 2 else '挑战')

        by_grade.setdefault(grade, []).append({
            'stage': stage,
            'subject': 'math',
            'grade': grade,
            'topic': topic,
            'stem': stem,
            'options': opts,
            'answer': answer,
            'explanation': analysis,
            'level': level,
            'source': 'TAL-SCQ5K-CN（好未来，MIT）',
        })

    out = [q for g in sorted(by_grade) for q in by_grade[g]]
    with open(os.path.join(OUT, 'tal.json'), 'w') as fh:
        json.dump(out, fh, ensure_ascii=False)
    print('raw=%d usable=%d' % (len(rows), len(out)))
    print('miss', dict(miss))
    print('by grade', dict(Counter(q['grade'] for q in out)))


if __name__ == '__main__':
    main()
