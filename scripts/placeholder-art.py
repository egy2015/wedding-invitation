#!/usr/bin/env python3
"""Flat-vector placeholder illustrations (fictional couple) for the 7 invitation templates.

Writes SVG files to <out>/<theme>/<name>.svg; render them to PNG with headless Chrome
(scripts/render-placeholders.sh). Colors follow src/templates/themes.ts.

    python3 scripts/placeholder-art.py <out-dir>
"""
import json, math, os, re, sys

THEMES_TS = os.path.join(os.path.dirname(__file__), "..", "src", "templates", "themes.ts")
SKIN, SKIN_SHADE, HAIR, BLUSH, INK = "#e3b089", "#c98f68", "#2b1d16", "#f29a9a", "#3a2a22"

# Template look: bride wears hijab, groom wears peci (songkok).
STYLE = {
    "classic": dict(hijab=True, peci=True), "elegan": dict(hijab=False, peci=False),
    "floral": dict(hijab=True, peci=False), "rustic": dict(hijab=False, peci=False),
    "modern": dict(hijab=False, peci=False), "jawa": dict(hijab=True, peci=True),
    "samudra": dict(hijab=True, peci=False),
}


def theme_colors():
    src = open(THEMES_TS, encoding="utf8").read()
    out = {}
    for m in re.finditer(r"(\w+): \{\n\s+id: \"(\w+)\".*?colors: (\{[^}]+\})", src, re.S):
        out[m.group(2)] = json.loads(re.sub(r"(\w+):", r'"\1":', m.group(3)))
    return out


def face(cx, cy, r):
    e = r * 0.32
    return (f'<path d="M{cx-e-r*.12},{cy+r*.05} q{r*.12},-{r*.12} {r*.24},0" stroke="{INK}" stroke-width="{r*.06}" fill="none" stroke-linecap="round"/>'
            f'<path d="M{cx+e-r*.12},{cy+r*.05} q{r*.12},-{r*.12} {r*.24},0" stroke="{INK}" stroke-width="{r*.06}" fill="none" stroke-linecap="round"/>'
            f'<circle cx="{cx-e-r*.05}" cy="{cy+r*.32}" r="{r*.13}" fill="{BLUSH}" opacity=".6"/>'
            f'<circle cx="{cx+e+r*.05}" cy="{cy+r*.32}" r="{r*.13}" fill="{BLUSH}" opacity=".6"/>'
            f'<path d="M{cx-r*.16},{cy+r*.38} q{r*.16},{r*.18} {r*.32},0" stroke="{INK}" stroke-width="{r*.06}" fill="none" stroke-linecap="round"/>')


def groom(cx, top, s, c, peci):
    """Standing groom; top = top of head; s = scale (1 ≈ 300px tall)."""
    r = 34 * s
    hy = top + r
    body_top = hy + r * .95
    w = 62 * s
    g = [f'<g>']
    g.append(f'<rect x="{cx-w*.42}" y="{body_top+150*s}" width="{w*.36}" height="{120*s}" rx="{6*s}" fill="{c["dark"]}"/>')
    g.append(f'<rect x="{cx+w*.06}" y="{body_top+150*s}" width="{w*.36}" height="{120*s}" rx="{6*s}" fill="{c["dark"]}"/>')
    g.append(f'<path d="M{cx-w*.5},{body_top+12*s} q0,-{14*s} {16*s},-{16*s} h{w-32*s} q{16*s},{2*s} {16*s},{16*s} l{6*s},{150*s} h-{w+12*s} z" fill="{c["dark"]}"/>')
    g.append(f'<path d="M{cx-12*s},{body_top-4*s} l{12*s},{60*s} l{12*s},-{60*s} z" fill="#ffffff"/>')
    g.append(f'<path d="M{cx},{body_top+4*s} l-{7*s},{22*s} l{7*s},{30*s} l{7*s},-{30*s} z" fill="{c["accent"]}"/>')
    g.append(f'<circle cx="{cx-w*.3}" cy="{body_top+40*s}" r="{7*s}" fill="{c["soft"]}"/>')
    g.append(f'<rect x="{cx-8*s}" y="{hy+r*.7}" width="{16*s}" height="{14*s}" fill="{SKIN_SHADE}"/>')
    g.append(f'<circle cx="{cx}" cy="{hy}" r="{r}" fill="{SKIN}"/>')
    if peci:
        g.append(f'<path d="M{cx-r*.95},{hy-r*.35} v-{r*.55} q0,-{r*.25} {r*.25},-{r*.25} h{r*1.4} q{r*.25},0 {r*.25},{r*.25} v{r*.55} z" fill="{INK}"/>')
    else:
        g.append(f'<path d="M{cx-r},{hy-r*.05} q-{r*.05},-{r*1.05} {r*1.0},-{r*1.0} q{r*1.05},{r*.05} {r*1.0},{r*.95} q-{r*.45},-{r*.55} -{r*1.25},-{r*.45} q-{r*.4},{r*.1} -{r*.75},{r*.5} z" fill="{HAIR}"/>')
    g.append(face(cx, hy, r))
    g.append('</g>')
    return "".join(g)


