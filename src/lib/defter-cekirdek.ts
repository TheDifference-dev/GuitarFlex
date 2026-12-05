// Çalışma Defteri: veri modeli ve saf işlevler (React ve tarayıcı yok; scripts/defter-testi.ts ile sınanır).
// Saklama, abonelik ve React kancası: ./defter.ts (localStorage anahtarı "gf-defter").
//
// Kural (v2): defterde yalnız kullanıcının İŞARETLEDİĞİ egzersiz ve şarkılar vardır. Bir kayıt dört eylemden biriyle
// açılır: "Öğrendim", "Öğreniyorum", "Takvime al" (planlı tarih) ya da "Listeye ekle" (Çalışma listem). Serbest notlar
// ("+ Not ekle") kullanıcı yazdığı için işaretli sayılır. Açmak, çalmak ya da Songsterr'de aramak kayıt AÇMAZ: çalma
// süresi ilerleme kaydına (Profil, günlük görevler) her zaman yazılır, deftere yalnız kayıt zaten varsa yazılır.
// Son işaret kaldırılınca: kaydın notu ya da çalışma süresi varsa kayıt SİLİNMEZ, işaretsiz not olarak kalır (Tümü
// filtresinde); hiçbir şeyi yoksa defterden çıkar. Arayüz silinen kaydı birkaç saniye "Geri al" ile geri getirebilir
// (bkz. geriYukle, components/defter/GeriAlBildirimi.tsx).
//
// Süre kaynakları ve günlük görevler (Profil › "Bugün: Egzersiz 0/20 dk, Serbest Çalışma"):
//  • Uygulamada ölçülen süre (oynatıcı çalarken) aynı saniye sayacından hem ilerleme kaydına (progress.ts) hem
//    deftere yazılır. Defter bu süreyi ilerleme kaydına YENİDEN yazmaz: görevler yalnız progress.ts'ten hesaplanır,
//    defterin ölçülen süresi onun bir alt kümesidir (çift sayma yok).
//  • Elle girilen süre (Songsterr'de çalınan şarkılar, "+ Not ekle") yalnız defterdedir; günlük görevlere yazılmaz.
//  • Takvimdeki günün toplamı: max(ilerleme kaydındaki ölçülen süre, defterin ölçülen süresi) + defterin elle süresi.
//
// Tarihler: gün anahtarları bilgisayarın YEREL saatine göre (YYYY-AA-GG) üretilir; toISOString (UTC) gün anahtarı
// için kullanılmaz, yoksa İstanbul'da gece 00:00–03:00 arası çalışma bir önceki güne yazılırdı.

export const DEFTER_SURUM = 3;

export type Tur = "egzersiz" | "sarki" | "serbest";
export type Durum = "devam" | "ogrendim";
export type GitarTuru = "elektro" | "akustik" | "klasik" | "bas";
export const GITAR_TURLERI: GitarTuru[] = ["elektro", "akustik", "klasik", "bas"];
export const GITAR_TURU_ADI: Record<GitarTuru, string> = { elektro: "Elektro", akustik: "Akustik", klasik: "Klasik", bas: "Bas" };
export const TUR_ADI: Record<Tur, string> = { egzersiz: "Egzersiz", sarki: "Şarkı", serbest: "Serbest not" };
export const DURUM_ADI: Record<Durum, string> = { devam: "Öğreniyorum", ogrendim: "Öğrendim" };
/** Profil › Bildiğim şarkılar: şarkının bilinen kısımları (serbest kısım da eklenebilir) */
export const SARKI_KISIMLARI = ["Intro", "Riff", "Kıta", "Nakarat", "1. Solo", "2. Solo", "Outro"];

/**
 * Part (şarkının kısmı) durumu, Arda'nın Excel'indeki renkler (05.12.2026): yeşil biliyorum, turuncu çalışıyorum,
 * sarı sırada (öğreneceğim), kırmızı zor / henüz değil. Renksiz part yoktur: yeni part bulunduğu bölüme göre
 * başlar (bkz. bolumunPartDurumu).
 */
export type PartDurum = "biliyorum" | "calisiyorum" | "sirada" | "zor";
export const PART_DURUMLARI: PartDurum[] = ["biliyorum", "calisiyorum", "sirada", "zor"];
export const PART_DURUM_ADI: Record<PartDurum, string> = { biliyorum: "Biliyorum", calisiyorum: "Çalışıyorum", sirada: "Sırada", zor: "Zor / henüz değil" };
export type Part = { ad: string; durum: PartDurum };
/** Parçasız renk (Excel'de part yazılmamış ama satır boyanmış): şarkının tamamı */
export const TAMAMI = "Tamamı";

/** Şarkı Arşivi bölümleri: Öğreniyorum (durum devam), Öğrendim (durum ogrendim), Arşiv (Çalışma listem) */
export type ArsivBolumu = "devam" | "ogrendim" | "arsiv";
export const ARSIV_BOLUMLERI: ArsivBolumu[] = ["devam", "ogrendim", "arsiv"];
export const ARSIV_BOLUMU_ADI: Record<ArsivBolumu, string> = { devam: "Öğreniyorum", ogrendim: "Öğrendim", arsiv: "Arşiv" };

export type Gitar = { id: string; ad: string; tur?: GitarTuru };

export type Oturum = {
  /** Yerel gün (YYYY-AA-GG) */
  tarih: string;
  /** Saniye */
  sure: number;
  gitar: string | null;
  kisim: string | null;
  /** BPM */
  tempo: number | null;
  /** Elle girildi (Songsterr, + Not ekle); yoksa uygulamada ölçüldü */
  elle?: boolean;
  /** Oturumun başladığı saat (0–23, yerel) */
  saat?: number;
  /** Son eklemenin zamanı (ms): ardışık eklemeler aynı oturumda birleşir */
  son?: number;
};

