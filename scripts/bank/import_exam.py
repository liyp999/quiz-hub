"""把 AGIEval 高考真题（MIT 许可）导入高中题库。

用法：python3 import_exam.py
输入：data/raw/agieval/{subject}.parquet
输出：out/exam.json
"""
import json, os, random, re, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from latex_clean import latex_to_text

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'raw', 'agieval')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

# 文件 → 学科 + 年级/知识点规则
CONFIG = {
    'physics': {
        'subject': 'physics',
        'rules': [
            ('sen-ph-yundong', ['运动', '速度', '加速度', '力', '牛顿', '动能', '重力', '抛', '圆周', '机械能', '动量']),
            ('sen-ph-dianci', ['电场', '电势', '磁场', '电磁', '电容', '电流', '电阻', '电路', '感应', '洛伦兹', '安培']),
            ('sen-ph-jindai', ['光电', '原子', '核', '量子', '相对论', '波粒', '实验', '折射', '干涉', '衍射', '热']),
        ],
        'grade_hint': [('s3', ['光电', '原子核', '相对论', '量子']), ('s2', ['电磁感应', '磁场', '电容', '电路']), ('s1', ['运动', '牛顿', '力', '重力'])],
    },
    'chemistry': {
        'subject': 'chemistry',
        'rules': [
            ('sen-chm-jiegou', ['原子', '分子', '晶体', '化学键', '物质的量', '摩尔', '元素周期', '结构', '电子式']),
            ('sen-chm-fanying', ['平衡', '速率', '焓', '热化学', '电离', '水解', '反应原理', '氧化还原', '离子方程式']),
            ('sen-chm-youji', ['有机', '烃', '醇', '醛', '酯', '羧酸', '聚合物', '电解', '电池', '同分异构']),
        ],
        'grade_hint': [('s3', ['有机', '电解', '电池', '同分异构']), ('s2', ['平衡', '速率', '电离', '水解', '热化学']), ('s1', ['物质的量', '摩尔', '元素周期', '化学键', '氧化还原'])]
    },
    'biology': {
        'subject': 'biology',
        'rules': [
            ('sen-bi-xibao', ['细胞', '酶', '光合', '呼吸', 'ATP', '蛋白质', '核酸', '代谢', '跨膜']),
            ('sen-bi-yichuan', ['遗传', '基因', 'DNA', '染色体', '减数分裂', '突变', '育种', '激素', '神经', '免疫']),
            ('sen-bi-shengtai', ['生态', '种群', '群落', '能量流动', '物质循环', '环境', '工程', '发酵', '细胞工程']),
        ],
        'grade_hint': [('s3', ['生态', '种群', '群落', '工程', '发酵']), ('s2', ['遗传', '基因', '染色体', '激素', '神经', '免疫']), ('s1', ['细胞', '光合', '呼吸', '酶', 'ATP'])]
    },
    'history': {
        'subject': 'history',
        'rules': [
            ('sen-hi-zhongguo', ['中国', '秦', '汉', '唐', '宋', '明', '清', '民国', '新中国', '改革', '古代', '王朝', '变法']),
            ('sen-hi-shijie', ['世界', '欧洲', '罗马', '希腊', '英国', '美国', '法国', '苏联', '一战', '二战', '工业革命', '文艺复兴']),
        ],
        'grade_hint': [('s1', ['古代', '秦', '汉', '唐', '宋', '希腊', '罗马']), ('s2', ['近代', '民国', '一战', '二战', '工业革命', '改革']), ('s3', ['新中国', '世界格局', '全球化', '冷战'])]
    },
    'geography': {
        'subject': 'geography',
        'rules': [
            ('sen-ge-ziran', ['气候', '地形', '大气', '水循环', '洋流', '地质', '自然带', '太阳', '地球', '土壤', '植被']),
            ('sen-ge-renwen', ['人口', '城市', '农业', '工业', '交通', '产业', '城镇化', '区位', '旅游']),
        ],
        'grade_hint': [('s1', ['大气', '地球', '水循环', '洋流', '气候', '地形']), ('s2', ['人口', '城市', '农业', '工业', '交通', '区位']), ('s3', ['区域', '可持续', '产业', '整治'])]
    },
    'chinese': {
        'subject': 'chinese',
        'rules': [
            ('sen-ch-wenyan', ['文言', '实词', '虚词', '句式', '翻译', '断句', '古代', '诗', '词']),
            ('sen-ch-xiandai', ['阅读', '文章', '作者', '理解', '分析', '散文', '小说', '材料']),
            ('sen-ch-yuyan', ['成语', '病句', '标点', '衔接', '词语', '修辞', '语言', '字音', '字形']),
        ],
        'grade_hint': [('s1', ['文言', '实词', '虚词', '句式']), ('s2', ['阅读', '散文', '小说', '分析']), ('s3', ['病句', '衔接', '修辞', '语言'])]
    },
    'mathqa': {
        'subject': 'math',
        'rules': [
            ('sen-ma-s1', ['集合', '函数', '三角', '指数', '对数', '幂']),
            ('sen-ma-s2', ['数列', '向量', '立体', '空间', '直线', '圆', '不等式']),
            ('sen-ma-s3', ['导数', '圆锥', '概率', '统计', '复数', '排列', '二项']),
        ],
        'grade_hint': [],
    },
}