def bride(cx, top, s, c, hijab):
    r = 33 * s
    hy = top + r
    waist = hy + r + 95 * s
    g = ['<g>']
    # gown
    g.append(f'<path d="M{cx-26*s},{waist} C{cx-60*s},{waist+120*s} {cx-110*s},{waist+170*s} {cx-120*s},{waist+205*s} H{cx+120*s} C{cx+110*s},{waist+170*s} {cx+60*s},{waist+120*s} {cx+26*s},{waist} z" fill="#ffffff"/>')
    g.append(f'<path d="M{cx-120*s},{waist+205*s} H{cx+120*s} v{8*s} H{cx-120*s} z" fill="{c["soft"]}"/>')
    for i in range(5):
        x = cx - 80 * s + i * 40 * s
        g.append(f'<path d="M{x},{waist+200*s} q{20*s},-{30*s} {40*s},0" stroke="{c["soft"]}" stroke-width="{3*s}" fill="none"/>')
    g.append(f'<path d="M{cx-30*s},{hy+r*.85} q{30*s},-{12*s} {60*s},0 l-{4*s},{waist-hy-r*.85} h-{52*s} z" fill="#ffffff"/>')
    g.append(f'<path d="M{cx-26*s},{waist-6*s} h{52*s} v{8*s} h-{52*s} z" fill="{c["accent"]}"/>')
    # bouquet
    bx, by = cx - 26 * s, waist + 18 * s
    for dx, dy, col in [(-8, 0, c["accent"]), (6, -6, c["soft"]), (10, 8, c["accent"]), (-4, 12, c["light"]), (2, 2, "#ffffff")]:
        g.append(f'<circle cx="{bx+dx*s}" cy="{by+dy*s}" r="{9*s}" fill="{col}" stroke="{c["dark"]}" stroke-opacity=".25"/>')
    if hijab:
        g.append(f'<path d="M{cx},{hy-r*1.22} C{cx+r*1.6},{hy-r*1.2} {cx+r*1.55},{hy+r*1.5} {cx+r*.9},{hy+r*2.4} H{cx-r*.9} C{cx-r*1.55},{hy+r*1.5} {cx-r*1.6},{hy-r*1.2} {cx},{hy-r*1.22} z" fill="{c["soft"]}"/>')
        g.append(f'<circle cx="{cx}" cy="{hy}" r="{r*.92}" fill="{SKIN}"/>')
        g.append(f'<path d="M{cx-r*.95},{hy-r*.25} q{r*.95},-{r*.95} {r*1.9},0" stroke="{c["accent"]}" stroke-width="{r*.12}" fill="none"/>')
        g.append(face(cx, hy + r * .05, r * .92))
    else:
        g.append(f'<path d="M{cx},{hy-r*1.15} C{cx+r*1.5},{hy-r*1.1} {cx+r*1.35},{hy+r*1.7} {cx+r*.95},{hy+r*1.9} H{cx-r*.95} C{cx-r*1.35},{hy+r*1.7} {cx-r*1.5},{hy-r*1.1} {cx},{hy-r*1.15} z" fill="{HAIR}"/>')
        g.append(f'<path d="M{cx+r*.4},{hy-r*1.05} C{cx+r*2.6},{hy-r*.4} {cx+r*2.4},{hy+r*3.6} {cx+r*1.6},{hy+r*4.6}" stroke="#ffffff" stroke-opacity=".75" stroke-width="{r*.55}" fill="none" stroke-linecap="round"/>')
        g.append(f'<circle cx="{cx}" cy="{hy}" r="{r*.92}" fill="{SKIN}"/>')
        g.append(f'<path d="M{cx-r*.92},{hy-r*.1} q{r*.3},-{r*.95} {r*1.05},-{r*.85} q{r*.6},{r*.1} {r*.8},{r*.75} q-{r*.6},-{r*.45} -{r*1.85},{r*.1} z" fill="{HAIR}"/>')
        for i in range(5):
            a = math.pi * (1.15 + i * .17)
            g.append(f'<circle cx="{cx+math.cos(a)*r*.95}" cy="{hy+math.sin(a)*r*.95}" r="{r*.1}" fill="{c["accent"]}"/>')
        g.append(face(cx, hy, r * .92))
    g.append('</g>')
    return "".join(g)