export type Kayit = {
  id: string;
  tur: Tur;
  baslik: string;
  /** Kurs adı ya da sanatçı */
  altBaslik: string;
  href: string;
  /** Çalışılan kısım: A / A′ / B / C ya da serbest metin (riff, solo, nakarat) */
  kisim: string | null;
  /** Son ölçü (1'den) */
  konum: number | null;
  /** Son çalınan tempo (BPM) */
  tempo: number | null;
  /** Son çalınan hız (%) */
  hiz: number | null;
  /** Son döngü aralığı (ölçü, 0'dan, kapsayıcı) */
  aralik: [number, number] | null;
  gitar: string | null;
  /** null: henüz işaretlenmedi (ör. yalnız açıldı ya da çalındı) */
  durum: Durum | null;
  not: string;
  /** Saniye; her zaman oturum sürelerinin toplamı */
  toplamSure: number;
  oturumlar: Oturum[];
  /** ISO zaman damgası (an; gün anahtarı değil) */
  guncellendi: string;
  olusturuldu: string;
  /** Uygulama dışında (Songsterr) son açılış */
  acildi?: string;
  /** "Takvime al": planlanan günler (YYYY-AA-GG, sıralı, tekrarsız) */
  planli: string[];
  /** Bildiği kısımlar: partlar'daki yeşiller (Profil › Bildiğim şarkılar; v2 uygulaması bunu okur) */
  kisimlar: string[];
  /** Partlar ve renkleri (Şarkı Arşivi: Intro yeşil, 1. Solo kırmızı …), sıralı, ada göre tekrarsız */
  partlar: Part[];
};

export type HaftalikPlan = {
  /** Pazartesi (0) … Pazar (6): hedef dakika; null = günlük hedef (Profil'deki Egzersiz görevi) */
  hedefDk: (number | null)[];
  /** Gün başına plan notu (ör. "sweep 4.1 + Metallica riff") */
  notlar: string[];
};

export type DefterVeri = {
  surum: typeof DEFTER_SURUM;
  kayitlar: Record<string, Kayit>;
  gitarlar: Gitar[];
  varsayilanGitar: string | null;
  plan: HaftalikPlan;
  /** "Çalışma listem": ileride çalışılacakların sıralı kayıt kimlikleri */
  liste: string[];
};

/** Bir kaydı oluşturmak için gereken sabit bilgiler */
export type KayitBilgisi = { id: string; tur: Tur; baslik: string; altBaslik: string; href: string };

/** Oturumla birlikte gelen son durum (verilmeyen alan değişmez) */
export type Ek = {
  kisim?: string | null;
  konum?: number | null;
  tempo?: number | null;
  hiz?: number | null;
  aralik?: [number, number] | null;
  gitar?: string | null;
  elle?: boolean;
};

export const GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
export const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const AY_ADLARI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

/** Oturumları birleştirme penceresi: son eklemeden bu kadar sonra gelen süre yeni oturum açar */
const BIRLESTIR_MS = 15 * 60 * 1000;

/* ───────────── Tarih (yerel) ───────────── */

const iki = (n: number) => String(n).padStart(2, "0");
/** Yerel gün anahtarı YYYY-AA-GG (UTC değil) */
export const yerelGun = (d: Date) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
/** Gün anahtarından yerel öğlen (gün aritmetiği yaz saati geçişlerinden etkilenmesin) */
export const gunTarihi = (g: string) => {
  const [y, a, d] = g.split("-").map(Number);
  return new Date(y, a - 1, d, 12);
};
/** Pazartesi 0 … Pazar 6 */
export const haftaGunu = (d: Date) => (d.getDay() + 6) % 7;
export function gunEkle(g: string, n: number): string {
  const d = gunTarihi(g);
  d.setDate(d.getDate() + n);
  return yerelGun(d);
}
/** Haftanın pazartesisi (yerel gün anahtarı) */
export const haftaBasi = (d: Date) => gunEkle(yerelGun(d), -haftaGunu(d));

/* ───────────── Boş veri ve göç ───────────── */

export const bosPlan = (): HaftalikPlan => ({ hedefDk: [null, null, null, null, null, null, null], notlar: ["", "", "", "", "", "", ""] });
export const bos = (): DefterVeri => ({ surum: DEFTER_SURUM, kayitlar: {}, gitarlar: [], varsayilanGitar: null, plan: bosPlan(), liste: [] });

type Ham = Record<string, unknown>;
const nesne = (x: unknown): x is Ham => !!x && typeof x === "object" && !Array.isArray(x);
const metin = (x: unknown, yedek = "") => (typeof x === "string" ? x : yedek);
const metinYaDaNull = (x: unknown) => (typeof x === "string" && x.trim() ? x : null);
const sayi = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : typeof x === "string" && x.trim() && Number.isFinite(Number(x)) ? Number(x) : null);
const pozitif = (x: unknown) => Math.max(0, Math.round(sayi(x) ?? 0));
const gunMu = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const TURLER: Tur[] = ["egzersiz", "sarki", "serbest"];

function oturumNormalize(x: unknown): Oturum | null {
  if (!nesne(x)) return null;
  // v0: {tarih|date, sure|seconds, ...}; tarih ISO zaman damgası olarak yazılmışsa yerel güne çevrilir
  let tarih = x.tarih ?? x.date;
  if (typeof tarih === "string" && !gunMu(tarih) && !Number.isNaN(Date.parse(tarih))) tarih = yerelGun(new Date(tarih));
  if (!gunMu(tarih)) return null;
  const sure = pozitif(x.sure ?? x.seconds);
  if (!sure) return null;
  const o: Oturum = { tarih, sure, gitar: metinYaDaNull(x.gitar), kisim: metinYaDaNull(x.kisim), tempo: sayi(x.tempo ?? x.bpm) };
  if (x.elle === true) o.elle = true;
  const saat = sayi(x.saat);
  if (saat !== null && saat >= 0 && saat < 24) o.saat = Math.floor(saat);
  const son = sayi(x.son);
  if (son !== null) o.son = son;
  return o;
}

