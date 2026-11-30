"""Van Gogh tarzı fırça darbesi ressamı (özgün, prosedürel). Akış alanı + bölge renkleri + iç içe halkalar.
Kullanım: python3 ressam.py <cikti_klasoru>  → 5 simge önerisi ve geniş kapak."""
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter

# ── Palet (Van Gogh'un yıldızlı gece / ayçiçekleri renkleri) ─────────────────────────
GECE = ["#0b1a3d", "#10255a", "#16306f", "#1d3f8c", "#24509f"]
GOK = ["#2b5fb0", "#3a74c2", "#5089cf", "#6d9fd8", "#93bbe3"]
ACIK = ["#b9d3ea", "#d7e6f0", "#eef0dc"]
SARI = ["#f6d64a", "#f2c230", "#e9b11e", "#f7e27a", "#fff1a8"]
TURUNCU = ["#e8902a", "#d9731f", "#c95f1a", "#f0a63c"]
OKR = ["#c98a2b", "#a96d1f", "#8c5718"]
SELVI = ["#0f2418", "#1a3a26", "#244d31", "#2f5d3a", "#13301f"]
TEPE = ["#1b2f5e", "#24407a", "#2e5089", "#3d6a8e", "#2a4a3a"]
KONTUR = ["#081430", "#0c1d45"]

def hex2(c):
    c = c.lstrip("#"); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))

def titret(c, r, a=18):
    x = hex2(c); return tuple(max(0, min(255, v + r.randint(-a, a))) for v in x)