def flowers(cx, cy, s, c, n=7, seed=1):
    out = []
    for i in range(n):
        a = (i * 137.5 + seed * 40) * math.pi / 180
        d = (8 + (i * 13 + seed * 7) % 30) * s
        x, y = cx + math.cos(a) * d * 2.2, cy + math.sin(a) * d
        out.append(f'<ellipse cx="{x+14*s}" cy="{y+6*s}" rx="{16*s}" ry="{6*s}" transform="rotate({(i*47+seed*13)%180} {x+14*s} {y+6*s})" fill="{c["dark"]}" opacity=".35"/>')
    for i in range(n):
        a = (i * 137.5 + seed * 40) * math.pi / 180
        d = (8 + (i * 13 + seed * 7) % 30) * s
        x, y = cx + math.cos(a) * d * 2.2, cy + math.sin(a) * d
        col = [c["accent"], c["soft"], "#ffffff", c["light"]][i % 4]
        rr = (12 + (i * 5) % 8) * s
        for k in range(5):
            b = k * 2 * math.pi / 5 + i
            out.append(f'<circle cx="{x+math.cos(b)*rr*.55}" cy="{y+math.sin(b)*rr*.55}" r="{rr*.55}" fill="{col}" stroke="{c["dark"]}" stroke-opacity=".2"/>')
        out.append(f'<circle cx="{x}" cy="{y}" r="{rr*.35}" fill="{c["dark"]}" opacity=".55"/>')
    return "".join(out)


def sparkles(w, h, c, n=14, seed=3):
    out = []
    for i in range(n):
        x = (i * 97 + seed * 31) % w
        y = (i * 53 + seed * 17) % int(h * .55)
        s = 3 + (i * 7) % 6
        out.append(f'<path d="M{x},{y-s} L{x+s*.3},{y-s*.3} L{x+s},{y} L{x+s*.3},{y+s*.3} L{x},{y+s} L{x-s*.3},{y+s*.3} L{x-s},{y} L{x-s*.3},{y-s*.3} z" fill="{c["light"]}" opacity=".8"/>')
    return "".join(out)


def svg(w, h, body, c, top, bottom):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>'
            f'<radialGradient id="glow" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="{c["light"]}" stop-opacity=".45"/><stop offset="1" stop-color="{c["light"]}" stop-opacity="0"/></radialGradient></defs>'
            f'<rect width="{w}" height="{h}" fill="url(#bg)"/><rect width="{w}" height="{h}" fill="url(#glow)"/>{body}</svg>')