function kayitNormalize(x: unknown, idYedek: string): Kayit | null {
  if (!nesne(x)) return null;
  const id = metin(x.id, idYedek);
  if (!id) return null;
  const tur = TURLER.includes(x.tur as Tur) ? (x.tur as Tur) : id.startsWith("egzersiz:") ? "egzersiz" : id.startsWith("sarki:") ? "sarki" : "serbest";
  const oturumlar = (Array.isArray(x.oturumlar) ? x.oturumlar : []).map(oturumNormalize).filter((o): o is Oturum => !!o);
  const ar = Array.isArray(x.aralik) && x.aralik.length === 2 ? x.aralik.map(sayi) : null;
  const simdi = new Date().toISOString();
  const durum = x.durum === "devam" || x.durum === "ogrendim" ? x.durum : null;
  const k: Kayit = {
    id,
    tur,
    baslik: metin(x.baslik, id),
    altBaslik: metin(x.altBaslik),
    href: metin(x.href),
    kisim: metinYaDaNull(x.kisim),
    konum: sayi(x.konum),
    tempo: sayi(x.tempo),
    hiz: sayi(x.hiz),
    aralik: ar && ar[0] !== null && ar[1] !== null ? [ar[0], ar[1]] : null,
    gitar: metinYaDaNull(x.gitar),
    durum,
    not: metin(x.not),
    toplamSure: oturumlar.reduce((n, o) => n + o.sure, 0),
    oturumlar,
    guncellendi: metin(x.guncellendi, simdi),
    olusturuldu: metin(x.olusturuldu, metin(x.guncellendi, simdi)),
    planli: metinListesi(x.planli).filter(gunMu).sort(),
    kisimlar: [],
    partlar: partListesi(x.partlar),
  };
  // v2'nin bildiği kısımları (ya da eski uygulamanın sonradan eklediği) yeşil part olur
  for (const ad of metinListesi(x.kisimlar).map((s) => s.slice(0, 40))) if (!k.partlar.some((p) => ayniAd(p.ad, ad))) k.partlar.push({ ad, durum: "biliyorum" });
  k.kisimlar = bilinenler(k.partlar);
  // v0'da oturumsuz yalnız toplam süre tutulmuş olabilir: süre kaybolmasın, tek oturuma dönüşür
  const eskiToplam = pozitif(x.toplamSure);
  if (!oturumlar.length && eskiToplam > 0) {
    k.oturumlar = [{ tarih: yerelGun(new Date(Date.parse(k.guncellendi) || Date.now())), sure: eskiToplam, gitar: k.gitar, kisim: k.kisim, tempo: k.tempo }];
    k.toplamSure = eskiToplam;
  }
  if (typeof x.acildi === "string") k.acildi = x.acildi;
  return k;
}

/** Karşılaştırma anahtarı: küçük harf, ı/i ayrımı yok ("INTRO", "Intro", "ıntro", "intro" aynı; Türkçe'de "I" → "ı") */
export const harfAnahtari = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i");
const ayniAd = (a: string, b: string) => harfAnahtari(a) === harfAnahtari(b);
const bilinenler = (p: Part[]) => p.filter((x) => x.durum === "biliyorum").map((x) => x.ad);
function partListesi(x: unknown): Part[] {
  const l: Part[] = [];
  for (const p of Array.isArray(x) ? x : []) {
    if (!nesne(p) || typeof p.ad !== "string" || !PART_DURUMLARI.includes(p.durum as PartDurum)) continue;
    const ad = p.ad.trim().slice(0, 40);
    if (ad && !l.some((y) => ayniAd(y.ad, ad))) l.push({ ad, durum: p.durum as PartDurum });
  }
  return l;
}

const metinListesi = (x: unknown) => [...new Set((Array.isArray(x) ? x : []).filter((s): s is string => typeof s === "string" && !!s.trim()).map((s) => s.trim()))];

/**
 * Saklanan veriyi bugünkü biçime çevirir. Bozuk ya da bilinmeyen alanlar atılır, kayıtlar kaybolmaz.
 *  • null / bozuk        → boş defter
 *  • v0 (dizi)           → kayıt listesi (ilk deneme biçimi: [{id, baslik, …}])
 *  • v0 (sürümsüz nesne) → {kayitlar: dizi | nesne, gitarlar: [ad | {ad}]}
 *  • v1                  → alanlar doğrulanır, toplam süre oturumlardan yeniden hesaplanır
 *  • v2                  → v1 + planlı tarihler, bilinen kısımlar ve Çalışma listem
 *  • v3                  → v2 + renkli partlar (bilinen kısımlar yeşil part olur; kisimlar yeşillerden türetilir)
 *  • daha yeni sürüm     → bilinen alanlar okunur (eski uygulama yeni yedeği açabilsin)
 * v2'den eski verilerde İŞARETSİZ kayıtlar (v1'in otomatik açtığı, durumu, planı, listesi ve notu olmayan
 * egzersiz/şarkı kayıtları) temizlenir: defter yalnız kullanıcının işaretlediklerini tutar (bkz. isaretli). v2'de
 * işaretsiz kayıtlar ancak kullanıcının işaretini kaldırdığı ve notu ya da süresi olan kayıtlardır: korunur (boş olanlar
 * çıkar, bkz. bosKayit).
 */
export function goc(ham: unknown): DefterVeri {
  const v = bos();
  if (!ham) return v;
  const kaynak: Ham = Array.isArray(ham) ? { kayitlar: ham } : nesne(ham) ? ham : {};
  const liste = Array.isArray(kaynak.kayitlar) ? kaynak.kayitlar.map((k, i) => [nesne(k) ? metin(k.id, `eski:${i}`) : `eski:${i}`, k] as const) : nesne(kaynak.kayitlar) ? Object.entries(kaynak.kayitlar) : [];
  for (const [id, k] of liste) {
    const n = kayitNormalize(k, id);
    if (n) v.kayitlar[n.id] = n;
  }
  v.liste = metinListesi(kaynak.liste).filter((id) => v.kayitlar[id]);
  const eski = sayi(kaynak.surum) === null || (sayi(kaynak.surum) ?? 0) < 2;
  for (const k of Object.values(v.kayitlar)) if (!isaretli(v, k) && (eski ? !k.not.trim() : bosKayit(k))) delete v.kayitlar[k.id];
  const gitarlar = Array.isArray(kaynak.gitarlar) ? kaynak.gitarlar : [];
  gitarlar.forEach((g, i) => {
    const ad = typeof g === "string" ? g : nesne(g) ? metin(g.ad) : "";
    if (!ad.trim()) return;
    const id = nesne(g) && typeof g.id === "string" && g.id ? g.id : `g${i + 1}`;
    if (v.gitarlar.some((x) => x.id === id)) return;
    const tur = nesne(g) && GITAR_TURLERI.includes(g.tur as GitarTuru) ? (g.tur as GitarTuru) : undefined;
    v.gitarlar.push(tur ? { id, ad: ad.trim(), tur } : { id, ad: ad.trim() });
  });
  const vars = metinYaDaNull(kaynak.varsayilanGitar);
  v.varsayilanGitar = vars && v.gitarlar.some((g) => g.id === vars) ? vars : null;
  if (nesne(kaynak.plan)) {
    const h = Array.isArray(kaynak.plan.hedefDk) ? kaynak.plan.hedefDk : [];
    const n = Array.isArray(kaynak.plan.notlar) ? kaynak.plan.notlar : [];
    v.plan = {
      hedefDk: Array.from({ length: 7 }, (_, i) => {
        const d = sayi(h[i]);
        return d === null ? null : Math.min(600, Math.max(0, Math.round(d)));
      }),
      notlar: Array.from({ length: 7 }, (_, i) => metin(n[i]).slice(0, 200)),
    };
  }
  return v;
}

