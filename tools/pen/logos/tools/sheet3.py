"""python3 -I sheet3.py <product>: r3/sheet-<product>.png, one row per mark, columns primaries / swapped / dark / messy,
each tile with a 96 px one-colour inset; under each row the mark's name, line, spacing note and lowest contrast per colourway.
Also writes the messy 1:1 crops (NN-slug-messy-crop.png) used in the row's last column inset."""
import json, sys, os, glob
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageStat

R3 = os.path.join(os.environ.get("LOGOS_OUT", os.path.expanduser("~/scratch/logos")), "/r3".lstrip("/"))
BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
REG = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
WAYS = ["primaries", "swapped", "dark", "messy"]


def wrap(d, text, font, width):
    out, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) <= width:
            cur = t
        else:
            out.append(cur)
            cur = w
    return out + ([cur] if cur else [])


def flat(im, px=96):
    g = im.convert("RGB").resize((px * 4, px * 4), Image.LANCZOS)
    paper = [int(v) for v in ImageStat.Stat(g).median]
    out = Image.new("L", g.size, 255)
    s, d = g.load(), out.load()
    for y in range(g.size[1]):
        for x in range(g.size[0]):
            r, gg, b = s[x, y]
            d[x, y] = 0 if abs(r - paper[0]) + abs(gg - paper[1]) + abs(b - paper[2]) > 75 else 255
    return out.resize((px, px), Image.LANCZOS)


def crop_at_ink(png, spec, size=600):
    """A 1:1 crop (native render pixels, about 36 µm of paper each) centred where the first accent or letter meets another layer."""
    im = Image.open(png).convert("RGB")
    page, z = spec["render"]["page"], spec["zoom"]
    layer = next((l for l in spec["layers"] if l["role"] == "accent"), spec["layers"][-1])
    a, b = layer["paths"]
    xs = [x for p in spec["paths"][a:b] for x in p["xs"]]
    ys = [y for p in spec["paths"][a:b] for y in p["ys"]]
    cx = im.width / 2 + ((min(xs) + max(xs)) / 2 - spec["view"]["x"]) * z * im.width / page["width"]
    cy = im.height / 2 - ((min(ys) + max(ys)) / 2 - spec["view"]["y"]) * z * im.height / page["height"]
    cx = min(max(cx, size / 2), im.width - size / 2)
    cy = min(max(cy, size / 2), im.height - size / 2)
    return im.crop((int(cx - size / 2), int(cy - size / 2), int(cx + size / 2), int(cy + size / 2)))


def main():
    prod = sys.argv[1]
    contrast = json.load(open(f"{R3}/contrast.json"))["marks"]
    files = sorted(glob.glob(f"{R3}/{prod}/[0-9][0-9]-*-primaries.png"))
    tile, pad, cap = 470, 22, 150
    W = 4 * tile + 5 * pad
    H = 90 + len(files) * (tile + cap + pad)
    sheet = Image.new("RGB", (W, H), (246, 244, 239))
    d = ImageDraw.Draw(sheet)
    fh, fb, fr, fs = (ImageFont.truetype(BOLD, 40), ImageFont.truetype(BOLD, 22), ImageFont.truetype(REG, 17), ImageFont.truetype(BOLD, 16))
    d.text((pad, 24), f"{prod}, round 3: primaries / swapped / dark / messy", font=fh, fill=(30, 30, 34))
    for r, f in enumerate(files):
        base = f[: -len("-primaries.png")]
        name = os.path.basename(base)
        y = 90 + r * (tile + cap + pad)
        spec = json.load(open(f[:-4] + ".json"))
        for c, w in enumerate(WAYS):
            png = f"{base}-{w}.png"
            x = pad + c * (tile + pad)
            im = Image.open(png).convert("RGB")
            sheet.paste(im.resize((tile, tile), Image.LANCZOS), (x, y))
            fl = flat(im)
            sheet.paste(ImageOps.expand(fl, 2, fill=200).convert("RGB"), (x + tile - 106, y + tile - 106))
            if w == "messy":
                mspec = json.load(open(f"{base}-messy.json"))
                crop = crop_at_ink(png, mspec)
                crop.save(f"{base}-messy-crop.png")
                sheet.paste(ImageOps.expand(crop.resize((118, 118), Image.LANCZOS), 2, fill=255), (x + 6, y + 6))
            low = contrast.get(os.path.basename(png)[:-4], {}).get("lowest")
            d.text((x, y + tile + 4), f"{w}" + (f"  min contrast {low}:1" if low else ""), font=fs, fill=(90, 90, 96))
        d.text((pad, y + tile + 28), f"{name[:2]} {spec['title']}", font=fb, fill=(30, 30, 34))
        for k, line in enumerate(wrap(d, spec["line"] + "  Spacing: " + spec["spacing"], fr, W - 2 * pad)[:4]):
            d.text((pad, y + tile + 58 + k * 22), line, font=fr, fill=(80, 80, 86))
    out = f"{R3}/sheet-{prod}.png"
    sheet.save(out, optimize=True)
    print(out, sheet.size, os.path.getsize(out) // 1024, "KB")


main()
