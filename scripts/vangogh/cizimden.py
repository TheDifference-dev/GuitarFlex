"""Arda'nın karakalem çizimini (scripts/kaynak/cizim-kaynak.png) Van Gogh fırça darbeleriyle yeniden boyar.
Darbe yönü: figürde çizimin kenar teğeti (yapı tensörü), zeminde ışık halesi çevresinde halkalar + girdap.
Renk: parlaklığa göre palet (koyu → gece mavisi, orta → kobalt, açık → hale sarısı / krem)."""
import math, sys, random
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from ressam import Tuval, titret, hex2, girdap_alani, yildiz

def kilavuz(kaynak, W, H, yer):
    """Kılavuz parlaklık (0 koyu … 1 açık): kaynağı (x, y, boyut) yerine koyar, dışı açık zemin"""
    src = Image.open(kaynak).convert("L")
    zemin = Image.new("L", (W, H), 232)
    x, y, b = yer
    s = src.resize((b, b), Image.LANCZOS)
    # kaynağın kenarını zemine yumuşak karıştır
    m = Image.new("L", (b, b), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).rectangle([b * 0.04, b * 0.04, b * 0.96, b * 0.96], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(b * 0.04))
    zemin.paste(s, (x, y), m)
    return np.asarray(zemin, dtype=np.float32) / 255.0

def yonler(L, sigma=4):
    im = Image.fromarray((L * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))
    B = np.asarray(im, dtype=np.float32) / 255.0
    gy, gx = np.gradient(B)
    # yapı tensörü (yumuşatılmış): baskın kenar yönü
    def yum(a):
        # ayrık Gauss bulanıklığı (numpy; PIL kayan noktalı görüntüyü bulanıklaştırmıyor)
        sg = sigma * 1.5; k = np.arange(-int(3 * sg), int(3 * sg) + 1); g = np.exp(-k * k / (2 * sg * sg)); g /= g.sum()
        a = np.apply_along_axis(lambda v: np.convolve(v, g, mode="same"), 0, a)
        return np.apply_along_axis(lambda v: np.convolve(v, g, mode="same"), 1, a).astype(np.float32)
    jxx, jyy, jxy = yum(gx * gx), yum(gy * gy), yum(gx * gy)
    aci = 0.5 * np.arctan2(2 * jxy, jxx - jyy) + np.pi / 2  # kenar teğeti
    guc = np.sqrt((jxx - jyy) ** 2 + 4 * jxy ** 2)
    return aci, guc / (guc.max() + 1e-9), B

PALETLER = {
    # klasik: gece mavisi figür, sarı ay halesi, kenarlarda girdaplı gökyüzü
    "gece": dict(koyu=["#050a1c", "#0b1a3d", "#0e1f4a", "#10255a"], orta=["#1d3f8c", "#24509f", "#2b5fb0", "#3a74c2"],
                 acik=["#f2c230", "#f6d64a", "#f7e27a", "#fff1a8", "#eef0dc"], gok=["#16306f", "#1d3f8c", "#2b5fb0", "#3a74c2", "#5089cf", "#6d9fd8"],
                 vurgu=["#fff1a8", "#f7e27a", "#eef0dc"]),
    # ayçiçeği: turuncu-sarı zemin, figür gece mavisi
    "aycicegi": dict(koyu=["#06102a", "#0b1a3d", "#10255a"], orta=["#1d3f8c", "#2b5fb0", "#c95f1a"],
                     acik=["#f6d64a", "#f2c230", "#e9b11e", "#f7e27a", "#fff1a8"], gok=["#e8902a", "#d9731f", "#f0a63c", "#e9b11e", "#f2c230"],
                     vurgu=["#fff1a8", "#f7e27a"]),
    # gece-sıcak: lacivert gece, figür siyaha yakın mor-mavi, hale turuncu-sarı
    "selvi": dict(koyu=["#08120c", "#0f2418", "#0b1a3d", "#13301f"], orta=["#244d31", "#1d3f8c", "#2f5d3a"],
                  acik=["#f2c230", "#e8902a", "#f6d64a", "#f0a63c", "#fff1a8"], gok=["#0b1a3d", "#10255a", "#16306f", "#1d3f8c", "#24509f"],
                  vurgu=["#fff1a8", "#f7e27a"]),
}