/* ───────────── Kayıt işlemleri (hepsi yeni nesne döndürür) ───────────── */

function yeniKayit(b: KayitBilgisi, simdi: Date): Kayit {
  const t = simdi.toISOString();
  return { ...b, kisim: null, konum: null, tempo: null, hiz: null, aralik: null, gitar: null, durum: null, not: "", toplamSure: 0, oturumlar: [], guncellendi: t, olusturuldu: t, planli: [], kisimlar: [], partlar: [] };
}

/** Kayıt kullanıcı tarafından işaretlenmiş mi: durum, planlı gün, Çalışma listem ya da serbest not */
export const isaretli = (v: DefterVeri, k: Kayit) => k.tur === "serbest" || k.durum !== null || k.planli.length > 0 || v.liste.includes(k.id);

/** Kaydın kullanıcıya ait içeriği yok mu: not ve çalışma süresi yok */
export const bosKayit = (k: Kayit) => !k.not.trim() && k.toplamSure === 0 && k.oturumlar.length === 0;

/** İşareti kalmayan kayıt: notu ya da süresi varsa işaretsiz not olarak kalır, boşsa defterden çıkar */
function temizle(v: DefterVeri, id: string): DefterVeri {
  const k = v.kayitlar[id];
  return k && !isaretli(v, k) && bosKayit(k) ? kayitSil(v, id) : v;
}

/**
 * "Geri al": silinen kayıtları (işaretleri, notu, oturumlarıyla, silinmeden önceki halleriyle) geri koyar; Çalışma
 * listem'deyse eski sırasına döner. Arada eklenen bir kayıt aynı kimlikle varsa ona dokunulmaz.
 */
export function geriYukle(v: DefterVeri, silinenler: { kayit: Kayit; sira: number }[]): DefterVeri {
  const kayitlar = { ...v.kayitlar };
  let liste = [...v.liste];
  for (const { kayit, sira } of silinenler) {
    if (kayitlar[kayit.id]) continue;
    kayitlar[kayit.id] = kayit;
    if (sira >= 0 && !liste.includes(kayit.id)) liste = [...liste.slice(0, sira), kayit.id, ...liste.slice(sira)];
  }
  return { ...v, kayitlar, liste };
}

function kayitAl(v: DefterVeri, b: KayitBilgisi, simdi: Date): Kayit {
  const k = v.kayitlar[b.id];
  // Başlık ve bağlantı içerik değişince güncellenir (ders adı değişmiş olabilir)
  return k ? { ...k, baslik: b.baslik || k.baslik, altBaslik: b.altBaslik || k.altBaslik, href: b.href || k.href } : yeniKayit(b, simdi);
}

function ekUygula(k: Kayit, ek: Ek) {
  if (ek.kisim) k.kisim = ek.kisim;
  if (ek.konum !== undefined && ek.konum !== null) k.konum = ek.konum;
  if (ek.tempo) k.tempo = ek.tempo;
  if (ek.hiz) k.hiz = ek.hiz;
  if (ek.aralik !== undefined) k.aralik = ek.aralik;
  if (ek.gitar !== undefined) k.gitar = ek.gitar;
}

/** Kayıt için kullanılacak gitar: kaydın kendi gitarı, yoksa varsayılan gitar */
export const kayitGitari = (v: DefterVeri, k?: Kayit | null) => (k?.gitar && v.gitarlar.some((g) => g.id === k.gitar) ? k.gitar : v.varsayilanGitar);

/**
 * Süre ekler (saniye). Kayıt YOKSA ya da işareti kaldırılmışsa (ölçülen süre için) HİÇBİR ŞEY YAPMAZ (defter yalnız işaretlenenleri tutar; süre ilerleme kaydına
 * ayrıca yazılır). Aynı gün, aynı gitar, aynı kısım ve aynı kaynakla (ölçülen / elle) son eklemeden 15 dk içinde
 * gelen süre son oturumla birleşir. 0 sn: yalnız son durum (konum, hız…) güncellenir.
 */
export function sureEkle(v: DefterVeri, b: KayitBilgisi, saniye: number, ek: Ek = {}, simdi = new Date()): DefterVeri {
  const sn = Math.max(0, Math.round(saniye));
  const var_ = v.kayitlar[b.id];
  // İşareti kaldırılmış (işaretsiz not olarak duran) kayda ölçülen süre yazılmaz; elle girilen süre yazılabilir
  if (!var_ || (!isaretli(v, var_) && !ek.elle)) return v;
  const k = kayitAl(v, b, simdi);
  ekUygula(k, ek);
  if (sn) {
    const tarih = yerelGun(simdi);
    const gitar = ek.gitar !== undefined ? ek.gitar : kayitGitari(v, k);
    const kisim = k.kisim;
    const elle = !!ek.elle;
    const oturumlar = [...k.oturumlar];
    const son = oturumlar[oturumlar.length - 1];
    if (son && son.tarih === tarih && son.gitar === gitar && son.kisim === kisim && !!son.elle === elle && son.son !== undefined && simdi.getTime() - son.son <= BIRLESTIR_MS) {
      oturumlar[oturumlar.length - 1] = { ...son, sure: son.sure + sn, tempo: ek.tempo ?? son.tempo, son: simdi.getTime() };
    } else {
      const o: Oturum = { tarih, sure: sn, gitar, kisim, tempo: ek.tempo ?? k.tempo ?? null, saat: simdi.getHours(), son: simdi.getTime() };
      if (elle) o.elle = true;
      oturumlar.push(o);
    }
    k.oturumlar = oturumlar;
    k.toplamSure = oturumlar.reduce((n, o) => n + o.sure, 0);
  }
  k.guncellendi = simdi.toISOString();
  return { ...v, kayitlar: { ...v.kayitlar, [k.id]: k } };
}

/** Uygulama dışında açılan şarkı (Songsterr): defterdeyse "açıldı" zamanı yazılır (kayıt açmaz), süresi elle girilir */
export function kayitAc(v: DefterVeri, b: KayitBilgisi, simdi = new Date()): DefterVeri {
  if (!v.kayitlar[b.id]) return v;
  const k = kayitAl(v, b, simdi);
  k.acildi = simdi.toISOString();
  k.guncellendi = k.acildi;
  return { ...v, kayitlar: { ...v.kayitlar, [k.id]: k } };
}

