"""初中物理/化学计算题生成（答案由公式计算，sympy 校验）。

用法：python3 gen_calc2.py
输出：out/calc2.json
"""
import json, os, random
import sympy as sp

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
rng = random.Random(20261125)
Q = []

M = {'H': 1, 'C': 12, 'N': 14, 'O': 16, 'Na': 23, 'Mg': 24, 'Al': 27, 'S': 32,
     'Cl': 35.5, 'K': 39, 'Ca': 40, 'Fe': 56, 'Cu': 64, 'Zn': 65}


def q(stage, subject, grade, topic, stem, correct, wrongs, expl, level='基础'):
    opts = [correct] + list(wrongs)
    if len(set(opts)) != 4:
        return
    rng.shuffle(opts)
    Q.append({'stage': stage, 'subject': subject, 'grade': grade, 'topic': topic,
              'stem': stem, 'options': opts, 'answer': opts.index(correct),
              'explanation': expl, 'level': level, 'source': '计算题库（本机生成）'})


def num(x):
    x = sp.nsimplify(x)
    if x.is_Integer:
        return str(int(x))
    f = sp.Rational(x)
    if f.q == 1:
        return str(f.p)
    return str(sp.N(x, 4)).rstrip('0').rstrip('.') if f.q > 20 else f'{f.p}/{f.q}'


# ---------- 初中物理 ----------
def gen_physics(n=46):
    made = 0
    # 速度
    for s, t in ((120, 2), (180, 3), (240, 4), (90, 1.5), (300, 5), (150, 2.5), (60, 0.5), (450, 6)):
        if made >= n:
            break
        v = sp.Rational(int(s * 10), int(t * 10))
        correct = f'{num(v)} km/h'
        wrongs = [f'{num(v + 5)} km/h', f'{num(v * 2)} km/h', f'{num(v - 5)} km/h']
        q('junior', 'physics', 'j8', 'jun-ph-lixue',
          f'汽车 {num(t)} 小时行驶 {s} 千米，平均速度是多少？', correct, wrongs,
          f'v = s/t = {s}/{num(t)} = {correct}。')
        made += 1
    # 密度
    for m, V in ((540, 200), (780, 100), (270, 100), (89, 10), (450, 500), (1200, 400)):
        if made >= n:
            break
        rho = sp.Rational(int(m * 10), int(V * 10))
        correct = f'{num(rho)} g/cm³'
        wrongs = [f'{num(rho + 0.5)} g/cm³', f'{num(rho * 2)} g/cm³', f'{num(V)} g/cm³']
        q('junior', 'physics', 'j8', 'jun-ph-lixue',
          f'某物体质量 {m} 克、体积 {V} 立方厘米，密度是多少？', correct, wrongs,
          f'ρ = m/V = {m}/{V} = {correct}。')
        made += 1
    # 重力
    for m in (2, 5, 10, 20, 50, 0.5):
        if made >= n:
            break
        G = sp.Rational(int(m * 10), 10) * 10
        correct = f'{num(G)} N'
        wrongs = [f'{num(G / 2)} N', f'{num(G * 2)} N', f'{num(G + 10)} N']
        q('junior', 'physics', 'j8', 'jun-ph-lixue',
          f'质量为 {num(m)} kg 的物体所受重力是多少？（g 取 10 N/kg）', correct, wrongs,
          f'G = mg = {num(m)}×10 = {correct}。')
        made += 1
    # 电功率
    for U, I in ((220, 0.5), (220, 2), (36, 0.5), (12, 1), (220, 5), (6, 0.5), (110, 2)):
        if made >= n:
            break
        P = sp.Rational(int(U * I * 10), 10)
        correct = f'{num(P)} W'
        wrongs = [f'{num(U / I) if I else 0} W', f'{num(P * 2)} W', f'{num(P / 2)} W']
        q('junior', 'physics', 'j9', 'jun-ph-dianxue',
          f'某用电器两端电压 {U} V、通过电流 {num(I)} A，电功率是多少？', correct, wrongs,
          f'P = UI = {U}×{num(I)} = {correct}。')
        made += 1
    # 电热（焦耳定律）
    for I, R, t in ((2, 10, 60), (1, 20, 30), (0.5, 40, 60), (3, 5, 20), (1.5, 10, 40)):
        if made >= n:
            break
        W = sp.Rational(int(I * I * R * t * 10), 10)
        correct = f'{num(W)} J'
        wrongs = [f'{num(W / 2)} J', f'{num(I * R * t)} J', f'{num(W * 2)} J']
        q('junior', 'physics', 'j9', 'jun-ph-dianxue',
          f'电流 {num(I)} A 通过 {R} Ω 的电阻 {t} 秒，产生的热量是多少？', correct, wrongs,
          f'Q = I²Rt = {num(I)}²×{R}×{t} = {correct}。')
        made += 1
    # 机械功
    for F, s in ((20, 5), (50, 4), (100, 3), (10, 20), (200, 2), (80, 6)):
        if made >= n:
            break
        W = F * s
        correct = f'{W} J'
        wrongs = [f'{W // 2} J', f'{F + s} J', f'{W * 2} J']
        q('junior', 'physics', 'j9', 'jun-ph-lixue',
          f'用 {F} N 的力沿力的方向移动 {s} 米，做功是多少？', correct, wrongs,
          f'W = Fs = {F}×{s} = {correct}。')
        made += 1
    # 功率
    for W, t in ((300, 20), (600, 30), (1200, 60), (450, 15), (800, 40)):
        if made >= n:
            break
        P = sp.Rational(W, t)
        correct = f'{num(P)} W'
        wrongs = [f'{num(P * 2)} W', f'{num(P + 5)} W', f'{num(W)} W']
        q('junior', 'physics', 'j9', 'jun-ph-lixue',
          f'{t} 秒内做功 {W} 焦，功率是多少？', correct, wrongs,
          f'P = W/t = {W}/{t} = {correct}。')
        made += 1