def boya(kaynak, W, H, yer, hale, palet, tohum=5, olcek=1.0, yildizlar=()):
    P = PALETLER[palet]
    L = kilavuz(kaynak, W, H, yer)
    aci, guc, B = yonler(L, sigma=max(2, 4 * olcek))
    t = Tuval(W, H, ss=2, tohum=tohum, zemin=P["gok"][0])
    r = t.r
    hx, hy, hr = hale
    girdap = girdap_alani([(W * 0.15, H * 0.2, min(W, H) * 0.12, 1), (W * 0.85, H * 0.85, min(W, H) * 0.12, -1)], dalga=0.008)
    def aci_fn(x, y):
        xi, yi = min(W - 1, max(0, int(x))), min(H - 1, max(0, int(y)))
        if B[yi, xi] < 0.62 or guc[yi, xi] > 0.08: return float(aci[yi, xi])
        d = math.hypot(x - hx, y - hy)
        if d < hr * 1.6: return math.atan2(y - hy, x - hx) + math.pi / 2 + 0.15 * math.sin(d * 0.05)
        return girdap(x, y)
    def renk(x, y, ince=False):
        xi, yi = min(W - 1, max(0, int(x))), min(H - 1, max(0, int(y)))
        v = B[yi, xi] if not ince else L[yi, xi]
        if v < 0.22: return P["koyu"][r.randrange(len(P["koyu"]))]
        if v < 0.5: return P["orta"][r.randrange(len(P["orta"]))]
        if v < 0.7: return P["gok"][r.randrange(2, len(P["gok"]))]
        d = math.hypot(x - hx, y - hy) / hr
        if d < 1.6:
            # halkalar: sarı ve krem dönüşümlü, dışa doğru açık maviye
            halka = int(d * 7) % 3
            if d > 1.25: return P["gok"][r.randrange(3, len(P["gok"]))]
            return P["acik"][(halka + r.randrange(2)) % len(P["acik"])]
        return P["gok"][int((x * 0.6 + y) * 0.012 + math.sin(x * 0.01) * 2) % len(P["gok"])]
    def gecis(aralik, uz, gen, kosul=None, ince=False):
        pts = [(x + r.uniform(-aralik / 2, aralik / 2), y + r.uniform(-aralik / 2, aralik / 2)) for y in range(0, H, aralik) for x in range(0, W, aralik)]
        r.shuffle(pts)
        for x, y in pts:
            xi, yi = min(W - 1, max(0, int(x))), min(H - 1, max(0, int(y)))
            if kosul and not kosul(xi, yi): continue
            t.darbe(x, y, aci_fn, titret(renk(x, y, ince), r, 12), uz=uz * r.uniform(0.75, 1.2), gen=gen * r.uniform(0.85, 1.15))
    o = olcek
    gecis(int(13 * o), 30 * o, 12 * o)                                               # temel kat
    gecis(int(8 * o), 18 * o, 7 * o, lambda xi, yi: guc[yi, xi] > 0.04 or B[yi, xi] < 0.45)  # figür ve kenarlar
    gecis(int(4 * o), 9 * o, 3.2 * o, lambda xi, yi: guc[yi, xi] > 0.12, ince=True)    # ayrıntı: yüz, şapka, gitar
    # vurgular: kaynaktaki en açık ince çizgiler (gitar kenar bağı, manyetik, düğme) krem
    pts = [(x, y) for y in range(0, H, 3) for x in range(0, W, 3) if L[y, x] > 0.8 and B[y, x] < 0.5]
    for x, y in pts[::2]:
        t.darbe(x, y, aci_fn, titret(P["vurgu"][r.randrange(len(P["vurgu"]))], r, 8), uz=7 * o, gen=2.6 * o, adim=2, vurgu=False)
    # gökyüzü yıldızları: iç içe halkalı (yalnız figürün dışındaki açık zemine)
    for (x, y, rr) in yildizlar:
        yildiz(t, x, y, rr)
    return t
