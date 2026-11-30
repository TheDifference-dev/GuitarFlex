# Van Gogh marka dosyaları (30.11.2026, Arda: "1 Gece olsun, açık kağıt olsun"): Arda'nın kendi karakalem çizimi
# (scripts/kaynak/cizim-kaynak.png) Van Gogh fırça darbeleriyle yeniden boyanır (scripts/vangogh/: özgün, prosedürel; hazır
# görsel ya da tablo kopyalanmaz). Darbe yönü çizimin kenar teğetinden, renk parlaklığından (gece mavisi figür, sarı ay
# halesi, girdaplı gökyüzü). Tohumlu: her çalıştırmada aynı sonuç.
# Kullanım (sırayla): python3 scripts/marka-vangogh.py · node scripts/marka-vangogh-yazi.mjs · python3 scripts/marka-vangogh.py --sikistir
# Çıktılar: public/marka/{simge-512.png, simge.svg, simge-kucuk.svg, logo.png, kapak-genis.jpg, kapak.png, kapak.svg,
#           kapak-kare.png}, src/app/{icon.png, apple-icon.png}, desktop/{icon.png, icon.ico}
import base64, os, sys
from PIL import Image, ImageDraw

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(KOK, "scripts", "vangogh"))
from cizimden import boya  # noqa: E402

KAYNAK = os.path.join(KOK, "scripts", "kaynak", "cizim-kaynak.png")
MARKA = os.path.join(KOK, "public", "marka")
N = 1024


def yuvarlak(im, oran=0.225):
    b = im.width * 4
    m = Image.new("L", (b, b), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, b - 1, b - 1], radius=int(b * oran), fill=255)
    out = im.convert("RGBA")
    out.putalpha(m.resize(im.size, Image.LANCZOS))
    return out


def svg_sar(png_yolu, svg_yolu, boyut):
    with open(png_yolu, "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    with open(svg_yolu, "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{boyut}" height="{boyut}" viewBox="0 0 {boyut} {boyut}"><image width="{boyut}" height="{boyut}" href="data:image/png;base64,{b64}"/></svg>\n')


def main():
    # Simge: tam kare (1024), figür ve ay halesi
    ana = boya(KAYNAK, N, N, (0, 0, N), (N * 0.74, N * 0.5, N * 0.26), "gece", tohum=9).kaydet(os.path.join(MARKA, "_simge-1024.png"))
    # Küçük boyutlar: figür ve şapkaya kırpılmış ayrı çizim (darbe ölçeği küçük boyutta okunur kalsın diye büyük)
    kucuk = boya(KAYNAK, N, N, (-int(N * 0.12), -int(N * 0.02), int(N * 1.22)), (N * 0.78, N * 0.52, N * 0.28), "gece", tohum=9, olcek=1.3)
    kucuk = kucuk.kaydet(os.path.join(MARKA, "_simge-kucuk-1024.png"))
    def boyut(im, n):
        return im.resize((n, n), Image.LANCZOS)
    s512 = yuvarlak(boyut(ana, 512)); s512.save(os.path.join(MARKA, "simge-512.png"), optimize=True)
    s512.save(os.path.join(KOK, "desktop", "icon.png"), optimize=True)
    svg_sar(os.path.join(MARKA, "simge-512.png"), os.path.join(MARKA, "simge.svg"), 512)
    k128 = yuvarlak(boyut(kucuk, 128)); yol = os.path.join(MARKA, "_k128.png"); k128.save(yol, optimize=True)
    svg_sar(yol, os.path.join(MARKA, "simge-kucuk.svg"), 128); os.remove(yol)
    k128.save(os.path.join(MARKA, "logo.png"), optimize=True)
    yuvarlak(boyut(ana, 256)).save(os.path.join(KOK, "src", "app", "icon.png"), optimize=True)
    boyut(ana, 180).convert("RGB").save(os.path.join(KOK, "src", "app", "apple-icon.png"), optimize=True)
    ico = [yuvarlak(boyut(kucuk if n <= 48 else ana, n)) for n in (16, 24, 32, 48, 64, 128, 256)]
    ico[-1].save(os.path.join(KOK, "desktop", "icon.ico"), sizes=[(i.width, i.height) for i in ico], append_images=ico[:-1])
    # Ana sayfa kapağı (yazısız; başlık sayfada HTML): figür sağda ay halesinin önünde, solda girdaplı gökyüzü
    W, H = 1920, 900
    genis = boya(KAYNAK, W, H, (W - 980, -40, 980), (W - 330, 420, 250), "gece", tohum=21,
                 yildizlar=[(330, 130, 26), (720, 90, 20), (560, 300, 16), (120, 520, 18), (840, 640, 22), (430, 780, 14)]).kaydet(os.path.join(MARKA, "_kapak-genis.png"))
    genis.convert("RGB").save(os.path.join(MARKA, "kapak-genis.jpg"), quality=84, optimize=True, progressive=True)
    kare = boya(KAYNAK, 1080, 1080, (0, 40, 1080), (1080 * 0.74, 560, 300), "gece", tohum=31, yildizlar=[(90, 90, 20), (980, 120, 22)]).kaydet(os.path.join(MARKA, "_kapak-kare.png"))
    for f in ("_simge-1024.png", "_simge-kucuk-1024.png", "_kapak-genis.png", "_kapak-kare.png"):
        os.remove(os.path.join(MARKA, f))
    kare.save(os.path.join(MARKA, "_kare-yazisiz.png"))
    print("simge, logo, ico, kapak-genis.jpg tamam; kapak.png ve kapak-kare.png yazıyla: scripts/marka-vangogh-yazi.mjs")


def sikistir():
    """Büyük PNG'leri 256 renge indirir (fırça dokusunda fark görünmez, dosya ~4 kat küçülür) ve SVG sarmalarını yeniler"""
    for f in ["public/marka/simge-512.png", "desktop/icon.png", "src/app/icon.png", "public/marka/kapak.png", "public/marka/kapak-kare.png", "src/app/apple-icon.png"]:
        p = os.path.join(KOK, f)
        im = Image.open(p)
        q = im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG) if im.mode == "RGBA" else im.convert("RGB").quantize(256, dither=Image.Dither.FLOYDSTEINBERG)
        q.save(p, optimize=True)
    svg_sar(os.path.join(MARKA, "simge-512.png"), os.path.join(MARKA, "simge.svg"), 512)
    with open(os.path.join(MARKA, "kapak.png"), "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    with open(os.path.join(MARKA, "kapak.svg"), "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><image width="1600" height="900" href="data:image/png;base64,{b64}"/></svg>\n')


if __name__ == "__main__":
    sikistir() if "--sikistir" in sys.argv else main()