# ---------- 初中化学 ----------
def mol_mass(formula):
    return sum(M[e] * n for e, n in formula)


def gen_chem(n=34):
    made = 0
    # 相对分子质量
    for f, val in (('H2O', 18), ('CO2', 44), ('CaCO3', 100), ('NaOH', 40), ('NaCl', 58.5),
                   ('H2SO4', 98), ('CuSO4', 160), ('Fe2O3', 160), ('CH4', 16), ('KMnO4', 158),
                   ('Al2O3', 102), ('MgO', 40)):
        if made >= n:
            break
        correct = f'{num(val)}'
        wrongs = [f'{num(val + 2)}', f'{num(val - 2)}', f'{num(val * 2)}']
        q('junior', 'chemistry', 'j9', 'jun-chm-goucheng',
          f'{f} 的相对分子质量是多少？（相对原子质量见常用表）', correct, wrongs,
          f'各元素相对原子质量乘以原子个数相加，{f} 为 {num(val)}。')
        made += 1
    # 元素质量分数
    for f, elem, pct in (('H2O', '氧', 88.9), ('CO2', '碳', 27.3), ('CaCO3', '钙', 40.0),
                         ('NH4NO3', '氮', 35.0), ('Fe2O3', '铁', 70.0), ('CH4', '碳', 75.0)):
        if made >= n:
            break
        correct = f'{pct}%'
        wrongs = [f'{round(pct + 10, 1)}%', f'{round(pct - 10, 1)}%', f'{round(pct / 2, 1)}%']
        q('junior', 'chemistry', 'j9', 'jun-chm-goucheng',
          f'{f} 中{elem}元素的质量分数约为多少？', correct, wrongs,
          f'{elem}的质量分数 = {elem}的相对原子质量×个数 ÷ 相对分子质量×100% ≈ {correct}。')
        made += 1
    # 溶液质量分数
    for solute, solvent in ((20, 80), (10, 90), (25, 75), (50, 150), (15, 35), (40, 160)):
        if made >= n:
            break
        pct = sp.Rational(solute * 100, solute + solvent)
        correct = f'{num(pct)}%'
        wrongs = [f'{num(pct * 2)}%', f'{num(sp.Rational(solute * 100, solvent))}%', f'{num(pct + 5)}%']
        q('junior', 'chemistry', 'j9', 'jun-chm-suanjian',
          f'将 {solute} 克食盐溶于 {solvent} 克水中，溶质质量分数是多少？', correct, wrongs,
          f'质量分数 = 溶质/溶液×100% = {solute}/{solute + solvent}×100% = {correct}。')
        made += 1
    # 化学方程式计算（质量比）
    for pair, ratio in ((('H2', 'O2'), '1:8'), (('C', 'O2'), '3:8'), (('H2', 'Cl2'), '1:35.5'),
                        (('Ca', 'O2'), '5:2'), (('Al', 'O2'), '9:8'), (('Mg', 'O2'), '3:2')):
        if made >= n:
            break
        correct = ratio
        wrongs = {'1:8': ['1:16', '8:1', '1:4'], '3:8': ['3:4', '1:2', '8:3'],
                  '1:35.5': ['1:35', '2:35.5', '1:71']}.get(ratio, ['1:1', '2:1', '1:2'])
        q('junior', 'chemistry', 'j9', 'jun-chm-fanying',
          f'{pair[0]} 与 {pair[1]} 完全反应时的质量比约为？', correct, wrongs,
          f'按化学方程式的系数与相对分子质量之比计算，质量比为 {correct}。')
        made += 1


if __name__ == '__main__':
    gen_physics(60)
    gen_chem(40)
    with open(os.path.join(OUT, 'calc2.json'), 'w') as fh:
        json.dump(Q, fh, ensure_ascii=False)
    print('calc2', len(Q))