/**
 * Durum düğmesi ("Öğrendim" / "Öğreniyorum"): kayıt yoksa açılır. null işareti kaldırır; başka işaret (plan, liste)
 * kalmadıysa kayıt defterden çıkar. Kısım verilirse kayda yazılır.
 */
export function durumAyarla(v: DefterVeri, b: KayitBilgisi, durum: Durum | null, kisim?: string | null, simdi = new Date()): DefterVeri {
  if (durum === null && !v.kayitlar[b.id]) return v;
  const k = kayitAl(v, b, simdi);
  k.durum = durum;
  if (kisim !== undefined) k.kisim = kisim && kisim.trim() ? kisim.trim() : null;
  k.guncellendi = simdi.toISOString();
  return temizle({ ...v, kayitlar: { ...v.kayitlar, [k.id]: k } }, k.id);
}

/* ───────────── Takvime al, Çalışma listem, bildiğim kısımlar ───────────── */

/** "Takvime al": seçilen gün kayda plan olarak düşer (kayıt yoksa açılır) */
export function planaEkle(v: DefterVeri, b: KayitBilgisi, tarih: string, simdi = new Date()): DefterVeri {
  if (!gunMu(tarih)) return v;
  const k = kayitAl(v, b, simdi);
  if (k.planli.includes(tarih)) return v.kayitlar[b.id] ? v : { ...v, kayitlar: { ...v.kayitlar, [k.id]: k } };
  k.planli = [...k.planli, tarih].sort();
  k.guncellendi = simdi.toISOString();
  return { ...v, kayitlar: { ...v.kayitlar, [k.id]: k } };
}
/** Planlı günü kaldırır; son işaretse kayıt çıkar */
export function plandanKaldir(v: DefterVeri, id: string, tarih: string, simdi = new Date()): DefterVeri {
  const k = v.kayitlar[id];
  if (!k || !k.planli.includes(tarih)) return v;
  return temizle({ ...v, kayitlar: { ...v.kayitlar, [id]: { ...k, planli: k.planli.filter((t) => t !== tarih), guncellendi: simdi.toISOString() } } }, id);
}
/** Kaydın en yakın planlı günü: bugünden sonraki ilk gün, yoksa son geçmiş gün */
export const yakinPlan = (k: Kayit, bugun: string) => k.planli.find((t) => t >= bugun) ?? k.planli[k.planli.length - 1] ?? null;
/** Bir güne planlanan kayıtlar */
export const gununPlanlari = (v: DefterVeri, tarih: string) => Object.values(v.kayitlar).filter((k) => k.planli.includes(tarih));

/** "Listeye ekle": Çalışma listem'in sonuna eklenir (kayıt yoksa açılır) */
export function listeyeEkle(v: DefterVeri, b: KayitBilgisi, simdi = new Date()): DefterVeri {
  if (v.liste.includes(b.id)) return v;
  const k = kayitAl(v, b, simdi);
  k.guncellendi = simdi.toISOString();
  return { ...v, kayitlar: { ...v.kayitlar, [k.id]: k }, liste: [...v.liste, k.id] };
}
/** Listeden çıkarır; son işaretse kayıt çıkar */
export function listedenCikar(v: DefterVeri, id: string): DefterVeri {
  if (!v.liste.includes(id)) return v;
  return temizle({ ...v, liste: v.liste.filter((x) => x !== id) }, id);
}
/** Liste sırasını değiştirir: kaydı `hedef` sırasına taşır (0'dan; sınırlanır) */
export function listeTasi(v: DefterVeri, id: string, hedef: number): DefterVeri {
  const i = v.liste.indexOf(id);
  if (i < 0) return v;
  const liste = [...v.liste];
  liste.splice(i, 1);
  const j = Math.max(0, Math.min(liste.length, Math.round(hedef)));
  if (j === i) return v;
  liste.splice(j, 0, id);
  return { ...v, liste };
}
/** Profil › Bildiğim şarkılar: bilinen kısmı aç (yeşil part) / kapa (part kalkar); kayıt yoksa açılmaz */
export function bilinenKisim(v: DefterVeri, id: string, kisim: string, acik: boolean, simdi = new Date()): DefterVeri {
  const k = v.kayitlar[id];
  if (!k || acik === k.kisimlar.some((x) => ayniAd(x, kisim.trim()))) return v;
  return partAyarla(v, id, kisim, acik ? "biliyorum" : null, simdi);
}

/* ───────────── Şarkı Arşivi: partlar ve bölümler ───────────── */

/** Partı ekler ya da rengini değiştirir; durum null ise kaldırır (ad büyük/küçük harf duyarsız). Kayıt yoksa açılmaz. */
export function partAyarla(v: DefterVeri, id: string, ad: string, durum: PartDurum | null, simdi = new Date()): DefterVeri {
  const k = v.kayitlar[id];
  const temiz = ad.trim().replace(/\s+/g, " ").slice(0, 40);
  if (!k || !temiz) return v;
  const i = k.partlar.findIndex((p) => ayniAd(p.ad, temiz));
  if (durum === null ? i < 0 : i >= 0 && k.partlar[i].durum === durum) return v;
  const partlar = durum === null ? k.partlar.filter((_, j) => j !== i) : i >= 0 ? k.partlar.map((p, j) => (j === i ? { ...p, durum } : p)) : [...k.partlar, { ad: temiz, durum }];
  return { ...v, kayitlar: { ...v.kayitlar, [id]: { ...k, partlar, kisimlar: bilinenler(partlar), guncellendi: simdi.toISOString() } } };
}
/** Part rengini sıradakine çevirir: yeşil → turuncu → sarı → kırmızı → yeşil */
export const sonrakiPartDurumu = (d: PartDurum) => PART_DURUMLARI[(PART_DURUMLARI.indexOf(d) + 1) % PART_DURUMLARI.length];
/** Yeni partın rengi bulunduğu bölümden: Öğrendim yeşil, Öğreniyorum turuncu, Arşiv sarı */
export const bolumunPartDurumu = (b: ArsivBolumu | null): PartDurum => (b === "ogrendim" ? "biliyorum" : b === "arsiv" ? "sirada" : "calisiyorum");

/** Şarkının arşivdeki bölümü: durum (Öğreniyorum / Öğrendim), yoksa Çalışma listem'deyse Arşiv */
export const arsivBolumu = (v: DefterVeri, k: Kayit): ArsivBolumu | null => k.durum ?? (v.liste.includes(k.id) ? "arsiv" : null);