class Tuval:
    def __init__(s, w, h, ss=2, tohum=7, zemin="#10255a"):
        s.W, s.H, s.ss = w, h, ss
        s.img = Image.new("RGB", (w * ss, h * ss), hex2(zemin))
        s.d = ImageDraw.Draw(s.img)
        s.r = random.Random(tohum)

    def darbe(s, x, y, aci_fn, renk, uz=22, gen=9, adim=3, vurgu=True):
        """Akış alanını izleyen kısa kıvrık fırça darbesi (piksel koordinatı, ss öncesi)"""
        ss = s.ss; pts = [(x, y)]
        for _ in range(adim):
            a = aci_fn(pts[-1][0], pts[-1][1])
            pts.append((pts[-1][0] + math.cos(a) * uz / adim, pts[-1][1] + math.sin(a) * uz / adim))
        P = [(px * ss, py * ss) for px, py in pts]
        g = max(1, int(gen * ss))
        s.d.line(P, fill=renk, width=g, joint="curve")
        for px, py in (P[0], P[-1]):
            s.d.ellipse([px - g / 2, py - g / 2, px + g / 2, py + g / 2], fill=renk)
        if vurgu and gen > 4:  # yaş boya parlaklığı: darbenin bir kenarında açık ince çizgi
            ac = tuple(min(255, v + 38) for v in renk)
            Q = [(px + g * 0.18, py - g * 0.18) for px, py in P]
            s.d.line(Q, fill=ac, width=max(1, g // 4), joint="curve")

    def kaydet(s, yol, boyut=None):
        im = s.img.resize((s.W, s.H), Image.LANCZOS)
        if boyut: im = im.resize(boyut, Image.LANCZOS)
        im.save(yol)
        return im

# ── Alanlar ─────────────────────────────────────────────────────────────────────
def girdap_alani(merkezler, temel=0.0, dalga=0.012, gen=0.25):
    """Merkezlerin çevresinde dönen, aralarda dalgalı yatay akan alan"""
    def f(x, y):
        vx, vy = math.cos(temel + math.sin(y * dalga) * gen), math.sin(temel + math.sin(x * dalga * 0.8) * gen)
        for (cx, cy, r, yon) in merkezler:
            dx, dy = x - cx, y - cy; d2 = dx * dx + dy * dy
            k = math.exp(-d2 / (2 * r * r)) * 3.2
            vx += -dy / math.sqrt(d2 + 1) * k * yon; vy += dx / math.sqrt(d2 + 1) * k * yon
        return math.atan2(vy, vx)
    return f

def halka_alani(cx, cy):
    return lambda x, y: math.atan2(y - cy, x - cx) + math.pi / 2

def gokyuzu(t, alan, palet_fn, aralik=11, uz=26, gen=10, maske=None):
    W, H, r = t.W, t.H, t.r
    noktalar = [(x + r.uniform(-aralik / 2, aralik / 2), y + r.uniform(-aralik / 2, aralik / 2)) for y in range(-10, H + 10, aralik) for x in range(-10, W + 10, aralik)]
    r.shuffle(noktalar)
    for x, y in noktalar:
        if maske and not maske(x, y): continue
        t.darbe(x, y, alan, titret(palet_fn(x, y), r), uz=uz * r.uniform(0.75, 1.25), gen=gen * r.uniform(0.8, 1.15))

def isik(t, cx, cy, R, renkler, halkalar=7, gen=8, palet_dis=None):
    """İç içe fırça halkaları: ay / yıldız halesi"""
    r = t.r
    for i in range(halkalar, 0, -1):
        rr = R * i / halkalar
        n = max(8, int(2 * math.pi * rr / (gen * 1.2)))
        for k in range(n):
            a = 2 * math.pi * k / n + r.uniform(-0.1, 0.1)
            x, y = cx + math.cos(a) * rr, cy + math.sin(a) * rr
            renk = renkler[min(len(renkler) - 1, int((1 - i / halkalar) * len(renkler)))]
            t.darbe(x, y, halka_alani(cx, cy), titret(renk, r, 14), uz=gen * 2.2, gen=gen * r.uniform(0.8, 1.1), adim=2)

def ay(t, cx, cy, R):
    isik(t, cx, cy, R * 2.1, ["#24509f", "#3a74c2", "#93bbe3", "#d7e6f0", "#f7e27a"], halkalar=8, gen=R * 0.16)
    isik(t, cx, cy, R, ["#f2c230", "#f6d64a", "#f7e27a", "#fff1a8"], halkalar=5, gen=R * 0.2)
    # hilal: koyu ısırık
    isik(t, cx + R * 0.45, cy - R * 0.3, R * 0.72, ["#e9b11e", "#d9731f"], halkalar=3, gen=R * 0.17)

def yildiz(t, cx, cy, R):
    isik(t, cx, cy, R * 1.9, ["#3a74c2", "#6d9fd8", "#b9d3ea", "#eef0dc"], halkalar=4, gen=R * 0.28)
    isik(t, cx, cy, R, ["#f2c230", "#f7e27a", "#fff1a8"], halkalar=3, gen=R * 0.32)

# ── Gitar (tek kesikli genel elektro gitar, Les Paul biçimine yakın; marka ve başlık logosu yok) ─────────────
def catmull(pts, n=12, kapali=True):
    out = []; L = len(pts)
    rng = range(L) if kapali else range(L - 1)
    for i in rng:
        p0, p1, p2, p3 = pts[(i - 1) % L], pts[i], pts[(i + 1) % L], pts[(i + 2) % L]
        if not kapali:
            p0 = pts[max(0, i - 1)]; p3 = pts[min(L - 1, i + 2)]
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    return out

# Yerel koordinat (birim s = gövde yarı genişliği): gövde merkezi (0,0), sap yukarı (-y). Saat yönünde, sap birleşiminden.
GOVDE = [(-0.27, -0.98), (-0.62, -1.0), (-0.84, -0.72), (-0.8, -0.32), (-0.72, -0.08), (-0.92, 0.3), (-0.95, 0.68), (-0.62, 1.04), (0, 1.16),
         (0.62, 1.04), (0.95, 0.68), (0.92, 0.3), (0.74, -0.06), (0.82, -0.4), (0.74, -0.78), (0.6, -0.9), (0.46, -0.72), (0.27, -0.7)]
SAP = [(-0.15, -0.9), (0.15, -0.9), (0.125, -2.6), (-0.125, -2.6)]
BAS = [(-0.15, -2.55), (0.15, -2.55), (0.27, -3.05), (0.05, -3.25), (-0.24, -3.12)]

def gitar_maske(W, H, cx, cy, olcek, aci_der):
    m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m)
    s = olcek; ra = math.radians(aci_der)
    def don(p): return (cx + (p[0] * math.cos(ra) - p[1] * math.sin(ra)) * s, cy + (p[0] * math.sin(ra) + p[1] * math.cos(ra)) * s)
    parcalar = {"govde": [don(p) for p in catmull(GOVDE, 10)], "sap": [don(p) for p in SAP], "bas": [don(p) for p in catmull(BAS, 6)]}
    for p in parcalar.values(): d.polygon(p, fill=255)
    return m, parcalar, don

def _cizgi(t, a, b, renk, gen):
    t.d.line([(a[0] * t.ss, a[1] * t.ss), (b[0] * t.ss, b[1] * t.ss)], fill=hex2(renk) if isinstance(renk, str) else renk, width=max(1, int(gen * t.ss)))

def _dortgen(t, don, x0, y0, x1, y1, dolgu, kenar):
    P = [don((x0, y0)), don((x1, y0)), don((x1, y1)), don((x0, y1))]
    t.d.polygon([(x * t.ss, y * t.ss) for x, y in P], fill=hex2(dolgu), outline=hex2(kenar))

def gitar_boya(t, cx, cy, s, aci, govde_renk=SARI + TURUNCU, sap_renk=OKR, kontur=KONTUR, ic_gokyuzu=False, manyetik="#efe2b8"):
    W, H, r = t.W, t.H, t.r
    m, parcalar, don = gitar_maske(W, H, cx, cy, s, aci)
    px = m.load()
    ic = lambda x, y: 0 <= int(x) < W and 0 <= int(y) < H and px[int(x), int(y)] > 0
    gcx, gcy = don((0, 0.2))
    ra = math.radians(aci)
    govde_alan = lambda x, y: math.atan2(y - gcy, x - gcx) + math.pi / 2 + 0.3 * math.sin((x - y) * 0.025)
    sap_alan = lambda x, y: ra - math.pi / 2
    aralik = max(5, int(s * 0.07))
    sap_ust = don((0, -0.92))
    for y in range(0, H, aralik):
        for x in range(0, W, aralik):
            x2, y2 = x + r.uniform(-aralik / 2, aralik / 2), y + r.uniform(-aralik / 2, aralik / 2)
            if not ic(x2, y2): continue
            # yerel y (sap ekseni boyunca): gövde mi sap mı
            yl = ((x2 - cx) * math.sin(ra) * -1 + (y2 - cy) * math.cos(ra)) / s
            if yl > -0.92:
                d = math.hypot(x2 - gcx, y2 - gcy) / s
                if ic_gokyuzu:
                    renk = (GOK if 0.25 < d < 0.62 else GECE)[r.randrange(5)]
                else:
                    renk = (SARI[r.randrange(3, 5)] if d < 0.35 else govde_renk[r.randrange(len(govde_renk))]) if d < 0.82 else TURUNCU[r.randrange(1, 4)]
                t.darbe(x2, y2, govde_alan, titret(renk, r, 12), uz=aralik * 2.3, gen=aralik * 0.95)
            else:
                t.darbe(x2, y2, sap_alan, titret(sap_renk[r.randrange(len(sap_renk))], r, 10), uz=aralik * 2.0, gen=aralik * 0.85)
    # perdeler (açık ince) ve perde işaretleri
    for k in range(1, 15):
        yy = -0.92 - 1.68 * (1 - 0.94 ** k) / (1 - 0.94 ** 15)
        _cizgi(t, don((-0.13, yy)), don((0.13, yy)), "#e8d9a8", s * 0.012)
    # manyetikler (krem, koyu kenar), köprü, kuyruk, düğmeler
    for y0 in (-0.6, -0.08):
        _dortgen(t, don, -0.27, y0, 0.27, y0 + 0.24, manyetik, "#2a1d0c")
        for k in range(6):
            p = don((-0.19 + k * 0.076, y0 + 0.12)); rr = s * 0.016 * t.ss
            t.d.ellipse([p[0] * t.ss - rr, p[1] * t.ss - rr, p[0] * t.ss + rr, p[1] * t.ss + rr], fill=hex2("#8a7a50"))
    _dortgen(t, don, -0.3, 0.3, 0.3, 0.38, "#cfc6b0", "#2a1d0c")
    _dortgen(t, don, -0.33, 0.5, 0.33, 0.6, "#cfc6b0", "#2a1d0c")
    for (kx, ky) in [(0.45, 0.35), (0.62, 0.55), (0.42, 0.68), (0.6, 0.86)]:
        p = don((kx, ky)); rr = s * 0.07 * t.ss
        t.d.ellipse([p[0] * t.ss - rr, p[1] * t.ss - rr, p[0] * t.ss + rr, p[1] * t.ss + rr], fill=hex2("#d9a520"), outline=hex2("#3a2a0c"), width=max(1, int(s * 0.012 * t.ss)))
    # kontur: koyu mavi fırça (Van Gogh'un çevre çizgileri)
    for ad, p in parcalar.items():
        for i in range(len(p)):
            a, b = p[i], p[(i + 1) % len(p)]
            n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / (s * 0.07)))
            yon = math.atan2(b[1] - a[1], b[0] - a[0])
            for k in range(n):
                x = a[0] + (b[0] - a[0]) * k / n; y = a[1] + (b[1] - a[1]) * k / n
                t.darbe(x, y, lambda *_: yon, titret(kontur[r.randrange(2)], r, 8), uz=s * 0.1, gen=s * 0.05, adim=2, vurgu=False)
    # teller: eşikten kuyruğa
    for k in range(6):
        o = -0.075 + k * 0.03
        _cizgi(t, don((o * 0.85, -2.58)), don((o * 1.25, 0.55)), "#fff4c8", s * 0.01)
    # akort burguları
    for k in range(3):
        for sx in (-1, 1):
            p = don((sx * 0.29, -2.7 - k * 0.15)); rr = s * 0.045 * t.ss
            t.d.ellipse([p[0] * t.ss - rr, p[1] * t.ss - rr, p[0] * t.ss + rr, p[1] * t.ss + rr], fill=hex2("#e6dcc0"), outline=hex2("#2a1d0c"))
    return ic

def selvi(t, x0, taban, tepe, gen):
    """Alev gibi yükselen selvi"""
    r = t.r
    for i in range(int((taban - tepe) / 6)):
        y = taban - i * 6
        k = (y - tepe) / (taban - tepe)
        w = gen * (0.25 + 0.75 * k) * (1 + 0.15 * math.sin(y * 0.05))
        for _ in range(3):
            x = x0 + r.uniform(-w / 2, w / 2) + math.sin(y * 0.02) * gen * 0.15
            t.darbe(x, y, lambda xx, yy: -math.pi / 2 + 0.45 * math.sin(yy * 0.025 + xx * 0.03), titret(SELVI[r.randrange(5)], r, 10), uz=44, gen=gen * 0.055, adim=4, vurgu=True)

def tepe_palet(x, y, H): return TEPE[int((x * 0.013 + y * 0.02)) % len(TEPE)]
