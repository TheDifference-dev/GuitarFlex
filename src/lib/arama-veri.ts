// Genel aramanın dizini (sunucu): menüdeki her sayfa ve bölüm, her kurs, bölüm ve ders, teori dersleri, yol adımları,
// şarkılar, doğaçlama eşlikleri ve tab parçaları. İçerik paketinden kurulur; bir dakika bellekte.
import { BACKINGS } from "@/content/dogaclama";
import { songUrl } from "@/content/sarkilar";
import { ARMONI_UNITELERI, OKUMA_KONULARI, SEVIYELER } from "@/content/teori/mufredat";
import { THEORY } from "@/content/theory";
import type { Course } from "@/content/types";
import type { AramaOgesi, AramaTuru } from "./arama";
import { getCourses } from "./courses";
import { dersAdresi, GRUP_ADI, kursGrubu } from "./katalog";
import { getLibrary } from "./kutuphane";
import { menuleriKur } from "./menu-tabani";
import { getMenuIcerigi } from "./menu-veri";
import { getPopularSongs } from "./songs";
import { getYol, YOLLAR } from "./yollar";

/** Menüde alt başlık olmayan sayfalar (ana başlıkların sayfaları, alt bilgideki Marka) */
const SAYFALAR: AramaOgesi[] = [
  { t: "Ana Sayfa", h: "/", k: "Sayfa" },
  { t: "Bugün", a: "günün dört adımı: ısınma, teknik, kulak, şarkı", h: "/rutin", k: "Sayfa" },
  { t: "Tüm Kurslar", a: "Kurslar", h: "/kurslar", k: "Sayfa" },
  { t: "Müzik Teorisi", a: "Teori: kitaplar, pratik, teori dersleri", h: "/teori", k: "Sayfa" },
  { t: "Şarkı Kütüphanesi", a: "Şarkılar · Songsterr", h: "/sarki-kutuphanesi", k: "Sayfa" },
  { t: "Marka", a: "renkler, simgeler, yazı", h: "/marka", k: "Sayfa" },
];