/** Şarkıyı bir bölüme taşır (kayıt yoksa açılır): Arşiv'e giden Çalışma listem'in sonuna eklenir, durumu kalkar; Öğreniyorum / Öğrendim'e giden listeden çıkar */
export function arsiveTasi(v: DefterVeri, b: KayitBilgisi, hedef: ArsivBolumu, simdi = new Date()): DefterVeri {
  if (hedef === "arsiv") return durumAyarla(listeyeEkle(v, b, simdi), b, null, undefined, simdi);
  const k = v.kayitlar[b.id];
  const ara = k && k.durum === hedef ? v : durumAyarla(v, b, hedef, undefined, simdi);
  return listedenCikar(ara, b.id);
}
/** Şarkıyı arşivden çıkarır (Öğreniyorum, Öğrendim ve Arşiv); planı ya da notu yoksa defterden de çıkar */
export const arsivdenCikar = (v: DefterVeri, b: KayitBilgisi) => listedenCikar(durumAyarla(v, b, null), b.id);

const PART_ADLARI: [RegExp, string][] = [
  [/^(intro|ıntro|giriş|giris)$/, "Intro"],
  [/^riff(s|ler)?$/, "Riff"],
  [/^(kıta|kita|verse)$/, "Kıta"],
  [/^(nakarat|chorus)$/, "Nakarat"],
  [/^solo$/, "Solo"],
  [/^outro$/, "Outro"],
  [/^(rhythm|rhytm|rhtym|ritim)$/, "Ritim"],
  [/^(arpej|arpeggio)$/, "Arpej"],
  [/^(köprü|kopru|bridge)$/, "Köprü"],
  [/^(tamamı|tamami|hepsi)$/, TAMAMI],
];
/** Yazılan part adını düzene sokar: "1.solo" → "1. Solo", "ıntro" → "Intro", "riffs" → "Riff"; bilinmeyen ad büyük harfle başlar */
export function partAdi(s: string): string {
  const t = s.trim().replace(/\s+/g, " ").slice(0, 40);
  const a = harfAnahtari(t).replace(/[\s.]/g, "");
  const no = a.match(/^(\d)solo$/);
  if (no) return `${no[1]}. Solo`;
  for (const [r, ad] of PART_ADLARI) if (r.test(a)) return ad;
  return t.charAt(0).toLocaleUpperCase("tr") + t.slice(1);
}
const bilinenPart = (s: string) => PART_ADLARI.some(([r]) => r.test(harfAnahtari(s).replace(/[\s.]/g, ""))) || /^\d\.?solo$/i.test(s.replace(/\s/g, ""));
/** Part hücresini ayırır: "Intro/Solo", "1.solo/2. solo", "intro solo", "part3-2.solo" → ayrı partlar (tekrarsız, düzenli adla) */
export function partlariAyir(metinIc: string): string[] {
  const l: string[] = [];
  for (const parca of metinIc.split(/[\/,;+|&]|-/)) {
    const t = parca.trim();
    if (!t) continue;
    const kelimeler = t.split(/\s+/);
    for (const x of kelimeler.length > 1 && kelimeler.every(bilinenPart) ? kelimeler : [t]) {
      const ad = partAdi(x);
      if (ad && !l.some((y) => ayniAd(y, ad))) l.push(ad);
    }
  }
  return l;
}

/** Excel'den alınan şarkı: kayıt bilgisi, bölüm ve partlar */
export type AlinanSarki = { bilgi: KayitBilgisi; bolum: ArsivBolumu; partlar: Part[] };
/**
 * Excel'den (dosya ya da yapıştırma) gelen şarkıları arşive işler. Aynı şarkı birden çok kez gelirse (Excel'de hem
 * BİLİNEN hem ARŞİV) tek kayıt olur: bölümü Öğrendim > Öğreniyorum > Arşiv önceliğiyle seçilir, partları birleşir.
 * Defterde zaten olan şarkının bölümü değişir, partlarına yenileri eklenir, aynı adlı partın rengi Excel'deki olur.
 */
export function sarkilariIsle(v: DefterVeri, sarkilar: AlinanSarki[], simdi = new Date()): DefterVeri {
  const oncelik = (b: ArsivBolumu) => (["ogrendim", "devam", "arsiv"] as ArsivBolumu[]).indexOf(b);
  const tek = new Map<string, AlinanSarki>();
  for (const s of sarkilar) {
    const o = tek.get(s.bilgi.id);
    if (!o) tek.set(s.bilgi.id, { ...s, partlar: [...s.partlar] });
    else {
      if (oncelik(s.bolum) < oncelik(o.bolum)) o.bolum = s.bolum;
      for (const p of s.partlar) if (!o.partlar.some((x) => ayniAd(x.ad, p.ad))) o.partlar.push(p);
    }
  }
  let veri = v;
  for (const s of tek.values()) {
    veri = arsiveTasi(veri, s.bilgi, s.bolum, simdi);
    for (const p of s.partlar) veri = partAyarla(veri, s.bilgi.id, p.ad, p.durum, simdi);
  }
  return veri;
}

export type KayitYamasi = Partial<Pick<Kayit, "not" | "gitar" | "kisim" | "baslik" | "altBaslik" | "durum">>;
export function kayitGuncelle(v: DefterVeri, id: string, yama: KayitYamasi, simdi = new Date()): DefterVeri {
  const k = v.kayitlar[id];
  if (!k) return v;
  const y = { ...yama };
  if (y.kisim !== undefined) y.kisim = y.kisim && y.kisim.trim() ? y.kisim.trim() : null;
  return { ...v, kayitlar: { ...v.kayitlar, [id]: { ...k, ...y, guncellendi: simdi.toISOString() } } };
}

export function kayitSil(v: DefterVeri, id: string): DefterVeri {
  if (!v.kayitlar[id]) return v;
  const kayitlar = { ...v.kayitlar };
  delete kayitlar[id];
  return { ...v, kayitlar, liste: v.liste.filter((x) => x !== id) };
}

/** Elle kayıt ("+ Not ekle"): serbest başlık, kısım, gitar, süre (sn), durum, not */
export function elleEkle(
  v: DefterVeri,
  g: { baslik: string; kisim?: string | null; gitar?: string | null; sure?: number; durum?: Durum | null; not?: string; altBaslik?: string },
  simdi = new Date(),
): { veri: DefterVeri; id: string } {
  let id = `serbest:${simdi.getTime().toString(36)}`;
  for (let i = 2; v.kayitlar[id]; i++) id = `serbest:${simdi.getTime().toString(36)}-${i}`;
  const b: KayitBilgisi = { id, tur: "serbest", baslik: g.baslik.trim() || "Serbest çalışma", altBaslik: g.altBaslik?.trim() ?? "", href: "" };
  let veri = { ...v, kayitlar: { ...v.kayitlar, [id]: { ...yeniKayit(b, simdi), kisim: g.kisim?.trim() || null, gitar: g.gitar ?? v.varsayilanGitar, durum: g.durum ?? null, not: g.not ?? "" } } };
  if (g.sure) veri = sureEkle(veri, b, g.sure, { elle: true, gitar: g.gitar ?? v.varsayilanGitar }, simdi);
  return { veri, id };
}