def arch(x, y, w, h, c, opacity=.18):
    return (f'<path d="M{x},{y+h} V{y+w/2} A{w/2},{w/2} 0 0 1 {x+w},{y+w/2} V{y+h} Z" fill="{c["light"]}" opacity="{opacity}"/>'
            f'<path d="M{x},{y+h} V{y+w/2} A{w/2},{w/2} 0 0 1 {x+w},{y+w/2} V{y+h}" fill="none" stroke="{c["soft"]}" stroke-width="3" opacity=".7"/>')


def scenes(theme, c):
    st = STYLE[theme]
    couple = lambda gx, bx, top, s: groom(gx, top, s, c, st["peci"]) + bride(bx, top + 6 * s, s, c, st["hijab"])
    yield "cover", svg(600, 900, sparkles(600, 900, c) + arch(110, 250, 380, 600, c) + couple(245, 360, 330, 1.25) + flowers(300, 835, 1.6, c, 9), c, c["dark"], c["accent"])
    yield "bingkai", svg(480, 480, arch(70, 60, 340, 420, c, .25) + couple(190, 295, 120, 1.05) + flowers(240, 450, 1.1, c, 6, 2), c, c["soft"], c["light"])
    yield "mempelai-wanita", svg(480, 640, arch(60, 70, 360, 570, c, .3) + bride(240, 150, 1.7, c, st["hijab"]) + flowers(120, 600, 1.1, c, 6, 4), c, c["light"], c["soft"])
    yield "mempelai-pria", svg(480, 640, arch(60, 70, 360, 570, c, .3) + groom(240, 110, 1.55, c, st["peci"]) + flowers(370, 600, 1.1, c, 6, 5), c, c["light"], c["soft"])
    rings = (f'<circle cx="265" cy="430" r="70" fill="none" stroke="{c["accent"]}" stroke-width="16"/>'
             f'<circle cx="335" cy="430" r="70" fill="none" stroke="{c["light"]}" stroke-width="16"/>'
             f'<path d="M335,345 l14,-22 h20 l14,22 l-24,22 z" fill="#ffffff" opacity=".9"/>')
    yield "kutipan", svg(600, 900, sparkles(600, 900, c, 22, 5) + rings + flowers(300, 640, 1.4, c, 8, 6), c, c["dark"], c["accent"])
    sun = f'<circle cx="300" cy="300" r="120" fill="{c["light"]}" opacity=".35"/>'
    ground = f'<path d="M0,640 Q300,560 600,640 V780 H0 Z" fill="{c["dark"]}" opacity=".35"/>'
    yield "galeri-1", svg(600, 780, sun + ground + couple(255, 345, 250, 1.15), c, c["soft"], c["accent"])
    yield "galeri-2", svg(600, 780, sparkles(600, 780, c, 10, 8) + flowers(300, 390, 3.2, c, 11, 9), c, c["light"], c["soft"])
    cake = (f'<rect x="210" y="470" width="180" height="90" rx="10" fill="#ffffff"/>'
            f'<rect x="240" y="390" width="120" height="80" rx="10" fill="#ffffff"/>'
            f'<rect x="270" y="320" width="60" height="70" rx="8" fill="#ffffff"/>'
            f'<path d="M210,500 q22,18 45,0 q22,18 45,0 q22,18 45,0 q22,18 45,0" stroke="{c["accent"]}" stroke-width="6" fill="none"/>'
            f'<path d="M240,415 q15,14 30,0 q15,14 30,0 q15,14 30,0 q15,14 30,0" stroke="{c["accent"]}" stroke-width="5" fill="none"/>'
            f'<rect x="180" y="560" width="240" height="14" rx="7" fill="{c["dark"]}" opacity=".5"/>')
    yield "galeri-3", svg(600, 780, sparkles(600, 780, c, 12, 11) + cake + flowers(300, 320, .9, c, 5, 12), c, c["accent"], c["dark"])


if __name__ == "__main__":
    out = sys.argv[1]
    for theme, colors in theme_colors().items():
        os.makedirs(os.path.join(out, theme), exist_ok=True)
        for name, content in scenes(theme, colors):
            open(os.path.join(out, theme, f"{name}.svg"), "w", encoding="utf8").write(content)
    print("ok", sorted(os.listdir(out)))
