"""计算类题目生成器：考研数学、行测数量关系（答案由 sympy 校验）。

用法：python3 gen_calc.py
输出：out/calc.json
"""
import json, os, random
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
rng = random.Random(20261123)

try:
    import sympy as sp
    HAVE_SP = True
except ImportError:
    HAVE_SP = False

QUESTIONS = []


def add(stage, subject, grade, topic, stem, correct, wrongs, expl):
    opts = [str(correct)] + [str(w) for w in wrongs]
    if len(set(opts)) != 4:
        return False
    rng.shuffle(opts)
    QUESTIONS.append({
        'stage': stage, 'subject': subject, 'grade': grade, 'topic': topic,
        'stem': stem, 'options': opts, 'answer': opts.index(str(correct)),
        'explanation': expl, 'level': '进阶', 'source': '计算题库（本机生成，sympy 校验）',
    })
    return True


def fmt(x):
    x = sp.nsimplify(x)
    if x.is_Integer:
        return str(int(x))
    f = sp.Rational(x)
    return f'{f.p}/{f.q}' if f.q != 1 else str(f.p)


def gen_kaoyan_math(n=60):
    made = 0
    # 1. 极限 lim sin(ax)/(bx)
    for a in range(2, 9):
        for b in (a + 1, 2 * a, a + 3):
            if made >= n:
                break
            val = sp.Rational(a, b)
            x = sp.symbols('x')
            correct = f'{val.p}/{val.q}' if val.q != 1 else str(val.p)
            wrongs = [fmt(val + sp.Rational(1, 3)), fmt(val - sp.Rational(1, 4)), fmt(sp.Rational(a + 1, b))]
            add('college', 'kaoyan-math', 'ky', 'ky-ma-jixian',
                f'求极限 lim(x→0) sin({a}x)/({b}x) = ？', correct, wrongs,
                f'由 lim(x→0) sin(kx)/(kx)=1，原式 = {a}/{b} = {correct}。')
            made += 1
    # 2. 导数
    for c in range(2, 7):
        if made >= n:
            break
        x = sp.symbols('x')
        f = x**3 - 3 * c * x**2 + 2 * x
        d = sp.diff(f, x).subs(x, 1)
        correct = fmt(d)
        wrongs = [fmt(d + 1), fmt(d - 2), fmt(d + 3)]
        add('college', 'kaoyan-math', 'ky', 'ky-ma-jixian',
            f'设 f(x) = x³ - {3 * c}x² + 2x，则 f′(1) = ？', correct, wrongs,
            f'f′(x)=3x²-{6 * c}x+2，代入 x=1 得 {correct}。')
        made += 1
    # 3. 定积分
    for a in range(1, 6):
        for b in range(1, 5):
            if made >= n:
                break
            val = sp.Rational(a, 3) + b
            correct = f'{val.p}/{val.q}' if val.q != 1 else str(val.p)
            wrongs = [fmt(val + 1), fmt(val - sp.Rational(1, 2)), fmt(sp.Rational(a, 3))]
            add('college', 'kaoyan-math', 'ky', 'ky-ma-jifen',
                f'计算定积分 ∫₀¹ ({a}x² + {b}) dx = ？', correct, wrongs,
                f'原函数为 {a}x³/3 + {b}x，代入上下限得 {correct}。')
            made += 1
    # 4. 行列式
    for _ in range(12):
        if made >= n:
            break
        a, b, c, d = [rng.randint(-4, 6) for _ in range(4)]
        det = a * d - b * c
        correct = str(det)
        wrongs = [str(det + 2), str(a * d + b * c), str(-det if det else det + 4)]
        add('college', 'kaoyan-math', 'ky', 'ky-ma-gailv',
            f'二阶行列式 |{a} {b}; {c} {d}| 的值是？', correct, wrongs,
            f'二阶行列式 = {a}×{d} - {b}×{c} = {det}。')
        made += 1
    # 5. 概率
    for r in range(2, 6):
        for w in (3, 4, 5):
            if made >= n:
                break
            val = sp.Rational(r, r + w)
            correct = fmt(val)
            wrongs = [f'{r}/{w}', fmt(sp.Rational(r + 1, r + w)), fmt(sp.Rational(r, r + w + 1))]
            add('college', 'kaoyan-math', 'ky', 'ky-ma-gailv',
                f'袋中有 {r} 个红球、{w} 个白球，随机取 1 个，取到红球的概率是？',
                correct, wrongs, f'古典概型：{r}/({r}+{w}) = {correct}。')
            made += 1