/* ───────────── Gitarlar ───────────── */

export function gitarEkle(v: DefterVeri, ad: string, tur?: GitarTuru): { veri: DefterVeri; id: string } {
  let n = v.gitarlar.length + 1;
  while (v.gitarlar.some((g) => g.id === `g${n}`)) n++;
  const id = `g${n}`;
  const g: Gitar = tur ? { id, ad: ad.trim() || `Gitar ${n}`, tur } : { id, ad: ad.trim() || `Gitar ${n}` };
  return { veri: { ...v, gitarlar: [...v.gitarlar, g], varsayilanGitar: v.varsayilanGitar ?? id }, id };
}
export function gitarGuncelle(v: DefterVeri, id: string, yama: Partial<Omit<Gitar, "id">>): DefterVeri {
  return { ...v, gitarlar: v.gitarlar.map((g) => (g.id === id ? { ...g, ...yama, ad: (yama.ad ?? g.ad).trim() || g.ad } : g)) };
}
/** Gitar silinir; kayıtlardaki seçim kalkar, geçmiş oturumlar gitar kimliğini korur ("silinmiş gitar") */
export function gitarSil(v: DefterVeri, id: string): DefterVeri {
  const kayitlar = Object.fromEntries(Object.entries(v.kayitlar).map(([k, x]) => [k, x.gitar === id ? { ...x, gitar: null } : x]));
  const gitarlar = v.gitarlar.filter((g) => g.id !== id);
  return { ...v, kayitlar, gitarlar, varsayilanGitar: v.varsayilanGitar === id ? (gitarlar[0]?.id ?? null) : v.varsayilanGitar };
}
export const varsayilanAyarla = (v: DefterVeri, id: string | null): DefterVeri => ({ ...v, varsayilanGitar: id && v.gitarlar.some((g) => g.id === id) ? id : null });

/* ───────────── Haftalık plan ───────────── */

export function planAyarla(v: DefterVeri, gun: number, yama: { hedefDk?: number | null; not?: string }): DefterVeri {
  const hedefDk = [...v.plan.hedefDk];
  const notlar = [...v.plan.notlar];
  if (yama.hedefDk !== undefined) hedefDk[gun] = yama.hedefDk === null ? null : Math.min(600, Math.max(0, Math.round(yama.hedefDk)));
  if (yama.not !== undefined) notlar[gun] = yama.not.slice(0, 200);
  return { ...v, plan: { hedefDk, notlar } };
}
/** Günün hedefi (sn): plandaki dakika, yoksa günlük hedef */
export const gunHedefi = (v: DefterVeri, tarih: string, varsayilanDk: number) => (v.plan.hedefDk[haftaGunu(gunTarihi(tarih))] ?? varsayilanDk) * 60;

/* ───────────── Hesaplar ───────────── */

export type GunDefteri = { olculen: number; elle: number };

/** Gün → defterdeki ölçülen ve elle süre (sn) */
export function gunlukToplamlar(v: DefterVeri): Map<string, GunDefteri> {
  const m = new Map<string, GunDefteri>();
  for (const k of Object.values(v.kayitlar))
    for (const o of k.oturumlar) {
      const g = m.get(o.tarih) ?? { olculen: 0, elle: 0 };
      if (o.elle) g.elle += o.sure;
      else g.olculen += o.sure;
      m.set(o.tarih, g);
    }
  return m;
}

/**
 * Günün toplam çalışması (sn). İlerleme kaydı (günlük görevlerin kaynağı) ölçülen süreyi zaten içerir; defterin
 * ölçülen süresi onun alt kümesidir. İkisinden büyüğü alınır (ör. defter başka bilgisayardan içe aktarıldıysa),
 * elle girilen süre eklenir. Böylece aynı saniye iki kez sayılmaz.
 */
export const gunToplami = (d: GunDefteri | undefined, ilerlemeSn = 0) => Math.max(ilerlemeSn, d?.olculen ?? 0) + (d?.elle ?? 0);

/** Takvim yoğunluğu: 0 boş, 1–5 kademe (1–9 dk, 10–19, 20–39, 40–59, 60+) */
export const KADEME_ESIKLERI_DK = [1, 10, 20, 40, 60];
export function kademe(sn: number): number {
  const dk = sn / 60;
  let k = 0;
  KADEME_ESIKLERI_DK.forEach((e, i) => {
    if (dk >= e) k = i + 1;
  });
  return sn > 0 && k === 0 ? 1 : k;
}

/** Tarih aralığında [bas, bit] (kapsayıcı) gitar başına süre (sn); null = gitarsız */
export function gitarBasina(v: DefterVeri, bas: string, bit: string): Map<string | null, number> {
  const m = new Map<string | null, number>();
  for (const k of Object.values(v.kayitlar))
    for (const o of k.oturumlar) if (o.tarih >= bas && o.tarih <= bit) m.set(o.gitar, (m.get(o.gitar) ?? 0) + o.sure);
  return m;
}

export type GunOturumu = Oturum & { kayit: Kayit };
/** Bir günün oturumları (en yenisi önce) */
export function gununOturumlari(v: DefterVeri, tarih: string): GunOturumu[] {
  const out: GunOturumu[] = [];
  for (const k of Object.values(v.kayitlar)) for (const o of k.oturumlar) if (o.tarih === tarih) out.push({ ...o, kayit: k });
  return out.sort((a, b) => (b.son ?? 0) - (a.son ?? 0));
}

export type HaftaOzeti = { gunler: { tarih: string; sn: number; hedef: number; tamam: boolean }[]; toplam: number; hedefToplam: number; yuzde: number; seri: number };

/**
 * Bu haftanın (pazartesiden) özeti ve hedef serisi: günlük hedefin tutturulduğu art arda günler (bugün henüz
 * tutturulmadıysa dünden geriye sayılır; hedefi 0 olan dinlenme günleri seriyi bozmaz, artırmaz).
 */
