// Günlük Rutin: her gün üç adım (Arda, 29.11.2026: "10–15 dk egzersiz, 20 dakika seçtiğim 1 tekniği çalışacağım, daha sonra
// şarkı parça çalışmasına devam edeceğim").
//   1. Isınma (10 dk; Arda, 30.11.2026: "ısınmalar ısınma kütüphanesinde dursun, her gün başka bir ısınmayı önersin ya da
//      seçtiğim tekniğe göre önersin, en az 3-4 farklı ısınma"): ISINMALAR kütüphanesinden (Kromatik Isınma kursunun 26
//      dersi) günün dört ısınması: sol el açılışı, seçilen tekniklere uyan iki ısınma, müzikal kapanış; her biri 2,5 dk.
//      Seçim tarihe ve tekniklere göre tohumlu (gün gün değişir); "Başka öner" kaydırır.
//   2. Teknik (20 dk): öğrencinin seçtiği teknikler (istediği kadar; uygulama teknik önermez). Her teknik tek satır: kaldığı
//      ders ve o dersi yeni pencerede açan bağlantı (Teknik Egzersizler). 20 dk seçilen tekniklerin toplamıdır.
//   3. Şarkı / parça: kalan sürede öğrencinin kendi eklediği bir şarkı (Songsterr'de açar, süreyi elle yazar).
// Günlük hedef (Profil › "Bugün", src/lib/oyun.ts): ısınma ≥ 10 dk, seçilen tekniklerde toplam ≥ 20 dk, bir şarkıda ≥ 5 dk.
//
// Isınmanın dayandığı ilkeler (kaynaklar: Guitar World "Three steps to shred" ve "Gus G warm-ups", Guitar Player
// "Warm-Up Time", JustinGuitar parmak egzersizleri, Troy Grady / Cracking the Code, Music Theory for Guitar): yavaş ve
// gevşek başla; sol el, sağ el, iki elin eşzamanlılığı sırayla; zayıf grubu bul; son blok müzikal (gam, arpej, akor).
// Hepsi metronomla; süre dolunca sıradaki blok açılır.

export const RUTIN_KURSU = "kromatik-isinma";

/** Günün tekniği: 20 dakikalık çalışmanın konusu ve süresinin sayıldığı kurslar (progress.ts oturum anahtarının öneki) */
export type TeknikId = "alternate" | "economy" | "sweep" | "legato" | "tapping" | "bend" | "slide" | "palm" | "hybrid" | "arpej" | "ritim" | "akor" | "stil" | "muzisyen" | "armoni";
export type Teknik = { id: TeknikId; ad: string; kurslar: string[] };
export const TEKNIKLER: Teknik[] = [
  { id: "alternate", ad: "Alternate Picking", kurslar: ["alternatif-pena"] },
  { id: "economy", ad: "Economy Picking", kurslar: ["economy-pena"] },
  { id: "sweep", ad: "Sweep Picking", kurslar: ["sweep"] },
  { id: "legato", ad: "Legato / Hammer-On", kurslar: ["legato", "hammer-on-pull-off"] },
  { id: "tapping", ad: "Tapping", kurslar: ["tapping"] },
  { id: "bend", ad: "Bend & Vibrato", kurslar: ["bend-vibrato"] },
  { id: "slide", ad: "Slide", kurslar: ["slide"] },
  { id: "palm", ad: "Palm Mute", kurslar: ["palm-mute"] },
  { id: "hybrid", ad: "Hybrid Picking", kurslar: ["hybrid-picking"] },
  { id: "arpej", ad: "Arpejler", kurslar: ["arpej"] },
  { id: "ritim", ad: "Ritim (Strumming)", kurslar: ["ritim-tarama"] },
  { id: "akor", ad: "Akorlar", kurslar: ["akorlar"] },
  { id: "stil", ad: "Stiller", kurslar: ["gf-stiller"] },
  // Seviye Yolu'nun tablı dersleri bu kurslardan da gelir (04.12.2026): Bugün › Teknik süresi onlarda da sayılsın
  { id: "muzisyen", ad: "Müzisyenlik", kurslar: ["gf-ekler"] },
  { id: "armoni", ad: "Armoni", kurslar: ["armoni"] },
];
/** Kursun tekniği (Seviye Yolu dersinin süresi hangi teknikte sayılır) */
export const kursTeknigi = (kurs: string) => TEKNIKLER.find((t) => t.kurslar.includes(kurs))?.id;
export const teknik = (id: string) => TEKNIKLER.find((t) => t.id === id);

export type RutinBlok = {
  /** Kromatik Isınma dersinin kimliği */
  ders: string;
  /** Egzersiz türü (blok etiketi) */
  tur: string;
  /** Blok süresi (dakika) */
  dakika: number;
  /** Önerilen başlangıç temposu ve aralığı (metronom) */
  bpm: number;
  bpmAralik: [number, number];
  /** Bu bloğun odağı (tek cümle) */
  odak: string;
};

