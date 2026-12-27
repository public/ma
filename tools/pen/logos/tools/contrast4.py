"""python3 -I contrast.py: measures WCAG contrast ratios between the inks as Wet Ink rendered them.
Reads r3/swatch-<colourway>.png/json (each ink as a solid patch on the paper and on the field), samples the median
colour of each patch, then for each mark and colourway lists every pair that occurs in it: each letter/accent layer
against the paper, and against the field where the layer's paths overlap the field's area. Writes r3/contrast.json."""
import json, glob, os
from PIL import Image

import sys
R3 = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.environ.get("LOGOS_OUT", os.path.expanduser("~/scratch/logos")), "/r3".lstrip("/"))


def to_px(spec, W, H, x, y):
    page = spec["render"]["page"]
    z = spec["zoom"]
    return (int(W / 2 + (x - spec["view"]["x"]) * z * W / page["width"]), int(H / 2 - (y - spec["view"]["y"]) * z * H / page["height"]))


def median(im, cx, cy, r=12):
    px = sorted(im.crop((cx - r, cy - r, cx + r, cy + r)).getdata(), key=lambda c: sum(c))
    return px[len(px) // 2]


def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def L(rgb):
    r, g, b = (lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    la, lb = sorted((L(a), L(b)), reverse=True)
    return round((la + 0.05) / (lb + 0.05), 2)


def bbox(spec, a, b):
    xs = [x for p in spec["paths"][a:b] for x in p["xs"]]
    ys = [y for p in spec["paths"][a:b] for y in p["ys"]]
    return min(xs), min(ys), max(xs), max(ys)


def overlaps(p, q):
    return p[0] < q[2] and q[0] < p[2] and p[1] < q[3] and q[1] < p[3]


swatches = {}
for js in glob.glob(f"{R3}/swatch-*.json"):
    spec = json.load(open(js))
    im = Image.open(js[:-5] + ".png").convert("RGB")
    samples = {"paper": [-8, 10], "field": [-10, -12], "ink": [-20, 10], "ink on field": [-20, -12], "red": [0, 10], "red on field": [0, -12], "blue": [20, 10], "blue on field": [20, -12]}
    if any(l["ink"] == "pitch" for l in spec["layers"]):
        samples.update({"pitch": [-10, -32], "ink on pitch": [-20, -32], "red on pitch": [0, -32], "blue on pitch": [20, -32]})
    swatches[spec["colourway"]] = {k: median(im, *to_px(spec, im.width, im.height, *v)) for k, v in samples.items()}
    # which swatch shows which ink colour: a mark may reassign inks, so layers are matched by colour, not role
    swatches[spec["colourway"]]["_by_colour"] = {c: role for role, c in spec["palette"].items()}

out = {"swatches": {w: {k: "#%02x%02x%02x" % v for k, v in s.items() if k != "_by_colour"} for w, s in swatches.items()}, "marks": {}}
for js in sorted(glob.glob(f"{R3}/[fmw]*[!0-9]/[0-9][0-9]-*.json")):
    spec = json.load(open(js))
    if "layers" not in spec or spec["colourway"] not in swatches:
        continue
    sw = swatches[spec["colourway"]]
    fields = [(bbox(spec, *l["paths"]), l["ink"]) for l in spec["layers"] if l["role"] == "field"]
    pairs = []
    for l in spec["layers"]:
        if l["role"] == "field":
            pairs.append((f"{l['name']} ({l['ink']}) / paper", ratio(sw[l["ink"]], sw["paper"])))
            continue
        ink = l["ink"] if spec["palette"].get(l["ink"]) == l["colour"] else sw["_by_colour"].get(l["colour"], l["ink"])
        if ink == "seam":  # the seam is a light stitch measured against the ball it sits on
            pairs.append((f"{l['name']} (seam, by colour) / red", ratio(tuple(int(l["colour"][i:i + 2], 16) for i in (1, 3, 5)), sw["red"])))
            continue
        pairs.append((f"{l['name']} ({ink}) / paper", ratio(sw[ink], sw["paper"])))
        box = bbox(spec, *l["paths"])
        for f, fink in fields:
            if overlaps(box, f) and f"{ink} on {fink}" in sw:
                pairs.append((f"{l['name']} ({ink}) / {fink}", ratio(sw[f"{ink} on {fink}"], sw[fink])))
    out["marks"][os.path.basename(js)[:-5]] = {"pairs": pairs, "lowest": min(p[1] for p in pairs if "(field) / paper" not in p[0] and "(pitch) / paper" not in p[0])}
json.dump(out, open(f"{R3}/contrast.json", "w"), indent=1)
for w, s in out["swatches"].items():
    s = dict(s)
    print(w, s)
    print("   ", {k: ratio(swatches[w][k], swatches[w]["paper"]) for k in ("ink", "red", "blue", "field") }, "on field:", {k: ratio(swatches[w][k + " on field"], swatches[w]["field"]) for k in ("ink", "red", "blue")}, "on pitch:", {k: ratio(swatches[w][k + " on pitch"], swatches[w]["pitch"]) for k in ("ink", "red", "blue")} if "pitch" in swatches[w] else "")
for m, v in out["marks"].items():
    print(m, v["lowest"], "; ".join(f"{a} {b}" for a, b in v["pairs"]))
