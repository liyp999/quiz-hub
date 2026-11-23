"""把 GAOKAO-Bench（2010–2022 高考真题，Apache-2.0）导入高中题库。

用法：python3 import_gaokao.py
输入：data/raw/gaokao/*.jsonl
输出：out/gaokao.json

只收「题干 + A/B/C/D 四个选项 + 单一答案」的完型选择题；带图、带阅读材料、
多选、填空的题一律跳过（缺上下文会变成废题）。
"""
import json, os, re, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from latex_clean import latex_to_text

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'raw', 'gaokao')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

# 文件前缀 → 学科；高考真题统一按高三归档，知识点靠关键词判定
FILES = {
    '2010-2022_Physics_MCQs': 'physics',
    '2010-2022_Chemistry_MCQs': 'chemistry',
    '2010-2022_Biology_MCQs': 'biology',
    '2010-2022_Math_I_MCQs': 'math',
    '2010-2022_Math_II_MCQs': 'math',
    '2010-2022_History_MCQs': 'history',
    '2010-2022_Political_Science_MCQs': 'politics',
    '2010-2022_Geography_MCQs': 'geography',
    '2010-2022_Chinese_Lang_and_Usage_MCQs': 'chinese',
    '2010-2013_English_MCQs': 'english',
}

TOPICS = {
    'physics': [
        ('sen-ph-yundong', ['运动', '速度', '加速度', '牛顿', '重力', '抛体', '圆周', '机械能', '动量', '摩擦力', '受力']),
        ('sen-ph-dianci', ['电场', '电势', '磁场', '电磁', '电容', '电阻', '电路', '感应', '洛伦兹', '安培', '变压器']),
        ('sen-ph-jindai', ['光电', '原子', '原子核', '量子', '相对论', '波粒', '折射', '干涉', '衍射', '热力学', '分子动']),
    ],
    'chemistry': [
        ('sen-chm-jiegou', ['原子', '分子', '晶体', '化学键', '物质的量', '摩尔', '元素周期', '电子式', '结构']),
        ('sen-chm-fanying', ['平衡', '速率', '焓', '热化学', '电离', '水解', '氧化还原', '离子方程式', '电解质']),
        ('sen-chm-youji', ['有机', '烃', '醇', '醛', '酯', '羧酸', '聚合物', '电解', '电池', '同分异构', '油脂']),
    ],
    'biology': [
        ('sen-bi-xibao', ['细胞', '酶', '光合', '呼吸', 'ATP', '蛋白质', '核酸', '代谢', '跨膜', '染色体']),
        ('sen-bi-yichuan', ['遗传', '基因', 'DNA', '减数分裂', '突变', '育种', '激素', '神经', '免疫', '性状']),
        ('sen-bi-shengtai', ['生态', '种群', '群落', '能量流动', '物质循环', '环境', '发酵', '细胞工程', '基因工程']),
    ],
    'history': [
        ('sen-hi-zhongguo', ['中国', '秦', '汉朝', '唐', '宋', '明朝', '清朝', '民国', '新中国', '变法', '王朝', '古代']),
        ('sen-hi-shijie', ['世界', '欧洲', '罗马', '希腊', '英国', '美国', '法国', '苏联', '一战', '二战', '工业革命', '文艺复兴', '冷战']),
    ],
    'geography': [
        ('sen-ge-ziran', ['气候', '地形', '大气', '水循环', '洋流', '地质', '自然带', '太阳', '地球', '土壤', '植被', '等高线']),
        ('sen-ge-renwen', ['人口', '城市', '农业', '工业', '交通', '产业', '城镇化', '区位', '旅游', '区域']),
    ],
    'chinese': [
        ('sen-ch-yuyan', ['成语', '病句', '标点', '衔接', '词语', '修辞', '字音', '字形', '语序']),
        ('sen-ch-wenyan', ['文言', '实词', '虚词', '句式', '翻译', '断句']),
        ('sen-ch-xiandai', ['阅读', '散文', '小说', '材料', '作者']),
    ],
    'math': [
        ('sen-ma-s1', ['集合', '函数', '三角', '指数', '对数', '幂函数']),
        ('sen-ma-s2', ['数列', '向量', '立体', '空间', '直线', '圆', '不等式', '程序框图']),
        ('sen-ma-s3', ['导数', '圆锥曲线', '椭圆', '双曲线', '抛物线', '概率', '统计', '复数', '排列', '二项']),
    ],
    'politics': [
        ('sen-po-jingji', ['经济', '价格', '汇率', '税收', '分配', '市场', '企业', '消费', '财政']),
        ('sen-po-zhengzhi', ['政治', '政府', '人大', '党', '民族', '外交', '公民', '制度', '国际']),
        ('sen-po-zhexue', ['哲学', '唯物', '辩证', '矛盾', '实践', '认识', '意识', '价值', '文化']),
    ],
    'english': [
        ('sen-en-ciku', ['word', 'mean', 'phrase', 'blank', 'underlined', 'closest']),
        ('sen-en-yufa', ['grammar', 'tense', 'verb', 'sentence', 'clause', 'voice', 'complete']),
    ],
}

