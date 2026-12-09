"""python3 -I sheet.py OUT.png TITLE COLS TILE png[,caption-title|caption-line] ...
Builds a contact sheet: tiles with a caption (bold name + one line) under each, plus an optional flat strip.
Each item is a path to a PNG; its caption is read from the matching .json (title, line) unless given after a '|'."""
import json, sys, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
REG = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"


def wrap(draw, text, font, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def flat(im, px=96):
    """The mark in one colour, small: threshold on difference from the paper, as a printed flat mark would be."""
    g = im.convert("RGB").resize((px * 4, px * 4), Image.LANCZOS)
    from PIL import ImageStat
    paper = [int(v) for v in ImageStat.Stat(g).median]
    out = Image.new("L", g.size, 255)
    src, dst = g.load(), out.load()
    for y in range(g.size[1]):
        for x in range(g.size[0]):
            r, gg, b = src[x, y]
            d = abs(r - paper[0]) + abs(gg - paper[1]) + abs(b - paper[2])
            dst[x, y] = 0 if d > 75 else 255
    return out.resize((px, px), Image.LANCZOS)


def main():
    out, title, cols, tile = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    items = []
    for arg in sys.argv[5:]:
        path, _, cap = arg.partition("|")
        meta = {}
        js = path[:-4] + ".json"
        if os.path.exists(js):
            meta = json.load(open(js))
        name = os.path.basename(path)[:-4]
        items.append((path, meta.get("title", name), meta.get("line", ""), name))
    rows = (len(items) + cols - 1) // cols
    pad, cap_h, head = 24, 118, 90
    W = cols * tile + (cols + 1) * pad
    H = head + rows * (tile + cap_h + pad) + pad
    sheet = Image.new("RGB", (W, H), (246, 244, 239))
    d = ImageDraw.Draw(sheet)
    fb, fr, fh = ImageFont.truetype(BOLD, 22), ImageFont.truetype(REG, 18), ImageFont.truetype(BOLD, 40)
    d.text((pad, 26), title, font=fh, fill=(30, 30, 34))
    for i, (path, name, line, base) in enumerate(items):
        c, r = i % cols, i // cols
        x, y = pad + c * (tile + pad), head + r * (tile + cap_h + pad)
        im = Image.open(path).convert("RGB")
        sheet.paste(im.resize((tile, tile), Image.LANCZOS), (x, y))
        fl = flat(im)
        sheet.paste(ImageOps.expand(fl, 2, fill=200).convert("RGB"), (x + tile - fl.size[0] - 10, y + tile - fl.size[1] - 10))
        d.text((x, y + tile + 10), f"{base[:2] if base[:2].isdigit() else ''} {name}".strip(), font=fb, fill=(30, 30, 34))
        for k, l in enumerate(wrap(d, line, fr, tile)[:3]):
            d.text((x, y + tile + 42 + k * 24), l, font=fr, fill=(80, 80, 86))
    if out.endswith(".jpg"):
        sheet.save(out, quality=88, optimize=True)
    else:
        sheet.save(out, optimize=True)
    print(out, sheet.size, os.path.getsize(out) // 1024, "KB")


main()
