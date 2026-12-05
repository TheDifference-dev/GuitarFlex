import type { Course } from "@/content/types";
import { BACKINGS, TURLER } from "@/content/dogaclama";
import { songUrl } from "@/content/sarkilar";
import { ARMONI_UNITELERI, OKUMA_KONULARI, SEVIYELER } from "@/content/teori/mufredat";
import { getCourse, getCourses } from "./courses";
import { kursGrubu, type KursGrubu } from "./katalog";
import { getLibrary } from "./kutuphane";
import type { Bag, MenuIcerigi } from "./menu-tipleri";
import { getPopularSongs } from "./songs";
import { getYol } from "./yollar";

/** "Blues: Shuffle Comping, …" → "Blues" (alt başlıkta kısa ad) */
const kisaAd = (t: string) => t.split(":")[0].trim();
const kartAdi = (c: Course) => (c.cardTitle ?? c.title).replace(/\s*\(Yeni\)$/, "");
const dersSayisi = (c: Course) => c.sections.reduce((n, s) => n + s.chapters.reduce((m, ch) => m + ch.lessons.length, 0), 0);

let onbellek: { zaman: number; veri: Promise<MenuIcerigi> } | null = null;

/**
 * Üst menünün içeriği: her alt başlığın öğeleri (kurs, kitap, yol, seviye, tür, şarkı) ve kısa bilgileri (ders, eşlik sayısı).
 * 05.12.2026, Arda: "menü çok ayrıntılı olmuş" → ara yol: öğelerin altındaki bölüm, ders ve eşlik listeleri kalktı; onlar
 * öğenin sayfasında ve aramada. İçerik paketinden kurulur; yeni kurs eklenince menü kendiliğinden güncellenir. Bir dakika bellekte.
 */
export function getMenuIcerigi(): Promise<MenuIcerigi> {
  if (onbellek && Date.now() - onbellek.zaman < 60_000) return onbellek.veri;
  const veri = kur().catch((e) => {
    onbellek = null;
    throw e;
  });
  onbellek = { zaman: Date.now(), veri };
  return veri;
}

async function kur(): Promise<MenuIcerigi> {
  const [kurslar, stil, sarkilar, kutuphane, ...yollar] = await Promise.all([
    getCourses(),
    getCourse("gf-stiller"),
    getPopularSongs(),
    getLibrary().catch(() => []),
    getYol("ritim"),
    getYol("klavye"),
    getYol("kulak"),
  ]);
  const [ritim, klavye, kulak] = yollar;
  const grup = (g: KursGrubu): Bag[] =>
    kurslar.filter((c) => kursGrubu(c) === g).map((c) => ({ href: `/calis/${c.slug}`, label: kartAdi(c), not: `${dersSayisi(c)} ders` }));
  const pratik = (slug: string, yol: typeof ritim): Bag | null =>
    yol ? { href: `/teori/yol/${slug}`, label: yol.ad, not: `${yol.bolumler.length} bölüm · ${yol.adimlar.length} adım` } : null;

  const rehber = sarkilar.filter((s) => s.rehber && !s.tags.includes("Akustik")).sort((a, b) => a.rehber!.adim - b.rehber!.adim);

  return {
    "kurslar/akor": grup("akor"),
    "kurslar/elektro": grup("elektro"),
    "kurslar/stiller": (stil?.sections ?? []).flatMap((s) =>
      s.chapters.map((ch) => ({
        href: `/calis/gf-stiller#bolum-${ch.code}`,
        label: kisaAd(ch.title),
        not: `${ch.level ?? s.level} · ${ch.lessons.length} ders`,
      })),
    ),
    "teori/kitaplar": [
      { href: "/teori/armoni", label: "Armoni", not: `${ARMONI_UNITELERI.length} ünite · ders, sınav, sapta çal` },
      { href: "/teori/nota-okuma", label: "Nota Okuma", not: `${OKUMA_KONULARI.length} konu · ders ve alıştırma` },
      { href: "/sap-gezgini", label: "Sap Gezgini", not: "serbest çalışma" },
    ],
    "teori/pratik": [pratik("ritim", ritim), pratik("klavye", klavye), pratik("kulak", kulak)].filter((b): b is Bag => !!b),
    "teori/dersler": SEVIYELER.map((s) => ({
      href: `/teori#seviye-${s.no}`,
      label: s.ad,
      not: `${s.uniteler.length} ünite · ${s.uniteler.reduce((n, u) => n + u.dersler.length, 0)} ders`,
    })),
    "sarkilar/rehber": rehber.map((s) => ({ href: songUrl(s), label: s.title, not: s.artist, songsterr: true })),
    "sarkilar/dogaclama": TURLER.map((t) => ({
      href: `/sarkilar/dogaclama#${t.toLocaleLowerCase("tr")}`,
      label: t,
      not: `${BACKINGS.filter((b) => b.tur === t).length} eşlik`,
    })),
    // Arşivim başta: uzun liste panelde kısalınca (ilk 12 + "Tümü") kendi dosyaların görünür kalsın
    "sarkilar/tab": [{ href: "/oynatici", label: "Arşivim", not: "kendi dosyaların" }, ...kutuphane.map((s) => ({ href: `/kutuphane/${s.slug}`, label: s.title, not: s.genre }))],
  };
}