/** Isınma kütüphanesinin grupları (Kromatik Isınma kursunun bölümleri) */
export type IsinmaGrubu = "sol" | "sag" | "ifade" | "muzikal";
export const ISINMA_GRUBU_ADI: Record<IsinmaGrubu, string> = { sol: "Sol el", sag: "Sağ el ve pena", ifade: "Legato ve ifade", muzikal: "Müzikal: gam, arpej, akor" };
/** Kütüphanedeki ısınma: ders, tür, grup, işe yaradığı teknikler, tempo ve odak */
export type Isinma = Omit<RutinBlok, "dakika"> & {
  grup: IsinmaGrubu;
  teknikler: TeknikId[];
  /** Ağır blok: kütüphanede durur, açılabilir; ama günün ısınmasına önerilmez (soğuk elle sweep, tapping, geniş esneme;
   *  EKIP-RAPORU.md › Gitarist, 4.12.2026). Bunlar teknik çalışmasının başında, el ısındıktan sonra çalınır. */
  agir?: true;
};

const i = (ders: string, grup: IsinmaGrubu, tur: string, teknikler: TeknikId[], bpm: number, bpmAralik: [number, number], odak: string, agir?: true): Isinma => ({ ders: `kr2-${ders}`, grup, tur, teknikler, bpm, bpmAralik, odak, ...(agir ? { agir } : {}) });

/** Isınma kütüphanesi: Kromatik Isınma kursunun bütün dersleri (26) */
export const ISINMALAR: Isinma[] = [
  i("1-0-1", "sol", "Kromatik permütasyon", [], 70, [60, 110], "Zayıf permütasyonu bul, onu iki tur fazla çal."),
  i("1-0-2", "sol", "Çift geri dönüş", ["alternate"], 60, [50, 96], "Altılıkta vurgu her telin ilk notasında."),
  i("1-0-3", "sol", "Ritim kaydırma", ["alternate", "ritim"], 90, [70, 140], "Dört nota, üç vuruş: vurgu kayar, tempo kaymaz."),
  i("1-1-1", "sol", "Örümcek", ["legato"], 70, [60, 110], "Basılı parmaklar kalkmasın; el her turda bir perde kayar."),
  i("1-1-2", "sol", "Çapraz örümcek", ["legato", "tapping"], 70, [60, 110], "Çapraz dizilim: 1-3 alt telde, 2-4 üst telde."),
  i("1-2-1", "sol", "Diyagonal kromatik", ["alternate", "economy"], 70, [60, 110], "Kaymayı işaret parmağı yönetir."),
  i("1-2-2", "sol", "Diyagonal triole", ["alternate", "economy"], 80, [60, 120], "Üçlemenin ilk notası vuruşta; kayma duyulmasın."),
  i("1-3-1", "sol", "Esneme", ["legato", "tapping"], 70, [50, 100], "Yüksek pozisyondan başla; ağrıda dur.", true),
  i("2-0-1", "sag", "Alternate pena", ["alternate"], 70, [60, 110], "Sekizlik → triole → on altılık → altılık: tempo sabit."),
  i("2-0-2", "sag", "İç ve dış pena", ["alternate"], 70, [60, 120], "Zor olan geçişi (iç ya da dış) döngüye al."),
  i("2-1-1", "sag", "Tel atlama", ["alternate", "hybrid"], 70, [60, 110], "Atlanan tel susturulmuş; pena kısa ve düz."),
  i("2-1-2", "sag", "Arpej tel atlama", ["arpej", "hybrid", "alternate"], 80, [60, 120], "Aşağı – yukarı – aşağı – yukarı, iki tel atlaması."),
  i("2-2-1", "sag", "Economy pena", ["economy", "sweep"], 80, [60, 130], "Süpürme tek hareket: pena ikinci telde durur."),
  i("2-2-2", "sag", "Sweep", ["sweep", "arpej"], 70, [60, 110], "Notalar ayrı çınlar; parmak yuvarlanır.", true),
  i("2-3-1", "sag", "Hybrid picking", ["hybrid"], 80, [60, 120], "Parmaklar avuca kıvrılır; ses pena kadar güçlü."),
  i("2-3-2", "sag", "Palm mute", ["palm", "ritim"], 90, [70, 140], "Aksanda avuç kalkar, hemen iner."),
  i("3-0-1", "ifade", "Legato", ["legato"], 80, [60, 120], "Pull-off teli yana çeker; ses ölçü boyunca düşmez."),
  i("3-0-2", "ifade", "Legato (3 nota/tel)", ["legato", "tapping"], 70, [60, 110], "Hammer-on isabetli, dinamik eşit."),
  i("3-0-3", "ifade", "Tapping", ["tapping", "legato"], 80, [60, 120], "Tap parmağı teli yana çekerek kalkar.", true),
  i("3-1-1", "ifade", "Bend ve vibrato", ["bend"], 70, [60, 100], "Önce hedef nota, sonra bend: tepesi aynı perdede."),
  i("3-1-2", "ifade", "Vibrato ve slide", ["bend", "slide"], 70, [60, 100], "Vibrato hızı metronomla: dörtlükte iki dalga."),
  i("4-0-1", "muzikal", "Gam sekansı", ["alternate", "economy", "stil"], 80, [60, 130], "Grup başları vuruşta."),
  i("4-0-2", "muzikal", "Pentatonik sekans", ["bend", "alternate", "stil"], 90, [70, 140], "Aralık atlamaları: aynı perdede parmak yuvarlanır."),
  i("4-1-1", "muzikal", "Arpej", ["arpej", "sweep", "stil"], 80, [60, 120], "Ortak notaları dinle: el pozisyonda kalır."),
  i("4-2-1", "muzikal", "Akor geçişi", ["akor", "ritim"], 80, [60, 120], "Beş şekil, kök notayı her şekilde bul."),
  i("4-2-2", "muzikal", "Funk tarama", ["ritim", "akor", "palm"], 85, [70, 110], "El hiç durmaz; akor yalnız aksanlarda."),
];

