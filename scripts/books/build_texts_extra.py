"""补充公版读物：诗经、楚辞、幽梦影（chinese-poetry，MIT）。

只追加，不覆盖已有书目：读取现有 book-chapters.ts，合并新书目后回写。
输入：scripts/bank/data/raw/poetry/{shijing,chuci,youmengying}.json
输出：public/texts/<id>/<nnn>.txt + src/data/book-chapters.ts
"""
import json, os, re
from glob import glob

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'scripts', 'bank', 'data', 'raw', 'poetry')
OUT = os.path.join(ROOT, 'public', 'texts')
META = os.path.join(ROOT, 'src', 'data', 'book-chapters.ts')


def read_meta():
    src = open(META, encoding='utf-8').read()
    body = src[src.index('{'):src.rindex('}') + 1]
    return json.loads(body)


def write_book(book_id, chapters):
    folder = os.path.join(OUT, book_id)
    os.makedirs(folder, exist_ok=True)
    titles = []
    for i, (title, paras) in enumerate(chapters, start=1):
        titles.append(title)
        with open(os.path.join(folder, f'{i:03d}.txt'), 'w', encoding='utf-8') as fh:
            fh.write('\n\n'.join(paras))
    return titles


def lines_of(items):
    out = []
    for x in items:
        s = str(x).strip()
        if s:
            out.append(s)
    return out


def main():
    meta = read_meta()

    shijing = json.load(open(os.path.join(RAW, 'shijing.json')))
    rows = []
    for p in shijing:
        title = '·'.join(x for x in (p.get('chapter'), p.get('section'), p.get('title')) if x)
        body = lines_of(p.get('content') or [])
        if body:
            rows.append((title, body))
    meta['jun-ch-16'] = write_book('jun-ch-16', rows)
    print('诗经', len(rows))

    chuci = json.load(open(os.path.join(RAW, 'chuci.json')))
    rows = []
    for p in chuci:
        body = lines_of(p.get('content') or [])
        if body:
            rows.append((p.get('title') or p.get('section'), body))
    meta['sen-ch-9'] = write_book('sen-ch-9', rows)
    print('楚辞', len(rows))

    you = json.load(open(os.path.join(RAW, 'youmengying.json')))
    rows = []
    for p in you:
        body = [p.get('content') or ''] + ['〔评〕' + c for c in (p.get('comment') or [])]
        body = [x for x in body if x]
        if body:
            rows.append((body[0][:16], body))
    meta['sen-ch-10'] = write_book('sen-ch-10', rows)
    print('幽梦影', len(rows))

    with open(META, 'w', encoding='utf-8') as fh:
        fh.write('// 由 scripts/books/build_texts.py 生成，勿手改。\n')
        fh.write('export const BOOK_CHAPTERS: Record<string, string[]> = ')
        fh.write(json.dumps(meta, ensure_ascii=False, indent=0))
        fh.write(';\n')


if __name__ == '__main__':
    main()