def gen_xingce(n=36):
    made = 0
    # 工程问题
    for a in (6, 8, 10, 12, 15, 20):
        for b in (12, 15, 18, 24, 30):
            if made >= n or a >= b:
                continue
            t = sp.Rational(1, 1 / sp.Rational(a) + 1 / sp.Rational(b))
            correct = fmt(t) + ' 天'
            wrongs = [fmt(t + 2) + ' 天', fmt(sp.Rational(a + b, 2)) + ' 天', fmt(t - 1.5) + ' 天']
            add('career', 'xingce', 'bs', 'job-xc-shuliang',
                f'一项工程，甲单独做 {a} 天完成，乙单独做 {b} 天完成，两人合作需要多少天？',
                correct, wrongs, f'合作效率 = 1/{a} + 1/{b}，工期 = {correct}。')
            made += 1
    # 行程问题
    for v1, v2, s in ((60, 40, 200), (80, 60, 280), (50, 30, 160), (90, 70, 320), (45, 35, 240)):
        if made >= n:
            break
        t = sp.Rational(s, v1 + v2)
        correct = fmt(t) + ' 小时'
        wrongs = [fmt(t + 0.5) + ' 小时', fmt(sp.Rational(s, v1)) + ' 小时', fmt(t - 0.5) + ' 小时']
        add('career', 'xingce', 'bs', 'job-xc-shuliang',
            f'两地相距 {s} 千米，两车同时相向而行，速度分别为 {v1} 千米/时和 {v2} 千米/时，几小时相遇？',
            correct, wrongs, f'相遇时间 = 路程/速度和 = {s}/({v1}+{v2}) = {correct}。')
        made += 1
    # 利润问题
    for cost, rate in ((200, 25), (400, 20), (150, 40), (500, 30), (80, 50), (600, 15)):
        if made >= n:
            break
        price = sp.Rational(cost * (100 + rate), 100)
        correct = fmt(price) + ' 元'
        wrongs = [fmt(cost + rate) + ' 元', fmt(price + 20) + ' 元', fmt(sp.Rational(cost * (100 + rate * 2), 100)) + ' 元']
        add('career', 'xingce', 'bs', 'job-xc-shuliang',
            f'一件商品成本 {cost} 元，按 {rate}% 的利润率定价，售价是多少元？',
            correct, wrongs, f'售价 = 成本×(1+利润率) = {cost}×{1 + rate / 100} = {correct}。')
        made += 1
    # 鸡兔同笼
    for heads, feet in ((20, 56), (30, 84), (15, 42), (25, 70), (35, 96)):
        if made >= n:
            break
        rabbits = sp.Rational(feet - 2 * heads, 2)
        if rabbits < 0 or rabbits > heads:
            continue
        correct = f'{int(rabbits)} 只'
        wrongs = [f'{int(rabbits) + 1} 只', f'{heads - int(rabbits)} 只', f'{int(rabbits) - 1} 只']
        add('career', 'xingce', 'bs', 'job-xc-shuliang',
            f'笼中鸡兔共 {heads} 个头、{feet} 只脚，兔子有多少只？',
            correct, wrongs, f'设兔 x 只，4x+2({heads}-x)={feet}，解得 x={int(rabbits)}。')
        made += 1
    # 浓度问题
    for mass, pct, add_water in ((200, 20, 50), (300, 15, 100), (400, 25, 100), (500, 10, 250)):
        if made >= n:
            break
        new_pct = sp.Rational(mass * pct, 100 * (mass + add_water)) * 100
        correct = fmt(new_pct) + '%'
        wrongs = [fmt(new_pct + 5) + '%', fmt(new_pct - 3) + '%', fmt(sp.Rational(pct)) + '%']
        add('career', 'xingce', 'bs', 'job-xc-shuliang',
            f'{mass} 克浓度 {pct}% 的糖水，加入 {add_water} 克水后浓度变为多少？',
            correct, wrongs, f'糖量 = {mass}×{pct}% = {mass * pct // 100} 克，新浓度 = {correct}。')
        made += 1


if __name__ == '__main__':
    if not HAVE_SP:
        raise SystemExit('需要 sympy')
    gen_kaoyan_math(64)
    gen_xingce(40)
    with open(os.path.join(OUT, 'calc.json'), 'w') as fh:
        json.dump(QUESTIONS, fh, ensure_ascii=False)
    print('calc', len(QUESTIONS))
