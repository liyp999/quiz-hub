"""合并题库：旧题库 + 外部导入 + 人工扩充，校验后输出 TS。

用法：python3 merge_bank.py <输出目录>
输出：questions-*.ts 六个文件 + stats.json
"""
import json, os, re, sys, unicodedata
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
TAX = json.load(open(os.path.join(HERE, 'tax.json')))

VALID = {}
for st in TAX['stages']:
    for sub in st['subjects']:
        for gid in sub['grades']:
            VALID[(st['id'], sub['id'], gid)] = True
TOPICS = TAX['topics']

STAGE_PREFIX = {'preschool': 'pre', 'primary': 'pri', 'junior': 'jun', 'senior': 'sen', 'college': 'col', 'career': 'car'}
STAGE_FILE = {'preschool': 'preschool', 'primary': 'primary', 'junior': 'junior',
              'senior': 'senior', 'college': 'college', 'career': 'career'}
STAGE_EXPORT = {'preschool': 'PRESCHOOL_QUESTIONS', 'primary': 'PRIMARY_QUESTIONS',
                'junior': 'JUNIOR_QUESTIONS', 'senior': 'SENIOR_QUESTIONS',
                'college': 'COLLEGE_QUESTIONS', 'career': 'CAREER_QUESTIONS'}


def norm_key(s):
    s = unicodedata.normalize('NFKC', str(s))
    return re.sub(r'[\s，。？、（）()？！：；,\.\?!:;"\'“”‘’《》—\-~·]', '', s).lower()


# 旧题库中已确认的错标/缺上下文题：修正或剔除
REPAIR = {
    'pri-111': ('chinese', 'pri-ch-gushi', 'p4'),
    'jun-033': ('chinese', 'jun-ch-shiwen', 'j7'),
    'sen-006': ('chinese', 'sen-ch-wenyan', 's1'),
    'sen-028': ('chinese', 'sen-ch-wenyan', 's1'),
}
DROP_IDS = {'sen-029'}


def main():
    files = ['old.json', 'tal.json', 'english.json', 'poetry.json', 'chinese_xh.json',
             'exam.json', 'gaokao.json', 'facts_a.json', 'facts_b.json', 'facts_c.json', 'calc.json', 'calc2.json', 'facts_d.json']
    items = []
    for f in files:
        p = os.path.join(OUT, f) if f != 'old.json' else os.path.join(OUT, 'old.json')
        if os.path.exists(p):
            items.extend(json.load(open(p)))

    seen = set()
    kept, dropped = [], Counter()
    for q in items:
        if q.get('id') in DROP_IDS:
            dropped['bad_item'] += 1
            continue
        if q.get('id') in REPAIR:
            subject, topic, grade = REPAIR[q['id']]
            q['subject'], q['topic'], q['grade'] = subject, topic, grade
            q['topic'] = topic
        key = (q['stage'], q['subject'], q['grade'])
        if key not in VALID:
            dropped['taxonomy'] += 1
            continue
        if q['topic'] not in TOPICS:
            dropped['topic'] += 1
            continue
        opts = [str(o) for o in q.get('options', [])]
        if len(opts) != 4 or len(set(opts)) != 4:
            dropped['options'] += 1
            continue
        ans = q.get('answer')
        if not isinstance(ans, int) or not 0 <= ans < 4:
            dropped['answer'] += 1
            continue
        stem = str(q.get('stem', '')).strip()
        if not (6 <= len(stem) <= 400):
            dropped['stem'] += 1
            continue
        if any(len(str(o)) > 160 for o in opts):
            dropped['option_len'] += 1
            continue
        if re.search(r'\\$|\$\$|\\\\[a-zA-Z]|｛|｝', stem) or any(re.search(r'\\$|\\\\[a-zA-Z]|｛|｝', o) for o in opts):
            dropped['latex'] += 1
            continue
        k = norm_key(stem)
        if k in seen:
            dropped['dup'] += 1
            continue
        seen.add(k)
        kept.append({
            'id': q.get('id') or '',
            'stage': q['stage'], 'subject': q['subject'], 'grade': q['grade'], 'topic': q['topic'],
            'stem': stem, 'options': opts, 'answer': ans,
            'explanation': str(q.get('explanation') or '').strip(),
            'level': q.get('level') or '基础',
        })

    # 编号：保留原有 id，新增分配 {prefix}-x{n}
    counters = defaultdict(int)
    for q in kept:
        if not q['id']:
            prefix = STAGE_PREFIX[q['stage']]
            counters[prefix] += 1
            q['id'] = f'{prefix}-x{counters[prefix]:04d}'

    # 排序：学段 → 科目 → 年级 → 原顺序
    stage_order = {s['id']: i for i, s in enumerate(TAX['stages'])}
    kept.sort(key=lambda q: (stage_order[q['stage']], q['subject'], q['grade']))

    out_dir = sys.argv[1]
    if not out_dir:
        raise SystemExit('缺少输出目录参数')
    os.makedirs(out_dir, exist_ok=True)

    by_stage = defaultdict(list)
    for q in kept:
        by_stage[q['stage']].append(q)

    lines_header = '// 本文件由 scripts/bank/merge_bank.py 生成，请勿手改。\n'
    for stage, arr in by_stage.items():
        fname = 'questions-%s.ts' % STAGE_FILE[stage]
        body = ',\n'.join(json.dumps(q, ensure_ascii=False) for q in arr)
        text = (lines_header +
                "import type { IQuestion } from './types';\n\n" +
                'export const %s: IQuestion[] = [\n' % STAGE_EXPORT[stage] + body + '\n];\n')
        with open(os.path.join(out_dir, fname), 'w') as fh:
            fh.write(text)

    stats = {
        'total': len(kept),
        'dropped': dict(dropped),
        'by_stage': Counter(q['stage'] for q in kept),
        'by_subject': {'%s/%s' % (k[0], k[1]): v for k, v in Counter((q['stage'], q['subject']) for q in kept).items()},
        'by_grade': {'%s/%s/%s' % k: v for k, v in Counter((q['stage'], q['subject'], q['grade']) for q in kept).items()},
    }
    with open(os.path.join(OUT, 'stats.json'), 'w') as fh:
        json.dump(stats, fh, ensure_ascii=False, indent=1, default=dict)
    print('kept', len(kept), 'dropped', dict(dropped))
    print('by stage', dict(stats['by_stage']))
    for st_sub, n in sorted(stats['by_subject'].items()):
        st, sub = st_sub.split('/')
        print(f'  {st}/{sub}: {n}')
    size = sum(len(open(os.path.join(out_dir, f)).read()) for f in os.listdir(out_dir)
               if f.startswith('questions-'))
    print('ts size %.1f KB' % (size / 1024))


if __name__ == '__main__':
    main()
