"""服务端图片验证码：Pillow 出图，明文只存在服务端数据库，不返回给页面。

前端拿到的只有 id + dataUrl(base64 PNG) + expiresAt，无法从 DOM 里读到明文。
"""

from __future__ import annotations

import base64
import io
import random
import time

from PIL import Image, ImageDraw, ImageFont

try:
    from .db import write_db, get_db
    from .security import new_id
except ImportError:
    from db import write_db, get_db
    from security import new_id

CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
TTL_MS = 90 * 1000


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/consolab.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _draw(code: str) -> str:
    w, h = 132, 44
    img = Image.new("RGB", (w, h), (247, 247, 240))
    draw = ImageDraw.Draw(img)
    font = _font(26)
    accent = (36, 90, 70)
    ink = (22, 32, 28)
    line = (216, 218, 206)

    # 干扰曲线
    for i in range(4):
        color = accent if i % 2 else line
        draw.line(
            [
                (random.randint(-5, 15), random.randint(4, h - 4)),
                (random.randint(20, 60), random.randint(-6, 50)),
                (random.randint(70, 110), random.randint(-6, 50)),
                (random.randint(w - 15, w + 5), random.randint(4, h - 4)),
            ],
            fill=color,
            width=1,
        )

    slot = w / len(code)
    for i, ch in enumerate(code):
        f = _font(random.randint(23, 28))
        box = draw.textbbox((0, 0), ch, font=f)
        tw, th = box[2] - box[0], box[3] - box[1]
        x = slot * i + (slot - tw) / 2 + random.randint(-3, 3)
        y = (h - th) / 2 - box[1] + random.randint(-3, 3)
        char_img = Image.new("RGBA", (tw + 12, th + 12), (0, 0, 0, 0))
        ImageDraw.Draw(char_img).text((6 - box[0], 6 - box[1]), ch, font=f, fill=accent if i % 2 else ink)
        char_img = char_img.rotate(random.uniform(-16, 16), expand=True, resample=Image.Resampling.BICUBIC)
        img.paste(char_img, (int(x - 6), int(y - 6)), char_img)

    # 噪点
    for _ in range(40):
        x, y = random.randint(0, w - 1), random.randint(0, h - 1)
        img.putpixel((x, y), accent if random.random() < 0.4 else line)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def issue() -> dict:
    code = "".join(random.choice(CHARS) for _ in range(4))
    cid = new_id("cap")
    now = int(time.time() * 1000)
    expires_at = now + TTL_MS
    data_url = _draw(code)
    with write_db() as conn:
        conn.execute(
            "INSERT INTO captchas (id, code, expires_at) VALUES (?, ?, ?)",
            (cid, code, expires_at),
        )
        conn.execute("DELETE FROM captchas WHERE expires_at < ?", (now,))
    return {"id": cid, "dataUrl": data_url, "expiresAt": expires_at, "ttl": TTL_MS}


def verify(captcha_id: str, code: str) -> tuple[bool, str]:
    now = int(time.time() * 1000)
    with write_db() as conn:
        row = conn.execute("SELECT code, expires_at FROM captchas WHERE id = ?", (captcha_id,)).fetchone()
        if not row:
            return False, "验证码已失效，点图片换一张再试"
        if now > row["expires_at"]:
            conn.execute("DELETE FROM captchas WHERE id = ?", (captcha_id,))
            return False, "验证码超时了，点图片换一张"
        conn.execute("DELETE FROM captchas WHERE id = ?", (captcha_id,))
    if row["code"].upper() != code.strip().upper():
        return False, "字符不对，看清再输一遍"
    return True, "通过"