FIG = re.compile(r'如图|如下图|图甲|图乙|图 1|图1|图示|下图|上图|图中所示|曲线如图')
MARK = re.compile(r'[ABCD]\s*[.．、]\s*')


def cjk_tight(s):
    return re.sub(
        r'([\u4e00-\u9fff，。；：、？！“”（）《》])\s+([\u4e00-\u9fff，。；：、？！“”（）《》])',
        r'\1\2', s)


def clean(s):
    s = str(s).replace('\r', '\n')
    s = latex_to_text(s)
    s = cjk_tight(s)
    s = re.sub(r'\s*\n\s*', ' ', s)
    s = re.sub(r'^\s*\d+[.、．]\s*', '', s)          # 题号
    s = re.sub(r'（\s*\d+\s*分\s*）', '', s)          # 分值
    s = re.sub(r'\(\s*\d+\s*分\s*\)', '', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s


def split_options(text):
    """按 A./B./C./D. 切出题干与四个选项。"""
    marks = [m for m in MARK.finditer(text) if m.group(0)[0] in 'ABCD']
    # 保留严格递增的 A→B→C→D 序列中的第一个完整序列
    seq = []
    want = 'A'
    for m in marks:
        letter = m.group(0)[0]
        if letter == want:
            seq.append(m)
            want = 'ABCD'[len(seq)] if len(seq) < 4 else 'Z'
            if len(seq) == 4:
                break
    if len(seq) != 4:
        return None, None
    stem = text[:seq[0].start()].strip()
    opts = []
    for i, m in enumerate(seq):
        end = seq[i + 1].start() if i < 3 else len(text)
        opts.append(text[m.end():end].strip(' 。．,，;；'))
    return stem, opts


def main():
    stats = Counter()
    out = []
    for fname, subject in FILES.items():
        path = os.path.join(RAW, fname + '.jsonl')
        if not os.path.exists(path):
            print('缺少', path)
            continue
        for line in open(path):
            row = json.loads(line)
            if FIG.search(str(row.get('question', ''))):
                stats['fig'] += 1
                continue
            text = clean(row.get('question', ''))
            stem, opts = split_options(text)
            if not stem or not opts:
                stats['noopts'] += 1
                continue
            if len(opts) != 4 or len(set(opts)) != 4 or min(len(o) for o in opts) < 1:
                stats['badopts'] += 1
                continue
            if any(len(o) < 2 or o.strip() in list('ABCD') for o in opts):
                stats['placeholder'] += 1
                continue
            if max(len(o) for o in opts) > 160 or not (6 <= len(stem) <= 400):
                stats['len'] += 1
                continue
            ans = row.get('answer') or []
            if len(ans) != 1 or str(ans[0]).strip() not in list('ABCD'):
                stats['multi'] += 1
                continue
            idx = 'ABCD'.index(str(ans[0]).strip())

            rules = TOPICS[subject]
            topic = next((t for t, keys in rules if any(k in stem.lower() for k in keys)), rules[0][0])
            explain = '正确答案：%s。来源：%s 年高考真题%s。' % (
                opts[idx], row.get('year', ''), row.get('category', ''))
            if not stem.endswith(('？', '。', '.', '?', '）', ')')):
                stem += '。'
            out.append({
                'stage': 'senior', 'subject': subject, 'grade': 's3', 'topic': topic,
                'stem': stem,
                'options': opts, 'answer': idx, 'explanation': explain,
                'level': '进阶' if len(stem) < 120 else '挑战',
                'source': 'GAOKAO-Bench 高考真题 2010-2022（Apache-2.0）',
            })
            stats[subject] += 1

    with open(os.path.join(OUT, 'gaokao.json'), 'w') as fh:
        json.dump(out, fh, ensure_ascii=False)
    print('gaokao', len(out), dict(stats))


if __name__ == '__main__':
    main()
