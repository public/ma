import os
"""python3 -I kerning.py: before/after spacing for round-2 vs round-3 pairs, as one-colour silhouettes cropped to the
mark and scaled to the same height, large (240 px tall) and small (28 px tall), so only the spacing differs."""
from PIL import Image, ImageDraw, ImageFont, ImageStat

L = os.path.join(os.environ.get("LOGOS_OUT", os.path.expanduser("~/scratch/logos")), "".lstrip("/"))
PAIRS = [
    ("stencil fp: bridges moved off the letter joins", f"{L}/r4/footprint/02-stencil-fp-primaries.png", f"{L}/r5/footprint/01-stencil-fp-primaries.png"),
]
_OLD = [
    ("ma, red bowl", f"{L}/r2/ma/01-ma-red-bowl.png", f"{L}/r3/ma/01-ma-red-bowl-primaries.png"),
    ("ma, triangle a", f"{L}/r2/ma/04-ma-triangle.png", f"{L}/r3/ma/03-ma-triangle-primaries.png"),
    ("stencil fp", f"{L}/r2/footprint/09-stencil-fp.png", f"{L}/r3/footprint/02-stencil-fp-primaries.png"),
    ("fp, constructed", f"{L}/r2/footprint/01-bayer-fp.png", f"{L}/r3/footprint/01-fp-constructed-primaries.png"),
    ("mf, red square", f"{L}/r2/microforge/05-mf-red-square.png", f"{L}/r3/microforge/02-mf-red-square-primaries.png"),
]
FONT = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 24)


def silhouette(path, h):
    im = Image.open(path).convert("RGB").resize((900, 900), Image.LANCZOS)
    paper = [int(v) for v in ImageStat.Stat(im).median]
    m = Image.new("L", im.size, 255)
    s, d = im.load(), m.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b = s[x, y]
            # highlighter fields are not letters: only marks darker than the paper count
            d[x, y] = 0 if (paper[0] + paper[1] + paper[2]) - (r + g + b) > 150 else 255
    box = Image.eval(m, lambda v: 255 - v).getbbox()
    m = m.crop(box)
    return m.resize((max(1, round(m.width * h / m.height)), h), Image.LANCZOS)


rows = []
for name, before, after in PAIRS:
    rows.append((name, [silhouette(before, 240), silhouette(after, 240)], [silhouette(before, 28), silhouette(after, 28)]))
W = 60 + max(sum(b.width for b in big) + 160 for _, big, _ in rows) + 240
H = 40 + len(rows) * 330
sheet = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(sheet)
d.text((20, 6), "stencil fp before (round 4) and after (round 5), one colour, same height; small copies at 28 px", font=FONT, fill="black")
for i, (name, big, small) in enumerate(rows):
    y = 50 + i * 330
    d.text((20, y), name, font=FONT, fill="black")
    x = 20
    for label, im, sm in zip(("before", "after"), big, small):
        d.text((x, y + 34), label, font=FONT, fill=(120, 120, 120))
        sheet.paste(im.convert("RGB"), (x, y + 70))
        sheet.paste(sm.convert("RGB"), (x + im.width + 20, y + 70 + 240 - 28))
        x += im.width + sm.width + 80
sheet.save(f"{L}/r5/stencil-fp-before-after.png")
print(sheet.size)
