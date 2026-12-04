// Günlük otomatik yedek: ana penceredeki tarayıcı depolamasının (localStorage) tamamı JSON olarak diske yazılır.
// İlerleme, ayarlar, Çalışma Defteri… hepsi localStorage'da ve http://127.0.0.1:47823 adresine bağlı; bu dosyalar
// adres değişse ya da depo silinse bile geri dönülebilecek bir kopya sağlar.
//
// Yer: <userData>/yedekler/guitarflex-YYYY-MM-DD.json (Dosya › "Yedek klasörünü aç"). Günde bir dosya; aynı gün
// alınan yeni yedek o günün dosyasının üzerine yazılır. En yeni 30 dosya tutulur, eskileri silinir.
// Ne zaman: ana pencere uygulamayı yükledikten kısa süre sonra, sonra 6 saatte bir ve kapanışta.
// Koruma: 2'den az anahtarlı (boş ya da yeni açılmış) depo yedeklenmez; o günün dosyasında çok daha fazla anahtar
// varsa (yarısından azı kaldıysa) üzerine yazılmaz — böylece boşalmış bir depo dolu yedeği silemez.
//
// Biçim:
//   { "uygulama": "GuitarFlex", "icerik": "tarayici-deposu", "surum": 1, "alindi": "<ISO zaman>",
//     "kaynak": "http://127.0.0.1:47823", "anahtarSayisi": N, "veri": { "<anahtar>": "<localStorage'daki metin>", … } }
// "veri" localStorage'ın birebir kopyasıdır (değerler metin olarak, sayfadaki gibi).
//
// Geri yükleme:
//   • Yalnız Çalışma Defteri: veri["gf-defter"] değerini ayrı bir .json dosyasına kaydedip Çalışma Defteri › İçe aktar.
//   • Hepsi: uygulamada Görünüm › Geliştirici araçları › Console'a şunu yapıştır (Y yerine dosyanın içeriği):
//       const Y = {…}; for (const [k, v] of Object.entries(Y.veri)) localStorage.setItem(k, v); location.reload();
//     (Var olan aynı adlı anahtarların üzerine yazar; yedekte olmayan anahtarlara dokunmaz.)

const { app } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const SAKLANAN = 30;
const EN_AZ_ANAHTAR = 2;
const ZAMAN_ASIMI_MS = 4000;
const DOSYA_DESENI = /^guitarflex-\d{4}-\d{2}-\d{2}\.json$/;

function klasor() {
  return path.join(app.getPath("userData"), "yedekler");
}

/** Yerel saate göre YYYY-MM-DD */
function gun(t = new Date()) {
  const iki = (n) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`;
}

function anahtarSayisiOku(dosya) {
  try {
    const y = JSON.parse(fs.readFileSync(dosya, "utf8"));
    return y && y.veri && typeof y.veri === "object" ? Object.keys(y.veri).length : 0;
  } catch {
    return 0;
  }
}

function eskileriSil(dizin) {
  const dosyalar = fs
    .readdirSync(dizin)
    .filter((n) => DOSYA_DESENI.test(n))
    .sort();
  for (const n of dosyalar.slice(0, Math.max(0, dosyalar.length - SAKLANAN))) {
    try {
      fs.unlinkSync(path.join(dizin, n));
    } catch (e) {
      console.warn("[yedek] eski yedek silinemedi:", n, e && e.message);
    }
  }
}

// Sayfada çalışır: localStorage'ın tamamı tek bir JSON metni olarak döner
const OKU = `(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k !== null) o[k] = localStorage.getItem(k);
  }
  return JSON.stringify(o);
})()`;

/**
 * wc: ana pencerenin webContents'i; kaynak: uygulamanın kök adresi (http://127.0.0.1:port).
 * Asla hata fırlatmaz; sorun olursa yalnız günlüğe yazar. Yazılan dosyanın yolunu ya da null döner.
 */
async function al(wc, kaynak) {
  try {
    if (!wc || wc.isDestroyed() || !kaynak) return null;
    // Yalnız uygulamanın kendi sayfası okunur (açılış ekranı ya da başka köken değil)
    let ayni = false;
    try {
      ayni = new URL(wc.getURL()).origin === new URL(kaynak).origin;
    } catch {}
    if (!ayni) return null;

    let zaman;
    const metin = await Promise.race([
      wc.executeJavaScript(OKU, true),
      new Promise((_, red) => {
        zaman = setTimeout(() => red(new Error("zaman aşımı")), ZAMAN_ASIMI_MS);
      }),
    ]).finally(() => clearTimeout(zaman));
    const veri = JSON.parse(String(metin));
    const sayi = Object.keys(veri).length;
    if (sayi < EN_AZ_ANAHTAR) {
      console.warn(`[yedek] depo neredeyse boş (${sayi} anahtar); yedek alınmadı`);
      return null;
    }

    const dizin = klasor();
    fs.mkdirSync(dizin, { recursive: true });
    const dosya = path.join(dizin, `guitarflex-${gun()}.json`);
    const onceki = fs.existsSync(dosya) ? anahtarSayisiOku(dosya) : 0;
    if (onceki >= EN_AZ_ANAHTAR && sayi * 2 < onceki) {
      console.warn(`[yedek] depo bugünkü yedekten çok küçük (${sayi} < ${onceki} anahtar); üzerine yazılmadı`);
      return null;
    }

    const icerik = JSON.stringify(
      { uygulama: "GuitarFlex", icerik: "tarayici-deposu", surum: 1, alindi: new Date().toISOString(), kaynak: new URL(kaynak).origin, anahtarSayisi: sayi, veri },
      null,
      1,
    );
    const gecici = dosya + ".tmp";
    fs.writeFileSync(gecici, icerik);
    fs.renameSync(gecici, dosya);
    eskileriSil(dizin);
    return dosya;
  } catch (e) {
    console.warn("[yedek] yedek alınamadı:", e && e.message ? e.message : e);
    return null;
  }
}

module.exports = { al, klasor, gun };