/** Günün ısınması: blok sayısı ve süresi (4 × 2,5 = 10 dk) */
export const ISINMA_BLOK = 4;
export const ISINMA_BLOK_DK = 2.5;

const gunNumarasi = (tarih: string) => {
  const [y, a, g] = tarih.split("-").map(Number);
  return Math.floor(Date.UTC(y, a - 1, g) / 86400000);
};
/** Gün, teknikler ve öteleme ("Başka öner") için tohumlu sıralama: aynı girdi her zaman aynı sırayı verir */
function karistir<T>(xs: T[], tohum: number): T[] {
  let x = (tohum * 2654435761) >>> 0 || 1;
  const rnd = () => ((x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296);
  const out = [...xs];
  for (let j = out.length - 1; j > 0; j--) {
    const k = Math.floor(rnd() * (j + 1));
    [out[j], out[k]] = [out[k], out[j]];
  }
  return out;
}

/**
 * Günün ısınması (dört farklı ısınma, 10 dk; ağır bloklar — sweep, tapping, esneme — önerilmez): 1) sol el açılışı (kromatik, örümcek …), 2–3) seçilen tekniklere uyan
 * iki ısınma (teknik yoksa ya da uyan yetmezse sağ el ve ifade gruplarından), 4) müzikal kapanış (tekniğe uyan önce).
 * Aynı gün ve aynı tekniklerle hep aynı öneri; gün değişince ya da `oteleme` artınca başka ısınmalar.
 */
export function gununIsinmasi(tarih: string, teknikler: TeknikId[], oteleme = 0): RutinBlok[] {
  const tohum = gunNumarasi(tarih) * 31 + oteleme * 7919 + teknikler.reduce((n, t) => n + t.length * 13 + t.charCodeAt(0), 0);
  const uyar = (x: Isinma) => x.teknikler.some((t) => teknikler.includes(t));
  // Ağır bloklar (sweep, tapping, esneme) seçiciye girmez; kütüphanede açılabilir
  const hafif = ISINMALAR.filter((x) => !x.agir);
  const secilen: Isinma[] = [];
  const al = (aday: Isinma[]) => {
    const x = aday.find((y) => !secilen.includes(y));
    if (x) secilen.push(x);
  };
  const grup = (g: IsinmaGrubu) => karistir(hafif.filter((x) => x.grup === g), tohum + g.length);
  al(grup("sol"));
  const orta = karistir(hafif.filter((x) => x.grup === "sag" || x.grup === "ifade"), tohum + 1);
  const uyan = karistir(hafif.filter((x) => x.grup !== "muzikal" && uyar(x)), tohum + 2);
  // Seçilen her tekniğe önce birer ısınma (en çok iki), sonra kalan yer uyanlardan, sonra genel
  for (const t of karistir(teknikler, tohum + 3)) if (secilen.length < 3) al(uyan.filter((x) => x.teknikler.includes(t)));
  while (secilen.length < 3 && uyan.some((x) => !secilen.includes(x))) al(uyan);
  while (secilen.length < 3) al(orta);
  const muzikal = grup("muzikal");
  al([...muzikal.filter(uyar), ...muzikal]);
  return secilen.slice(0, ISINMA_BLOK).map((x) => ({ ders: x.ders, tur: x.tur, bpm: x.bpm, bpmAralik: x.bpmAralik, odak: x.odak, dakika: ISINMA_BLOK_DK }));
}

/** Eski kural günleri (≤ 28.11.2026): o günün rutininin (A / B / C sırası) üç tekniği; yalnız görev ve seri hesabı için */
const ESKI_TEKNIKLER: [TeknikId, TeknikId, TeknikId][] = [
  ["alternate", "legato", "bend"],
  ["economy", "sweep", "tapping"],
  ["hybrid", "slide", "akor"],
];
export const eskiGununTeknikleri = (tarih: string): TeknikId[] => [...ESKI_TEKNIKLER[((gunNumarasi(tarih) % 3) + 3) % 3]];