export function haftaOzeti(v: DefterVeri, ilerleme: Map<string, number>, bugun: Date, varsayilanDk: number): HaftaOzeti {
  const defter = gunlukToplamlar(v);
  const toplamOf = (t: string) => gunToplami(defter.get(t), ilerleme.get(t) ?? 0);
  const bas = haftaBasi(bugun);
  const gunler = Array.from({ length: 7 }, (_, i) => {
    const tarih = gunEkle(bas, i);
    const sn = toplamOf(tarih);
    const hedef = gunHedefi(v, tarih, varsayilanDk);
    return { tarih, sn, hedef, tamam: hedef > 0 ? sn >= hedef : sn > 0 };
  });
  const toplam = gunler.reduce((n, g) => n + g.sn, 0);
  const hedefToplam = gunler.reduce((n, g) => n + g.hedef, 0);
  let seri = 0;
  let t = yerelGun(bugun);
  const tuttu = (x: string) => {
    const h = gunHedefi(v, x, varsayilanDk);
    return h > 0 ? toplamOf(x) >= h : null;
  };
  if (tuttu(t) !== true) t = gunEkle(t, -1);
  for (let i = 0; i < 400; i++, t = gunEkle(t, -1)) {
    const r = tuttu(t);
    if (r === false) break;
    if (r === true) seri++;
  }
  return { gunler, toplam, hedefToplam, yuzde: hedefToplam ? Math.round((toplam / hedefToplam) * 100) : 0, seri };
}

/* ───────────── Liste ───────────── */

export type FiltreDurum = "devam" | "ogrendim" | "liste" | "takvim" | "tumu";
export type Filtre = { durum: FiltreDurum; tur: Tur | ""; gitar: string; q: string; sira: "son" | "cok" };
/** Defter tablosunun filtresi uyuyor mu: Öğreniyorum / Öğrendim / Listem / Takvimde / Tümü */
export const filtreyeUyar = (v: DefterVeri, k: Kayit, d: FiltreDurum) =>
  d === "tumu" || (d === "liste" ? v.liste.includes(k.id) : d === "takvim" ? k.planli.length > 0 : k.durum === d);
/** Listem filtresinde liste sırası, Takvimde filtresinde en yakın plan, diğerlerinde seçilen sıra */
export function listele(v: DefterVeri, f: Filtre, bugun = yerelGun(new Date())): Kayit[] {
  const igne = f.q.trim().toLocaleLowerCase("tr");
  const out = Object.values(v.kayitlar).filter(
    (k) =>
      filtreyeUyar(v, k, f.durum) &&
      (!f.tur || k.tur === f.tur) &&
      (!f.gitar || (f.gitar === "-" ? !k.gitar && !k.oturumlar.some((o) => o.gitar) : k.gitar === f.gitar || k.oturumlar.some((o) => o.gitar === f.gitar))) &&
      (!igne || `${k.baslik} ${k.altBaslik} ${k.kisim ?? ""} ${k.not}`.toLocaleLowerCase("tr").includes(igne)),
  );
  if (f.durum === "liste") return out.sort((a, b) => v.liste.indexOf(a.id) - v.liste.indexOf(b.id));
  if (f.durum === "takvim") return out.sort((a, b) => (yakinPlan(a, bugun) ?? "").localeCompare(yakinPlan(b, bugun) ?? "") || a.baslik.localeCompare(b.baslik, "tr"));
  return out.sort((a, b) => (f.sira === "cok" ? b.toplamSure - a.toplamSure || b.guncellendi.localeCompare(a.guncellendi) : b.guncellendi.localeCompare(a.guncellendi)));
}

/** Son çalışma: son oturumun günü (yoksa null) */
export const sonCalisma = (k: Kayit) => k.oturumlar[k.oturumlar.length - 1]?.tarih ?? null;

/* ───────────── Yedek ───────────── */

export function disaAktar(v: DefterVeri, simdi = new Date()): string {
  return JSON.stringify({ uygulama: "GuitarFlex", icerik: "calisma-defteri", disaAktarildi: simdi.toISOString(), ...v }, null, 2);
}

/** İçe aktarılan JSON'u çözer ve göç ettirir; defter değilse hata fırlatır */
export function iceAktarMetin(metinIc: string): DefterVeri {
  let ham: unknown;
  try {
    ham = JSON.parse(metinIc);
  } catch {
    throw new Error("Dosya JSON değil.");
  }
  if (!Array.isArray(ham) && !(nesne(ham) && ("kayitlar" in ham || "gitarlar" in ham))) throw new Error("Bu dosya bir Çalışma Defteri yedeği değil.");
  return goc(ham);
}

/** Birleştirme: aynı kayıtta son güncellenen kalır; gitarlar ve plan yerel olan önceliklidir */
export function birlestir(yerel: DefterVeri, gelen: DefterVeri): DefterVeri {
  const kayitlar = { ...yerel.kayitlar };
  for (const [id, k] of Object.entries(gelen.kayitlar)) if (!kayitlar[id] || k.guncellendi > kayitlar[id].guncellendi) kayitlar[id] = k;
  const gitarlar = [...yerel.gitarlar, ...gelen.gitarlar.filter((g) => !yerel.gitarlar.some((x) => x.id === g.id))];
  const plan = yerel.plan.hedefDk.some((x) => x !== null) || yerel.plan.notlar.some(Boolean) ? yerel.plan : gelen.plan;
  const liste = [...yerel.liste, ...gelen.liste.filter((id) => !yerel.liste.includes(id))].filter((id) => kayitlar[id]);
  return { ...yerel, kayitlar, gitarlar, varsayilanGitar: yerel.varsayilanGitar ?? gelen.varsayilanGitar, plan, liste };
}

/* ───────────── Yazım ───────────── */

export function sureYaz(sn: number): string {
  const s = Math.max(0, Math.round(sn));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h} sa ${m} dk` : `${h} sa`;
  if (m) return `${m} dk`;
  return `${s} sn`;
}

/** "B kısmı" / "Riff kısmı" (tek harfli ders kısımları büyük harfle kalır) */
export const kisimYaz = (k: string) => `${k} kısmı`;

/** "B kısmı, 18. ölçü, %80 hız" */
export function konumYaz(k: Pick<Kayit, "kisim" | "konum" | "hiz" | "tempo">): string {
  const p: string[] = [];
  if (k.kisim) p.push(kisimYaz(k.kisim));
  if (k.konum) p.push(`${k.konum}. ölçü`);
  if (k.hiz && k.hiz !== 100) p.push(`%${k.hiz} hız`);
  else if (k.tempo) p.push(`${k.tempo} BPM`);
  return p.join(", ");
}