def cjk_tight(s):
    # 去掉中文字符之间的空格
    s = re.sub(r'([\u4e00-\u9fff，。；：、？！“”（）《》])\s+([\u4e00-\u9fff，。；：、？！“”（）《》])',
               r'\1\2', s)
    return s


def parse_query(q, subject):
    s = str(q)
    s = s.replace('\r', ' ')
    # 去掉尾部指令
    s = re.split(r'\n?\s*答案：', s)[0]
    # 拆出选项
    m = re.search(r'\s*选项：', s)
    opts_txt = ''
    if m:
        opts_txt = s[m.end():]
        stem = s[:m.start()]
    else:
        stem = s
    stem = re.sub(r'^\s*问题：', '', stem)
    stem = cjk_tight(re.sub(r'\s+', ' ', stem)).strip()
    stem = latex_to_text(stem)
    stem = re.sub(r'\(\s*\$?\s*\)\s*\$?\s*\)', '（　）', stem)
    stem = re.sub(r'（\s*）', '（　）', stem)
    stem = re.sub(r'\(\s*\)', '（　）', stem)
    stem = stem.replace('；。', '。').replace('。；', '。').replace('，。', '。')
    stem = re.sub(r'[；;、,，]+$', '。', stem)
    stem = re.sub(r'。+$', '。', stem)
    if stem and not stem.endswith(('？', '。', '（　）')):
        stem += '。'
    return stem, opts_txt


def main():
    rng = random.Random(20261123)
    questions = []
    stats = Counter()

    try:
        import pyarrow.parquet as pq
    except ImportError:
        print('缺少 pyarrow，请先 pip install pyarrow')
        return

    for key, cfg in CONFIG.items():
        path = os.path.join(RAW, key + '.parquet')
        if not os.path.exists(path):
            continue
        rows = pq.read_table(path).to_pylist()
        rng.shuffle(rows)
        for row in rows:
            stem, _ = parse_query(row['query'], key)
            if not (8 <= len(stem) <= 320):
                continue
            choices = [str(c) for c in (row.get('choices') or [])]
            if len(choices) != 4:
                continue
            opts = []
            for c in choices:
                o = re.sub(r'^\([A-D]\)\s*', '', c)
                o = cjk_tight(re.sub(r'\s+', ' ', o)).strip()
                o = latex_to_text(o).strip()
                opts.append(o)
            if len(set(opts)) != 4 or any(len(o) < 1 for o in opts):
                continue
            gold = row.get('gold') or [0]
            try:
                answer = int(gold[0])
            except (TypeError, ValueError, IndexError):
                continue
            if answer not in (0, 1, 2, 3):
                continue

            subject = cfg['subject']
            topic = None
            for t, keys in cfg['rules']:
                if any(k in stem for k in keys):
                    topic = t
                    break
            if not topic:
                topic = cfg['rules'][0][0]

            grade = None
            for gid, keys in cfg['grade_hint']:
                if any(k in stem for k in keys):
                    grade = gid
                    break
            if not grade:
                grade = ['s1', 's2', 's3'][stats[subject] % 3]

            explain = '正确选项：%s。来源：历年高考真题。' % opts[answer]
            questions.append({
                'stage': 'senior', 'subject': subject, 'grade': grade, 'topic': topic,
                'stem': stem, 'options': opts, 'answer': answer,
                'explanation': explain,
                'level': '进阶' if len(stem) < 120 else '挑战',
                'source': 'AGIEval 高考真题（MIT）',
            })
            stats[subject] += 1

    with open(os.path.join(OUT, 'exam.json'), 'w') as fh:
        json.dump(questions, fh, ensure_ascii=False)
    print('exam', len(questions), dict(stats))


if __name__ == '__main__':
    main()