/** Adresin türü (menüden gelen bağlantılar için) */
function tur(h: string): AramaTuru {
  if (h.includes("#")) return "Bölüm";
  if (/^\/calis\/[^/]+\/[^/]+/.test(h)) return "Ders";
  if (/^\/calis\/[^/]+$/.test(h)) return "Kurs";
  if (/^\/teori\/yol\/[^/]+\/[^/]+/.test(h)) return "Adım";
  if (/^\/teori\/yol\//.test(h)) return "Pratik";
  if (/^\/teori\/(?!armoni$|nota-okuma$)[^/]+$/.test(h)) return "Teori";
  if (/^\/sarkilar\/dogaclama\/[^/]+/.test(h)) return "Eşlik";
  if (/^\/kutuphane\/[^/]+/.test(h)) return "Parça";
  return "Sayfa";
}

const kartAdi = (c: Course) => (c.cardTitle ?? c.title).replace(/\s*\(Yeni\)$/, "");

let onbellek: { zaman: number; veri: Promise<AramaOgesi[]> } | null = null;

export function getAramaDizini(): Promise<AramaOgesi[]> {
  if (onbellek && Date.now() - onbellek.zaman < 60_000) return onbellek.veri;
  const veri = kur().catch((e) => {
    onbellek = null;
    throw e;
  });
  onbellek = { zaman: Date.now(), veri };
  return veri;
}

async function kur(): Promise<AramaOgesi[]> {
  const [icerik, kurslar, sarkilar, kutuphane, ...yollar] = await Promise.all([
    getMenuIcerigi().catch(() => undefined),
    getCourses(),
    getPopularSongs(),
    getLibrary().catch(() => []),
    ...YOLLAR.map((y) => getYol(y.slug)),
  ]);
  const out: AramaOgesi[] = [...SAYFALAR];
  // Akustik sayfaları yalnız akustik kurslar arşivde değilken var (yoksa 404)
  if (kurslar.some((c) => c.kind === "acoustic"))
    out.push({ t: "Akustik Gitar", a: "akustik kurslar", h: "/akustik", k: "Sayfa" }, { t: "Akustik Şarkılar", h: "/akustik/sarkilar", k: "Sayfa" });

  // Menü: alt başlıklar ve öğeleri (bölüm sayfaları, sayfa içi bölümler, seviyeler, araçlar)
  for (const m of menuleriKur(icerik))
    for (const a of m.altlar) {
      out.push({ t: a.baslik, a: m.label, h: a.href, k: tur(a.href) === "Bölüm" ? "Bölüm" : "Sayfa" });
      for (const b of a.items)
        if (!b.songsterr) out.push({ t: b.label, a: [`${m.label} › ${a.baslik}`, b.not].filter(Boolean).join(" · "), h: b.href, k: tur(b.href) });
    }

  // Kurslar, bölümleri ve dersleri
  for (const c of kurslar) {
    const ad = kartAdi(c);
    if (c.slug === "armoni") {
      // Armoni kursu Teori › Kitaplar › Armoni'nin parçası: eğitim ve pratik kartları oradaki derse ve sınava yönlenir
      // (onlar ayrıca dizinde); kalan Ek İnceleme tabları Armoni sayfasında "Sapta çal" olarak açılır
      for (const s of c.sections)
        for (const ch of s.chapters)
          for (const l of ch.lessons)
            if (l.card !== "egitim" && l.card !== "pratik") out.push({ t: l.title, a: `Armoni › Sapta çal · ${ch.title}`, h: dersAdresi(c.slug, l.id), k: "Ders" });
      continue;
    }
    const n = c.sections.reduce((t, s) => t + s.chapters.reduce((u, ch) => u + ch.lessons.length, 0), 0);
    out.push({ t: ad, a: `${GRUP_ADI[kursGrubu(c)]} · ${n} ders`, h: `/calis/${c.slug}`, k: "Kurs" });
    for (const s of c.sections) {
      out.push({ t: s.title, a: `${ad} · ${s.number}. bölüm`, h: `/calis/${c.slug}#bolum-s${s.number}`, k: "Bölüm" });
      for (const ch of s.chapters)
        for (const l of ch.lessons) out.push({ t: l.title, a: `${ad} · ${ch.code} ${ch.title}`, h: dersAdresi(c.slug, l.id), k: "Ders" });
    }
  }

  // Teori dersleri: bağlamı kitabı (Armoni ünitesi, Nota Okuma konusu) ya da Teori Dersleri seviyesi
  const baglam = new Map<string, string>();
  for (const s of SEVIYELER) for (const u of s.uniteler) for (const d of u.dersler) baglam.set(d.slug, `Teori Dersleri · ${s.ad} · ${u.ad}`);
  for (const u of ARMONI_UNITELERI) for (const d of [...u.dersler, ...u.sinav]) if (!baglam.has(d)) baglam.set(d, `Armoni · ${u.no}. ünite ${u.ad}`);
  for (const k of OKUMA_KONULARI) for (const d of k.dersler) if (!baglam.has(d)) baglam.set(d, `Nota Okuma · ${k.no}. konu ${k.ad}`);
  for (const u of ARMONI_UNITELERI) out.push({ t: u.ad, a: `Armoni · ${u.no}. ünite`, h: `/teori/armoni#unite-${u.no}`, k: "Bölüm" });
  for (const k of OKUMA_KONULARI) out.push({ t: k.ad, a: `Nota Okuma · ${k.no}. konu`, h: `/teori/nota-okuma#konu-${k.no}`, k: "Bölüm" });
  for (const d of THEORY) out.push({ t: d.title, a: baglam.get(d.slug) ?? "Müzik Teorisi", h: `/teori/${d.slug}`, k: "Teori" });

  // Pratik yolları ve adımları
  yollar.forEach((y, i) => {
    if (!y) return;
    const { slug, href } = YOLLAR[i];
    out.push({ t: y.ad, a: "Teori › Pratik", h: href, k: "Pratik" });
    const bolum = new Map(y.bolumler.map((b) => [b.no, b.ad]));
    for (const a of y.adimlar) out.push({ t: a.ad, a: `${y.ad} · ${bolum.get(a.bolum) ?? `${a.bolum}. bölüm`}`, h: `/teori/yol/${slug}/${encodeURIComponent(a.kod)}`, k: "Adım" });
  });

  // Çalınacaklar
  for (const b of BACKINGS) out.push({ t: b.title, a: `Doğaçlama · ${b.tur} · ${b.key} · ${b.bpm} BPM`, h: `/sarkilar/dogaclama/${b.slug}`, k: "Eşlik" });
  for (const s of kutuphane) out.push({ t: s.title, a: `Tab Oynatıcı · ${s.genre} · ${s.key} · ${s.bpm} BPM`, h: `/kutuphane/${s.slug}`, k: "Parça" });
  for (const s of sarkilar)
    out.push({ t: s.title, a: [s.artist, s.rehber ? `Rehber Şarkılar ${s.rehber.adim}. adım` : "", s.tags.join(", ")].filter(Boolean).join(" · "), h: songUrl(s), k: "Şarkı", s: 1 });

  // Aynı adres bir kez (ilk gelen kalır: sayfa ve menü adları içerikten önce)
  const goruldu = new Set<string>();
  return out.filter((o) => (goruldu.has(o.h) ? false : (goruldu.add(o.h), true)));
}
