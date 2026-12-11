"""字体子集化：把 Noto Sans/Serif SC 可变字体裁剪成站点实际用到的字符，输出 woff2。

用法：
    server/.venv/Scripts/python.exe scripts/fonts/build_fonts.py

产出：
    src/assets/fonts/noto-sans-sc.woff2
    src/assets/fonts/noto-serif-sc.woff2

放在 src/assets 下而非 public，让 Vite 参与资源指纹与 base 路径改写，
部署到子路径时也能正确解析。

依赖（已装在 server/.venv）：fonttools、brotli。
源字体缓存在 scripts/fonts/.cache/（已在 .gitignore 排除），首次运行会下载约 43MB。
"""

import glob
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, "scripts", "fonts", ".cache")
OUT_DIR = os.path.join(ROOT, "src", "assets", "fonts")

SOURCES = {
    "noto-sans-sc": "https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf",
    "noto-serif-sc": "https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf",
    "jetbrains-mono": "https://raw.githubusercontent.com/google/fonts/main/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf",
}

# 字重：站点用到 400（正文）、500（font-medium）、600/700（semibold/bold）。
# 正文必须保留 400–700 的可变轴，一个文件覆盖全部字重。
WEIGHT_MIN, WEIGHT_MAX = 400, 700

# 衬线体只用于 h1–h3，且仅两个报错页标题用到 semibold/bold，
# 直接固定成 400 静态字重，体积从 1.7MB 降到 0.9MB，剩下的粗体由浏览器合成。
STATIC_WEIGHT = {"noto-serif-sc": 400}

# 兜底字符：用户昵称、发帖内容等动态文本可能出现字库外的字，
# 这里先补齐常用标点与符号，其余罕见字由浏览器逐字回退到系统字体。
EXTRA = (
    "，。、；：？！“”‘’（）【】《》〈〉—…·～￥％＃＠＆＊＋－／＼｜＝"
    "0123456789"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "abcdefghijklmnopqrstuvwxyz"
    " .,;:!?'\"()[]{}<>/\\|-_+=*&^%$#@~`"
)


def collect_chars() -> set[str]:
    chars: set[str] = set(EXTRA)
    patterns = ["src/**/*.ts", "src/**/*.tsx", "src/**/*.css", "index.html"]
    for pattern in patterns:
        for path in glob.glob(os.path.join(ROOT, pattern), recursive=True):
            if ".cache" in path:
                continue
            try:
                text = open(path, encoding="utf-8").read()
            except (OSError, UnicodeDecodeError):
                continue
            chars.update(ch for ch in text if ch.isprintable() and ch not in " ")
    return chars


def download(key: str, url: str) -> str:
    os.makedirs(CACHE, exist_ok=True)
    dest = os.path.join(CACHE, f"{key}.ttf")
    if os.path.exists(dest) and os.path.getsize(dest) > 1_000_000:
        return dest
    print(f"  下载 {key} …")
    with urllib.request.urlopen(url, timeout=180) as resp, open(dest, "wb") as fh:
        fh.write(resp.read())
    return dest


def limit_axis(src: str, dst: str, weight: int | None = None) -> str:
    """收窄可变轴：给 weight 则固定成静态字重，否则保留 400–700 区间。"""
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return dst
    target = str(weight) if weight is not None else f"{WEIGHT_MIN}:{WEIGHT_MAX}"
    subprocess.run(
        [sys.executable, "-m", "fontTools.varLib.instancer", src, f"wght={target}", "-o", dst],
        check=True, stdout=subprocess.DEVNULL,
    )
    return dst


def subset(src: str, text_file: str, dst: str) -> None:
    subprocess.run(
        [sys.executable, "-m", "fontTools.subset", src,
         f"--text-file={text_file}",
         "--flavor=woff2",
         f"--output-file={dst}",
         "--layout-features=*",
         "--no-hinting",
         "--desubroutinize",
         "--drop-tables+=DSIG",
         "--name-IDs=*",
         "--recalc-bounds"],
        check=True, stdout=subprocess.DEVNULL,
    )


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    chars = collect_chars()
    text_file = os.path.join(CACHE, "charset.txt")
    os.makedirs(CACHE, exist_ok=True)
    with open(text_file, "w", encoding="utf-8") as fh:
        fh.write("".join(sorted(chars)))
    print(f"字符集：{len(chars)} 个（汉字 {sum(1 for c in chars if '\u4e00' <= c <= '\u9fff')} 个）")

    for key, url in SOURCES.items():
        print(f"[{key}]")
        full = download(key, url)
        static = STATIC_WEIGHT.get(key)
        suffix = str(static) if static else f"{WEIGHT_MIN}-{WEIGHT_MAX}"
        limited = limit_axis(full, os.path.join(CACHE, f"{key}-{suffix}.ttf"), static)
        out = os.path.join(OUT_DIR, f"{key}.woff2")
        subset(limited, text_file, out)
        print(f"  {os.path.basename(out)}: {os.path.getsize(out) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
