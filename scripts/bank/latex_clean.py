import re

SYMBOLS = {
    'times': '×', 'div': '÷', 'cdot': '·', 'cdots': '…', 'ldots': '…', 'dots': '…',
    'pi': 'π', 'le': '≤', 'leq': '≤', 'leqslant': '≤', 'ge': '≥', 'geq': '≥', 'geqslant': '≥',
    'neq': '≠', 'ne': '≠', 'angle': '∠', 'triangle': '△', 'square': '□', 'circ': '°',
    'textbar': '|', 'textless': '<', 'textgreater': '>', 'textasciitilde': '~',
    'sin': 'sin', 'cos': 'cos', 'tan': 'tan', 'cot': 'cot', 'sec': 'sec', 'csc': 'csc',
    'log': 'log', 'ln': 'ln', 'max': 'max', 'min': 'min', 'lim': 'lim', 'sum': '∑',
    'infty': '∞', 'alpha': 'α', 'beta': 'β', 'theta': 'θ', 'lambda': 'λ', 'mu': 'μ',
    'parallel': '∥', 'perp': '⊥', 'subset': '⊂', 'subseteq': '⊆', 'cup': '∪', 'cap': '∩',
    'emptyset': '∅', 'in': '∈', 'notin': '∉', 'forall': '∀', 'exists': '∃', 'prime': '′',
    'mid': '|', 'vert': '|', 'colon': ':', 'star': '*', 'approx': '≈', 'equiv': '≡',
    'pm': '±', 'mp': '∓', 'to': '→', 'rightarrow': '→', 'Rightarrow': '⇒', 'Leftrightarrow': '⇔',
    'because': '∵', 'therefore': '∴', 'qquad': ' ', 'cr': '；', 'newline': ' ',
    'uline': '', 'underline': '', 'boxed': '', 'limits': '', 'displaystyle': '', 'nolimits': '',
    'left': '', 'right': '', 'big': '', 'Big': '', 'bigg': '', 'Bigg': '',
    '%': '%', '&': ' ',
}

ARG_CMDS = ('overrightarrow', 'overleftarrow', 'overline', 'uline', 'underline', 'boxed',
            'text', 'mathrm', 'mathbf', 'mathit', 'mathbb', 'mbox', 'textbf', 'textit',
            'textrm', 'textsf', 'texttt', 'ensuremath', 'operatorname', 'textnormal',
            'begin', 'end')


def _group(s, i):
    depth, j = 0, i
    while j < len(s):
        if s[j] == '{':
            depth += 1
        elif s[j] == '}':
            depth -= 1
            if depth == 0:
                return s[i + 1:j], j + 1
        j += 1
    return s[i + 1:], len(s)


SUP = str.maketrans({'0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
                     '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
                     '-': '⁻', 'n': 'ⁿ', '+': '⁺'})


def _sup(text):
    t = text.strip()
    if t and all(c in '0123456789-n+' for c in t):
        return t.translate(SUP)
    return '^' + t if len(t) <= 1 else '^(' + t + ')'


def _parse(s):
    out, i = [], 0
    while i < len(s):
        ch = s[i]
        if ch == '\\':
            m = re.match(r'\\([a-zA-Z]+)', s[i:])
            if m:
                name = m.group(1)
                i += m.end()
                if name in ('frac', 'dfrac', 'tfrac'):
                    while i < len(s) and s[i] == ' ':
                        i += 1
                    num = den = ''
                    if i < len(s) and s[i] == '{':
                        num, i = _group(s, i)
                    while i < len(s) and s[i] == ' ':
                        i += 1
                    if i < len(s) and s[i] == '{':
                        den, i = _group(s, i)
                    num, den = _parse(num).strip(), _parse(den).strip()
                    if re.fullmatch(r'[\w.]+', num) and re.fullmatch(r'[\w.]+', den):
                        out.append(f'{num}/{den}')
                    else:
                        out.append(f'({num})/({den})')
                elif name == 'sqrt':
                    idx = ''
                    if i < len(s) and s[i] == '[':
                        j = s.find(']', i)
                        idx = s[i + 1:j].strip()
                        i = j + 1
                    while i < len(s) and s[i] == ' ':
                        i += 1
                    arg = ''
                    if i < len(s) and s[i] == '{':
                        arg, i = _group(s, i)
                    arg = _parse(arg).strip()
                    pre = '√' if not idx else ('³√' if idx == '3' else f'{idx}√')
                    out.append(f'{pre}({arg})' if len(arg) > 1 else f'{pre}{arg}')
                elif name in ARG_CMDS:
                    while i < len(s) and s[i] == ' ':
                        i += 1
                    arg = ''
                    if i < len(s) and s[i] == '{':
                        arg, i = _group(s, i)
                    out.append(' ' if name in ('begin', 'end') else _parse(arg) + ' ')
                elif name in SYMBOLS:
                    out.append(SYMBOLS[name])
                continue
            c = s[i + 1] if i + 1 < len(s) else ''
            out.append(SYMBOLS.get(c, c))
            i += 2
            continue
        if ch == '^':
            i += 1
            arg = ''
            if i < len(s) and s[i] == '{':
                arg, i = _group(s, i)
            elif i < len(s):
                arg = s[i]
                i += 1
            sup = _parse(arg)
            if sup == '°' or (len(sup) == 1 and not sup.isalnum()):
                out.append(sup)
            else:
                out.append(_sup(sup))
            continue
        if ch in '{}~_':
            i += 1
            continue
        out.append(ch)
        i += 1
    return ''.join(out)


def latex_to_text(text):
    if not text:
        return ''
    s = str(text).replace('$$', '').replace('$', '')
    s = s.replace('\\\\', '；')
    s = _parse(s)
    s = re.sub(r'\s*([×÷·=<>≤≥≠∠△|])\s*', r'\1', s)
    s = re.sub(r'\s*([+\-])\s*([\w(])', r'\1\2', s)
    s = re.sub(r'\s*(\)|\(|，|。|、|：|；|？|！)', r'\1', s)
    s = re.sub(r'[ \t]{2,}', ' ', s)
    return s.strip()
